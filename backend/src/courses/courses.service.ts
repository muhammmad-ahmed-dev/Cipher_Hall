import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import { CourseStatus, Role, type AuthUser } from '../common/enums.js';
import { slugify } from '../common/html.js';
import { paginate } from '../common/pagination.dto.js';
import { GamificationService } from '../gamification/gamification.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { StorageService, type UploadedImage } from '../storage/storage.module.js';
import { CourseAccessService } from './course-access.service.js';
import { COURSE_CARD_SELECT, toCourseCard, type CourseCardRow } from './course-queries.js';
import { AdminCourseQueryDto, CourseQueryDto, CreateCourseDto, CreateReviewDto, ReviewDecisionDto, UpdateCourseDto } from './courses.dto.js';

const SORTS: Record<CourseQueryDto['sort'], string> = {
  popular: 'enrollment_count DESC, avg_rating DESC NULLS LAST',
  rating: 'avg_rating DESC NULLS LAST, review_count DESC',
  newest: 'published_at DESC NULLS LAST',
  title: 'title ASC',
};

@Injectable()
export class CoursesService {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly access: CourseAccessService,
    private readonly notifications: NotificationsService,
    private readonly gamification: GamificationService,
    private readonly storage: StorageService,
  ) {}

  // ---------------- catalog ----------------
  async categories() {
    return this.db.query(
      `SELECT cat.id, cat.slug, cat.name, cat.icon, cat.description,
              count(c.id) FILTER (WHERE c.status = 'PUBLISHED')::int AS "courseCount"
         FROM categories cat LEFT JOIN courses c ON c.category_id = cat.id
        GROUP BY cat.id ORDER BY cat.name`,
    );
  }

  async catalog(q: CourseQueryDto) {
    const where = [`c.status = 'PUBLISHED'`];
    const params: unknown[] = [];
    if (q.search) {
      params.push(`%${q.search}%`);
      where.push(`(c.title ILIKE $${params.length} OR c.description ILIKE $${params.length}
                   OR EXISTS (SELECT 1 FROM course_tags ct JOIN tags t ON t.id = ct.tag_id
                               WHERE ct.course_id = c.id AND t.name ILIKE $${params.length}))`);
    }
    if (q.category) {
      params.push(q.category);
      where.push(`cat.slug = $${params.length}`);
    }
    if (q.level) {
      params.push(q.level);
      where.push(`c.level = $${params.length}`);
    }
    const whereSql = where.join(' AND ');
    const [{ total }] = await this.db.query(
      `SELECT count(*)::int AS total FROM courses c JOIN categories cat ON cat.id = c.category_id WHERE ${whereSql}`,
      params,
    );
    const rows: CourseCardRow[] = await this.db.query(
      `SELECT * FROM (${COURSE_CARD_SELECT} WHERE ${whereSql}) x ORDER BY ${SORTS[q.sort]}, id LIMIT ${q.limit} OFFSET ${(q.page - 1) * q.limit}`,
      params,
    );
    return paginate(rows.map(toCourseCard), total, q.page, q.limit);
  }

  async cardsByIds(ids: string[]) {
    if (!ids.length) return [];
    const rows: CourseCardRow[] = await this.db.query(`${COURSE_CARD_SELECT} WHERE c.id = ANY($1)`, [ids]);
    const byId = new Map(rows.map((r) => [r.id, toCourseCard(r)]));
    return ids.map((id) => byId.get(id)).filter((c) => !!c);
  }

  async detail(slugOrId: string, user?: AuthUser) {
    const isUuid = /^[0-9a-f-]{36}$/i.test(slugOrId);
    const [row]: CourseCardRow[] = await this.db.query(`${COURSE_CARD_SELECT} WHERE ${isUuid ? 'c.id' : 'c.slug'} = $1`, [slugOrId]);
    if (!row) throw new NotFoundException('Course not found');
    const access = await this.access.resolve(user, row.id); // 404s unpublished courses for outsiders

    const lessons = await this.db.query(
      `SELECT l.id, l.position, l.title, l.duration_minutes AS "durationMinutes",
              (q.id IS NOT NULL) AS "hasQuiz",
              (SELECT count(*) FROM lesson_sections s WHERE s.lesson_id = l.id)::int AS "sectionCount"
         FROM lessons l LEFT JOIN quizzes q ON q.lesson_id = l.id
        WHERE l.course_id = $1 ORDER BY l.position`,
      [row.id],
    );
    const objectives = await this.db.query(
      `SELECT o.text FROM lesson_objectives o JOIN lessons l ON l.id = o.lesson_id
        WHERE l.course_id = $1 ORDER BY l.position, o.position LIMIT 8`,
      [row.id],
    );
    const [instructor] = await this.db.query(
      `SELECT u.bio, (SELECT count(*) FROM courses WHERE instructor_id = u.id AND status = 'PUBLISHED')::int AS "courseCount"
         FROM users u WHERE u.id = $1`,
      [row.instructor_id],
    );

    let viewer = null;
    if (user) {
      const done: { lesson_id: string }[] = await this.db.query(
        `SELECT lp.lesson_id FROM lesson_progress lp JOIN lessons l ON l.id = lp.lesson_id
          WHERE lp.user_id = $1 AND l.course_id = $2`,
        [user.id, row.id],
      );
      const [review] = await this.db.query('SELECT rating, comment FROM reviews WHERE user_id = $1 AND course_id = $2', [user.id, row.id]);
      const [cert] = await this.db.query('SELECT verification_code FROM certificates WHERE user_id = $1 AND course_id = $2', [user.id, row.id]);
      viewer = {
        isEnrolled: access.isEnrolled,
        isOwner: access.isOwner,
        canEdit: access.isOwner || access.isAdmin,
        completedLessonIds: done.map((d) => d.lesson_id),
        progress: lessons.length ? Math.round((done.length / lessons.length) * 100) : 0,
        myReview: review ?? null,
        certificateCode: cert?.verification_code ?? null,
      };
    }

    return {
      ...toCourseCard(row),
      instructor: { ...toCourseCard(row).instructor, bio: instructor?.bio ?? null, courseCount: instructor?.courseCount ?? 0 },
      objectives: objectives.map((o: { text: string }) => o.text),
      lessons,
      viewer,
    };
  }

  // ---------------- instructor ----------------
  async mine(user: AuthUser) {
    const rows: CourseCardRow[] = await this.db.query(`${COURSE_CARD_SELECT} WHERE c.instructor_id = $1 ORDER BY c.updated_at DESC`, [user.id]);
    return rows.map(toCourseCard);
  }

  async create(user: AuthUser, dto: CreateCourseDto) {
    await this.assertCategory(dto.categoryId);
    return this.db.transaction(async (em) => {
      const slug = await this.uniqueSlug(em, dto.title);
      const [{ id }] = await em.query(
        `INSERT INTO courses (slug, title, description, category_id, instructor_id, level, status)
         VALUES ($1, $2, $3, $4, $5, $6, 'DRAFT') RETURNING id`,
        [slug, dto.title, dto.description, dto.categoryId, user.id, dto.level],
      );
      await this.setTags(em, id, dto.tags);
      return { id, slug };
    }).then(({ id }) => this.detail(id, user));
  }

  async update(user: AuthUser, id: string, dto: UpdateCourseDto) {
    await this.access.assertCanEdit(user, id);
    if (dto.categoryId) await this.assertCategory(dto.categoryId);
    await this.db.transaction(async (em) => {
      const sets: string[] = [];
      const params: unknown[] = [id];
      const map: Record<string, string> = { title: 'title', description: 'description', categoryId: 'category_id', level: 'level' };
      for (const [key, col] of Object.entries(map)) {
        const value = dto[key as keyof UpdateCourseDto];
        if (value !== undefined) {
          params.push(value);
          sets.push(`${col} = $${params.length}`);
        }
      }
      if (sets.length) await em.query(`UPDATE courses SET ${sets.join(', ')} WHERE id = $1`, params);
      if (dto.tags) await this.setTags(em, id, dto.tags);
    });
    return this.detail(id, user);
  }

  async remove(user: AuthUser, id: string) {
    const access = await this.access.assertCanEdit(user, id);
    const [{ n }] = await this.db.query('SELECT count(*)::int AS n FROM enrollments WHERE course_id = $1', [id]);
    if (n > 0 && !access.isAdmin) throw new ConflictException('Courses with enrolled students can only be removed by an administrator');
    await this.db.query('DELETE FROM courses WHERE id = $1', [id]);
  }

  async uploadThumbnail(user: AuthUser, id: string, file: UploadedImage | undefined) {
    await this.access.assertCanEdit(user, id);
    const url = await this.storage.saveImage(file, 'thumbnails');
    await this.db.query('UPDATE courses SET thumbnail_url = $2 WHERE id = $1', [id, url]);
    return { thumbnailUrl: url };
  }

  /** Workflow: DRAFT/REJECTED -> PENDING_REVIEW. */
  async submit(user: AuthUser, id: string) {
    const access = await this.access.assertCanEdit(user, id);
    if (![CourseStatus.DRAFT, CourseStatus.REJECTED].includes(access.status)) {
      throw new BadRequestException(`A ${access.status} course cannot be submitted for review`);
    }
    const [{ lessons, quizzes }] = await this.db.query(
      `SELECT count(l.id)::int AS lessons, count(q.id)::int AS quizzes
         FROM lessons l LEFT JOIN quizzes q ON q.lesson_id = l.id WHERE l.course_id = $1`,
      [id],
    );
    if (lessons < 1) throw new BadRequestException('Add at least one lesson before submitting for review');
    await this.db.query(`UPDATE courses SET status = 'PENDING_REVIEW', review_note = NULL WHERE id = $1`, [id]);
    const admins: { id: string }[] = await this.db.query(`SELECT id FROM users WHERE role = 'ADMIN' AND is_active`);
    await this.notifications.notifyMany(
      admins.map((a) => a.id),
      {
        type: 'COURSE_SUBMITTED',
        title: 'Course awaiting review',
        message: `${user.fullName} submitted "${access.title}" (${lessons} lessons, ${quizzes} quizzes).`,
        link: '/admin?tab=reviews',
      },
    );
    return { status: CourseStatus.PENDING_REVIEW };
  }

  // ---------------- admin ----------------
  /** Every course on the platform for the admin console, newest change first. */
  async all(q: AdminCourseQueryDto) {
    const where = ['true'];
    const params: unknown[] = [];
    if (q.search) {
      params.push(`%${q.search}%`);
      where.push(`(c.title ILIKE $${params.length} OR u.full_name ILIKE $${params.length})`);
    }
    if (q.status) {
      params.push(q.status);
      where.push(`c.status = $${params.length}`);
    }
    const whereSql = where.join(' AND ');
    const [{ total }] = await this.db.query(
      `SELECT count(*)::int AS total FROM courses c JOIN users u ON u.id = c.instructor_id WHERE ${whereSql}`,
      params,
    );
    const rows: CourseCardRow[] = await this.db.query(
      `${COURSE_CARD_SELECT} WHERE ${whereSql} ORDER BY c.updated_at DESC, c.id LIMIT ${q.limit} OFFSET ${(q.page - 1) * q.limit}`,
      params,
    );
    return paginate(rows.map(toCourseCard), total, q.page, q.limit);
  }

  async pending() {
    const rows: CourseCardRow[] = await this.db.query(`${COURSE_CARD_SELECT} WHERE c.status = 'PENDING_REVIEW' ORDER BY c.updated_at`);
    return rows.map(toCourseCard);
  }

  /** Workflow: PENDING_REVIEW -> PUBLISHED | REJECTED, with feedback to the instructor. */
  async review(admin: AuthUser, id: string, dto: ReviewDecisionDto) {
    const access = await this.access.resolve(admin, id);
    if (access.status !== CourseStatus.PENDING_REVIEW) throw new BadRequestException('Only courses pending review can be approved or rejected');
    if (dto.decision === 'REJECT' && !dto.note?.trim()) throw new BadRequestException('A note explaining the rejection is required');

    let announce: { slug: string } | undefined;
    if (dto.decision === 'APPROVE') {
      // Students hear about a course the first time it goes live, not again after later edits.
      [announce] = await this.db.query(`SELECT slug FROM courses WHERE id = $1 AND published_at IS NULL`, [id]);
      await this.db.query(`UPDATE courses SET status = 'PUBLISHED', published_at = now(), review_note = $2 WHERE id = $1`, [id, dto.note ?? null]);
    } else {
      await this.db.query(`UPDATE courses SET status = 'REJECTED', review_note = $2 WHERE id = $1`, [id, dto.note]);
    }
    await this.notifications.notify(access.instructorId, {
      type: dto.decision === 'APPROVE' ? 'COURSE_APPROVED' : 'COURSE_REJECTED',
      title: dto.decision === 'APPROVE' ? 'Your course is live!' : 'Course needs changes',
      message:
        dto.decision === 'APPROVE'
          ? `"${access.title}" was approved and is now published in the catalog.`
          : `"${access.title}" was not approved: ${dto.note}`,
      link: '/studio',
    });
    if (announce) {
      const students: { id: string }[] = await this.db.query(`SELECT id FROM users WHERE role = 'STUDENT' AND is_active`);
      await this.notifications.notifyMany(
        students.map((u) => u.id),
        {
          type: 'NEW_COURSE',
          title: 'New course: ' + access.title,
          message: `"${access.title}" is now in the catalog. Enroll to start the first lesson.`,
          link: `/courses/${announce.slug}`,
        },
      );
    }
    return { status: dto.decision === 'APPROVE' ? CourseStatus.PUBLISHED : CourseStatus.REJECTED };
  }

  // ---------------- reviews ----------------
  async reviews(courseId: string) {
    return this.db.query(
      `SELECT r.id, r.rating, r.comment, r.created_at AS "createdAt",
              json_build_object('id', u.id, 'fullName', u.full_name, 'avatarUrl', u.avatar_url) AS author
         FROM reviews r JOIN users u ON u.id = r.user_id
        WHERE r.course_id = $1 ORDER BY r.created_at DESC LIMIT 50`,
      [courseId],
    );
  }

  async upsertReview(user: AuthUser, courseId: string, dto: CreateReviewDto) {
    const access = await this.access.resolve(user, courseId);
    if (!access.isEnrolled) throw new ForbiddenException('Only enrolled students can review a course');
    const [{ inserted }] = await this.db.query(
      `INSERT INTO reviews (user_id, course_id, rating, comment) VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id, course_id) DO UPDATE SET rating = EXCLUDED.rating, comment = EXCLUDED.comment, created_at = now()
       RETURNING (xmax = 0) AS inserted`,
      [user.id, courseId, dto.rating, dto.comment?.trim() || null],
    );
    if (inserted) {
      await this.gamification.reward(user.id, 5, 'Course review');
      await this.notifications.notify(access.instructorId, {
        type: 'NEW_REVIEW',
        title: `New ${dto.rating}-star review`,
        message: `${user.fullName} reviewed "${access.title}".`,
        link: '/studio',
      });
    }
    return { ok: true };
  }

  // ---------------- helpers ----------------
  private async assertCategory(id: number) {
    const [row] = await this.db.query('SELECT 1 FROM categories WHERE id = $1', [id]);
    if (!row) throw new BadRequestException('Unknown category');
  }

  private async uniqueSlug(em: EntityManager, title: string) {
    const base = slugify(title) || 'course';
    let slug = base;
    for (let i = 2; (await em.query('SELECT 1 FROM courses WHERE slug = $1', [slug])).length; i++) slug = `${base}-${i}`;
    return slug;
  }

  private async setTags(em: EntityManager, courseId: string, tags: string[]) {
    await em.query('DELETE FROM course_tags WHERE course_id = $1', [courseId]);
    if (!tags.length) return;
    await em.query('INSERT INTO tags (name) SELECT unnest($1::text[]) ON CONFLICT (name) DO NOTHING', [tags]);
    await em.query('INSERT INTO course_tags (course_id, tag_id) SELECT $1, id FROM tags WHERE name = ANY($2)', [courseId, tags]);
  }

  isAdmin(user: AuthUser) {
    return user.role === Role.ADMIN;
  }
}
