import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { randomBytes } from 'node:crypto';
import { DataSource, EntityManager } from 'typeorm';
import { CourseStatus, Role, SectionKind, type AuthUser } from '../common/enums.js';
import { cleanHtml } from '../common/html.js';
import { CourseAccessService } from '../courses/course-access.service.js';
import { GamificationService } from '../gamification/gamification.service.js';
import { levelInfo } from '../gamification/levels.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { LessonDto, SectionDto, SubmitAttemptDto, UpdateLessonDto, UpsertQuizDto } from './learning.dto.js';
import { gradeQuiz, quizXp, shuffleOptions, visibleResult, type GradableQuestion } from './quiz-grader.js';

interface LoadedQuestion extends GradableQuestion {
  prompt: string;
  options: { id: string; label: string; isCorrect: boolean }[];
}

const LESSON_XP = 10;
const COURSE_XP = 100;

@Injectable()
export class LearningService {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly access: CourseAccessService,
    private readonly gamification: GamificationService,
    private readonly notifications: NotificationsService,
  ) {}

  // ================= enrollments =================
  async enroll(user: AuthUser, courseId: string) {
    const access = await this.access.resolve(user, courseId);
    if (access.status !== CourseStatus.PUBLISHED) throw new BadRequestException('This course is not open for enrollment');
    if (access.isEnrolled) throw new ConflictException('You are already enrolled in this course');
    await this.db.query('INSERT INTO enrollments (user_id, course_id) VALUES ($1, $2)', [user.id, courseId]);
    await this.gamification.reward(user.id, 0, 'Enrollment'); // keeps the streak alive
    await this.notifications.notify(access.instructorId, {
      type: 'ENROLLMENT',
      title: 'New student enrolled',
      message: `${user.fullName} enrolled in "${access.title}".`,
      link: '/studio',
    });
    const [first] = await this.db.query('SELECT id FROM lessons WHERE course_id = $1 ORDER BY position LIMIT 1', [courseId]);
    await this.notifications.notify(user.id, {
      type: 'ENROLLED',
      title: 'You are enrolled',
      message: `You joined "${access.title}". Your progress, quizzes and certificate are tracked from the first lesson.`,
      link: first ? `/learn/${first.id}` : '/dashboard',
    });
    return { enrolled: true, firstLessonId: first?.id ?? null };
  }

  async myLearning(user: AuthUser) {
    return this.learningOf(user.id);
  }

  /** A learner's courses with progress, next lesson and certificate, most recent activity first. */
  private learningOf(userId: string) {
    return this.db.query(
      `SELECT e.id AS "enrollmentId", e.enrolled_at AS "enrolledAt", e.completed_at AS "completedAt",
              c.id, c.slug, c.title, c.level, c.thumbnail_url AS "thumbnailUrl",
              cat.name AS "categoryName", cat.slug AS "categorySlug",
              t.total::int AS "totalLessons", COALESCE(d.done, 0)::int AS "completedLessons",
              CASE WHEN t.total = 0 THEN 0 ELSE round(100.0 * COALESCE(d.done, 0) / t.total)::int END AS progress,
              d.last_activity AS "lastActivity",
              (SELECT l.id FROM lessons l
                 WHERE l.course_id = c.id
                   AND NOT EXISTS (SELECT 1 FROM lesson_progress p WHERE p.lesson_id = l.id AND p.user_id = e.user_id)
                 ORDER BY l.position LIMIT 1) AS "nextLessonId",
              cert.verification_code AS "certificateCode",
              r.rating AS "myRating"
         FROM enrollments e
         JOIN courses c ON c.id = e.course_id
         JOIN categories cat ON cat.id = c.category_id
         CROSS JOIN LATERAL (SELECT count(*) AS total FROM lessons WHERE course_id = c.id) t
         LEFT JOIN LATERAL (SELECT count(*) AS done, max(p.completed_at) AS last_activity
                              FROM lesson_progress p JOIN lessons l ON l.id = p.lesson_id
                             WHERE p.user_id = e.user_id AND l.course_id = c.id) d ON true
         LEFT JOIN certificates cert ON cert.user_id = e.user_id AND cert.course_id = c.id
         LEFT JOIN reviews r ON r.user_id = e.user_id AND r.course_id = c.id
        WHERE e.user_id = $1
        ORDER BY e.completed_at IS NOT NULL, COALESCE(d.last_activity, e.enrolled_at) DESC`,
      [userId],
    );
  }

  // ================= student management (admins, course instructors) =================

  /** Everything an administrator needs to see about one learner. */
  async learnerOverview(userId: string) {
    const [u] = await this.db.query(
      `SELECT id, full_name AS "fullName", email, role, avatar_url AS "avatarUrl", is_active AS "isActive",
              xp, current_streak AS "currentStreak", longest_streak AS "longestStreak", created_at AS "createdAt"
         FROM users WHERE id = $1`,
      [userId],
    );
    if (!u) throw new NotFoundException('User not found');
    const [enrollments, certificates, achievements, [quiz]] = await Promise.all([
      this.learningOf(userId),
      this.db.query(
        `SELECT cert.verification_code AS code, cert.issued_at AS "issuedAt", c.title AS "courseTitle", c.slug AS "courseSlug"
           FROM certificates cert JOIN courses c ON c.id = cert.course_id
          WHERE cert.user_id = $1 ORDER BY cert.issued_at DESC`,
        [userId],
      ),
      this.gamification.achievementsFor(userId),
      this.db.query(
        `SELECT count(*)::int AS attempts, count(*) FILTER (WHERE passed)::int AS passed,
                round(avg(score))::int AS "avgScore"
           FROM quiz_attempts WHERE user_id = $1`,
        [userId],
      ),
    ]);
    return {
      user: { ...u, ...levelInfo(u.xp) },
      enrollments,
      certificates,
      achievements: achievements.filter((a: { earnedAt: Date | null }) => a.earnedAt),
      quiz,
    };
  }

  /** Learners enrolled in a course, with their progress. For the course instructor and admins. */
  async courseStudents(user: AuthUser, courseId: string) {
    const access = await this.access.assertCanEdit(user, courseId);
    const students = await this.db.query(
      `SELECT u.id, u.full_name AS "fullName", u.email, u.avatar_url AS "avatarUrl", u.is_active AS "isActive",
              e.enrolled_at AS "enrolledAt", e.completed_at AS "completedAt",
              COALESCE(d.done, 0)::int AS "completedLessons", t.total::int AS "totalLessons",
              CASE WHEN t.total = 0 THEN 0 ELSE round(100.0 * COALESCE(d.done, 0) / t.total)::int END AS progress,
              d.last_activity AS "lastActivity",
              q.avg_score AS "avgQuizScore",
              cert.verification_code AS "certificateCode"
         FROM enrollments e
         JOIN users u ON u.id = e.user_id
         CROSS JOIN LATERAL (SELECT count(*) AS total FROM lessons WHERE course_id = e.course_id) t
         LEFT JOIN LATERAL (SELECT count(*) AS done, max(p.completed_at) AS last_activity
                              FROM lesson_progress p JOIN lessons l ON l.id = p.lesson_id
                             WHERE p.user_id = e.user_id AND l.course_id = e.course_id) d ON true
         LEFT JOIN LATERAL (SELECT round(avg(a.score))::int AS avg_score
                              FROM quiz_attempts a JOIN quizzes z ON z.id = a.quiz_id JOIN lessons l ON l.id = z.lesson_id
                             WHERE a.user_id = e.user_id AND l.course_id = e.course_id) q ON true
         LEFT JOIN certificates cert ON cert.user_id = e.user_id AND cert.course_id = e.course_id
        WHERE e.course_id = $1
        ORDER BY e.enrolled_at DESC`,
      [courseId],
    );
    return { course: { id: courseId, title: access.title }, students };
  }

  /**
   * Removes a learner from a course: the enrollment and their lesson progress in it go, so a later
   * enrollment starts fresh. Certificates already issued, quiz history and XP are kept as records.
   */
  async unenroll(user: AuthUser, courseId: string, studentId: string) {
    const access = await this.access.assertCanEdit(user, courseId);
    await this.db.transaction(async (em) => {
      const [enrollment] = await em.query('SELECT id FROM enrollments WHERE course_id = $1 AND user_id = $2', [courseId, studentId]);
      if (!enrollment) throw new NotFoundException('This learner is not enrolled in the course');
      await em.query('DELETE FROM enrollments WHERE id = $1', [enrollment.id]);
      await em.query(
        'DELETE FROM lesson_progress WHERE user_id = $1 AND lesson_id IN (SELECT id FROM lessons WHERE course_id = $2)',
        [studentId, courseId],
      );
      await this.notifications.notify(
        studentId,
        {
          type: 'UNENROLLED',
          title: 'Removed from a course',
          message: `You were removed from "${access.title}". You can enroll again from the catalog.`,
          link: '/courses',
        },
        em,
      );
    });
  }

  // ================= lesson content =================
  async lesson(user: AuthUser, lessonId: string) {
    const courseId = await this.access.courseIdOfLesson(lessonId);
    const access = await this.access.assertCanLearn(user, courseId);

    const [lesson] = await this.db.query(
      `SELECT l.id, l.course_id AS "courseId", l.position, l.title, l.overview, l.duration_minutes AS "durationMinutes",
              c.title AS "courseTitle", c.slug AS "courseSlug"
         FROM lessons l JOIN courses c ON c.id = l.course_id WHERE l.id = $1`,
      [lessonId],
    );
    const [objectives, sections, nav, quizRows, done] = await Promise.all([
      this.db.query('SELECT text FROM lesson_objectives WHERE lesson_id = $1 ORDER BY position', [lessonId]),
      this.db.query(
        `SELECT id, position, kind, title, body, image_url AS "imageUrl", code_language AS "codeLanguage"
           FROM lesson_sections WHERE lesson_id = $1 ORDER BY position`,
        [lessonId],
      ),
      this.db.query(
        `SELECT id, position, title, EXISTS (SELECT 1 FROM lesson_progress p WHERE p.lesson_id = l.id AND p.user_id = $2) AS completed
           FROM lessons l WHERE course_id = $1 ORDER BY position`,
        [courseId, user.id],
      ),
      this.db.query(
        `SELECT q.id, q.passing_score AS "passingScore",
                (SELECT count(*) FROM questions WHERE quiz_id = q.id)::int AS "questionCount",
                (SELECT max(score) FROM quiz_attempts WHERE quiz_id = q.id AND user_id = $2) AS "bestScore",
                (SELECT count(*) FROM quiz_attempts WHERE quiz_id = q.id AND user_id = $2)::int AS attempts
           FROM quizzes q WHERE q.lesson_id = $1`,
        [lessonId, user.id],
      ),
      this.db.query('SELECT 1 FROM lesson_progress WHERE user_id = $1 AND lesson_id = $2', [user.id, lessonId]),
    ]);
    const idx = nav.findIndex((n: { id: string }) => n.id === lessonId);
    return {
      ...lesson,
      objectives: objectives.map((o: { text: string }) => o.text),
      sections,
      quiz: quizRows[0] ?? null,
      completed: done.length > 0,
      canEdit: access.isOwner || access.isAdmin,
      outline: nav,
      prevLessonId: idx > 0 ? nav[idx - 1].id : null,
      nextLessonId: idx >= 0 && idx < nav.length - 1 ? nav[idx + 1].id : null,
    };
  }

  /** Marks a lesson complete; finishing the last lesson completes the course and issues a certificate. */
  async completeLesson(user: AuthUser, lessonId: string) {
    const courseId = await this.access.courseIdOfLesson(lessonId);
    const access = await this.access.resolve(user, courseId);
    if (!access.isEnrolled) throw new ForbiddenException('Enroll in this course to track progress');

    const outcome = await this.db.transaction(async (em) => {
      const inserted = await em.query(
        'INSERT INTO lesson_progress (user_id, lesson_id) VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING lesson_id',
        [user.id, lessonId],
      );
      const firstTime = inserted.length > 0;
      const [{ total, done }] = await em.query(
        `SELECT (SELECT count(*) FROM lessons WHERE course_id = $1)::int AS total,
                (SELECT count(*) FROM lesson_progress p JOIN lessons l ON l.id = p.lesson_id
                  WHERE p.user_id = $2 AND l.course_id = $1)::int AS done`,
        [courseId, user.id],
      );
      let certificateCode: string | null = null;
      let courseCompleted = false;
      let firstCertificate = false;
      if (done >= total) {
        const updated = await em.query(
          'UPDATE enrollments SET completed_at = now() WHERE user_id = $1 AND course_id = $2 AND completed_at IS NULL RETURNING id',
          [user.id, courseId],
        );
        if (updated.length) {
          courseCompleted = true;
          ({ code: certificateCode, isNew: firstCertificate } = await this.issueCertificate(em, user.id, courseId));
        }
      }
      // Finishing a course again after being unenrolled keeps the first certificate and pays no second course bonus.
      const xp = (firstTime ? LESSON_XP : 0) + (firstCertificate ? COURSE_XP : 0);
      const reward = await this.gamification.reward(user.id, xp, courseCompleted ? 'Course completed' : 'Lesson completed', em);
      return { firstTime, total, done, courseCompleted, certificateCode, reward };
    });

    if (outcome.courseCompleted) {
      await this.notifications.notify(user.id, {
        type: 'CERTIFICATE',
        title: 'Certificate earned!',
        message: `You completed "${access.title}". Certificate ${outcome.certificateCode} is ready to share.`,
        link: '/certificates',
      });
      await this.notifications.notify(access.instructorId, {
        type: 'COURSE_COMPLETED',
        title: 'A student finished your course',
        message: `${user.fullName} completed "${access.title}".`,
        link: '/studio',
      });
    }
    return {
      completed: true,
      progress: Math.round((outcome.done / Math.max(1, outcome.total)) * 100),
      courseCompleted: outcome.courseCompleted,
      certificateCode: outcome.certificateCode,
      ...outcome.reward,
    };
  }

  /** Issues the course certificate, or returns the one already issued (isNew tells which). */
  private async issueCertificate(em: EntityManager, userId: string, courseId: string): Promise<{ code: string; isNew: boolean }> {
    const code = `CH-${randomBytes(2).toString('hex').toUpperCase()}-${randomBytes(2).toString('hex').toUpperCase()}`;
    const [row] = await em.query(
      `INSERT INTO certificates (user_id, course_id, verification_code) VALUES ($1, $2, $3)
       ON CONFLICT (user_id, course_id) DO UPDATE SET user_id = EXCLUDED.user_id
       RETURNING verification_code, (xmax = 0) AS inserted`,
      [userId, courseId, code],
    );
    return { code: row.verification_code, isNew: row.inserted };
  }

  // ================= quizzes =================
  async quiz(user: AuthUser, lessonId: string) {
    const courseId = await this.access.courseIdOfLesson(lessonId);
    const access = await this.access.assertCanLearn(user, courseId);
    const [quiz] = await this.db.query('SELECT id, passing_score AS "passingScore" FROM quizzes WHERE lesson_id = $1', [lessonId]);
    if (!quiz) throw new NotFoundException('This lesson has no quiz');
    const canEdit = access.isOwner || access.isAdmin;
    const questions = await this.loadQuestions(quiz.id);
    return {
      id: quiz.id,
      lessonId,
      passingScore: quiz.passingScore,
      // Students never receive the answer key; editors do.
      questions: questions.map((q) => ({
        id: q.id,
        prompt: q.prompt,
        ...(canEdit ? { explanation: q.explanation } : {}),
        options: (canEdit ? q.options : shuffleOptions(q.options)).map((o) => ({ id: o.id, label: o.label, ...(canEdit ? { isCorrect: o.isCorrect } : {}) })),
      })),
    };
  }

  async submitAttempt(user: AuthUser, quizId: string, dto: SubmitAttemptDto) {
    const [quiz] = await this.db.query(
      'SELECT q.id, q.passing_score, l.course_id FROM quizzes q JOIN lessons l ON l.id = q.lesson_id WHERE q.id = $1',
      [quizId],
    );
    if (!quiz) throw new NotFoundException('Quiz not found');
    const access = await this.access.resolve(user, quiz.course_id);
    if (!access.isEnrolled) throw new ForbiddenException('Enroll in this course to take its quizzes');

    const questions = await this.loadQuestions(quizId);
    const graded = gradeQuiz(questions, dto.answers, quiz.passing_score);

    const reward = await this.db.transaction(async (em) => {
      const [prev] = await em.query('SELECT bool_or(passed) AS passed FROM quiz_attempts WHERE user_id = $1 AND quiz_id = $2', [user.id, quizId]);
      const [{ id: attemptId }] = await em.query(
        'INSERT INTO quiz_attempts (user_id, quiz_id, score, passed) VALUES ($1, $2, $3, $4) RETURNING id',
        [user.id, quizId, graded.score, graded.passed],
      );
      const answerRows = graded.results.map((r) => [attemptId, r.questionId, r.selectedOptionId, r.correct]);
      if (answerRows.length) {
        const ph = answerRows.map((_, i) => `($${i * 4 + 1}, $${i * 4 + 2}, $${i * 4 + 3}, $${i * 4 + 4})`).join(',');
        await em.query(`INSERT INTO attempt_answers (attempt_id, question_id, selected_option_id, is_correct) VALUES ${ph}`, answerRows.flat());
      }
      const xp = quizXp(graded.score, graded.passed, !!prev?.passed);
      return this.gamification.reward(user.id, xp, 'Quiz passed', em);
    });

    return { ...visibleResult(graded), passingScore: quiz.passing_score, ...reward };
  }

  private async loadQuestions(quizId: string): Promise<LoadedQuestion[]> {
    const rows: { qid: string; prompt: string; explanation: string; oid: string; label: string; is_correct: boolean }[] = await this.db.query(
      `SELECT q.id AS qid, q.prompt, q.explanation, o.id AS oid, o.label, o.is_correct
         FROM questions q JOIN question_options o ON o.question_id = q.id
        WHERE q.quiz_id = $1 ORDER BY q.position, o.position`,
      [quizId],
    );
    const map = new Map<string, { id: string; prompt: string; explanation: string; options: { id: string; label: string; isCorrect: boolean }[] }>();
    for (const r of rows) {
      if (!map.has(r.qid)) map.set(r.qid, { id: r.qid, prompt: r.prompt, explanation: r.explanation, options: [] });
      map.get(r.qid)!.options.push({ id: r.oid, label: r.label, isCorrect: r.is_correct });
    }
    return [...map.values()];
  }

  // ================= authoring (instructor / admin) =================
  async createLesson(user: AuthUser, courseId: string, dto: LessonDto) {
    await this.access.assertCanEdit(user, courseId);
    const id = await this.db.transaction(async (em) => {
      const [{ next }] = await em.query('SELECT COALESCE(max(position), 0) + 1 AS next FROM lessons WHERE course_id = $1', [courseId]);
      const [{ id }] = await em.query(
        'INSERT INTO lessons (course_id, position, title, overview, duration_minutes) VALUES ($1, $2, $3, $4, $5) RETURNING id',
        [courseId, next, dto.title, dto.overview, dto.durationMinutes],
      );
      await this.replaceChildren(em, id, dto.objectives, dto.sections);
      return id as string;
    });
    return this.lesson(user, id);
  }

  async updateLesson(user: AuthUser, lessonId: string, dto: UpdateLessonDto) {
    const courseId = await this.access.courseIdOfLesson(lessonId);
    await this.access.assertCanEdit(user, courseId);
    await this.db.transaction(async (em) => {
      await em.query(
        `UPDATE lessons SET title = COALESCE($2, title), overview = COALESCE($3, overview),
                duration_minutes = COALESCE($4, duration_minutes) WHERE id = $1`,
        [lessonId, dto.title ?? null, dto.overview ?? null, dto.durationMinutes ?? null],
      );
      await this.replaceChildren(em, lessonId, dto.objectives, dto.sections);
    });
    return this.lesson(user, lessonId);
  }

  async deleteLesson(user: AuthUser, lessonId: string) {
    const courseId = await this.access.courseIdOfLesson(lessonId);
    await this.access.assertCanEdit(user, courseId);
    await this.db.transaction(async (em) => {
      await em.query('DELETE FROM lessons WHERE id = $1', [lessonId]);
      // Close the gap in positions (unique constraint is DEFERRABLE, checked at commit).
      await em.query(
        `UPDATE lessons l SET position = x.rn FROM (
           SELECT id, row_number() OVER (ORDER BY position) AS rn FROM lessons WHERE course_id = $1) x
         WHERE l.id = x.id`,
        [courseId],
      );
    });
  }

  async upsertQuiz(user: AuthUser, lessonId: string, dto: UpsertQuizDto) {
    const courseId = await this.access.courseIdOfLesson(lessonId);
    await this.access.assertCanEdit(user, courseId);
    dto.questions.forEach((q, i) => {
      if (q.correctIndex >= q.options.length) throw new BadRequestException(`Question ${i + 1}: correctIndex is out of range`);
    });
    await this.db.transaction(async (em) => {
      const [quiz] = await em.query(
        `INSERT INTO quizzes (lesson_id, passing_score) VALUES ($1, $2)
         ON CONFLICT (lesson_id) DO UPDATE SET passing_score = EXCLUDED.passing_score RETURNING id`,
        [lessonId, dto.passingScore],
      );
      await em.query('DELETE FROM questions WHERE quiz_id = $1', [quiz.id]);
      for (const [qi, q] of dto.questions.entries()) {
        const [{ id: qid }] = await em.query(
          'INSERT INTO questions (quiz_id, position, prompt, explanation) VALUES ($1, $2, $3, $4) RETURNING id',
          [quiz.id, qi + 1, q.prompt, q.explanation],
        );
        for (const [oi, label] of q.options.entries()) {
          await em.query('INSERT INTO question_options (question_id, position, label, is_correct) VALUES ($1, $2, $3, $4)', [
            qid,
            oi + 1,
            label,
            oi === q.correctIndex,
          ]);
        }
      }
    });
    return this.quiz(user, lessonId);
  }

  private async replaceChildren(em: EntityManager, lessonId: string, objectives?: string[], sections?: SectionDto[]) {
    if (objectives) {
      await em.query('DELETE FROM lesson_objectives WHERE lesson_id = $1', [lessonId]);
      for (const [i, text] of objectives.entries()) {
        await em.query('INSERT INTO lesson_objectives (lesson_id, position, text) VALUES ($1, $2, $3)', [lessonId, i + 1, text.trim()]);
      }
    }
    if (sections) {
      await em.query('DELETE FROM lesson_sections WHERE lesson_id = $1', [lessonId]);
      for (const [i, s] of sections.entries()) {
        const body = s.kind === SectionKind.CODE ? s.body : cleanHtml(s.body); // stored-XSS defence
        await em.query(
          `INSERT INTO lesson_sections (lesson_id, position, kind, title, body, image_url, code_language)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [lessonId, i + 1, s.kind, s.title, body, s.imageUrl ?? null, s.kind === SectionKind.CODE ? s.codeLanguage : null],
        );
      }
    }
  }

  isStaff(user: AuthUser) {
    return user.role === Role.ADMIN || user.role === Role.INSTRUCTOR;
  }
}
