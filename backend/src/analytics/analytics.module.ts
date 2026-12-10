import { Controller, Get, Injectable, Module } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { CurrentUser, Roles } from '../common/decorators.js';
import { Role, type AuthUser } from '../common/enums.js';

@Injectable()
export class AnalyticsService {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  async admin() {
    const [totals] = await this.db.query(`
      SELECT
        (SELECT count(*) FROM users)::int AS users,
        (SELECT count(*) FROM users WHERE role = 'STUDENT')::int AS students,
        (SELECT count(*) FROM users WHERE role = 'INSTRUCTOR')::int AS instructors,
        (SELECT count(*) FROM users WHERE last_active_date >= current_date - 7)::int AS "activeLast7Days",
        (SELECT count(*) FROM courses WHERE status = 'PUBLISHED')::int AS "publishedCourses",
        (SELECT count(*) FROM courses WHERE status = 'PENDING_REVIEW')::int AS "pendingCourses",
        (SELECT count(*) FROM enrollments)::int AS enrollments,
        (SELECT count(*) FROM enrollments WHERE completed_at IS NOT NULL)::int AS completions,
        (SELECT count(*) FROM certificates)::int AS certificates,
        (SELECT round(avg(score))::int FROM quiz_attempts) AS "avgQuizScore",
        (SELECT round(100.0 * avg(passed::int))::int FROM quiz_attempts) AS "quizPassRate",
        (SELECT count(*) FROM tutor_messages WHERE role = 'user')::int AS "tutorQuestions"`);

    const enrollmentsByDay = await this.db.query(`
      SELECT to_char(d, 'YYYY-MM-DD') AS date,
             (SELECT count(*) FROM enrollments e WHERE e.enrolled_at::date = d)::int AS enrollments,
             (SELECT count(*) FROM enrollments e WHERE e.completed_at::date = d)::int AS completions
        FROM generate_series(current_date - 29, current_date, interval '1 day') d`);

    const topCourses = await this.db.query(`
      SELECT c.title, c.slug, count(e.id)::int AS enrollments,
             round(100.0 * count(e.completed_at) / NULLIF(count(e.id), 0))::int AS "completionRate",
             (SELECT round(avg(rating)::numeric, 1)::float FROM reviews r WHERE r.course_id = c.id) AS "avgRating"
        FROM courses c JOIN enrollments e ON e.course_id = c.id
       GROUP BY c.id ORDER BY enrollments DESC LIMIT 6`);

    const categories = await this.db.query(`
      SELECT cat.name, cat.slug,
             count(DISTINCT c.id)::int AS courses,
             count(DISTINCT e.id)::int AS enrollments,
             (SELECT round(avg(a.score))::int FROM quiz_attempts a JOIN quizzes q ON q.id = a.quiz_id
                JOIN lessons l ON l.id = q.lesson_id JOIN courses c2 ON c2.id = l.course_id
               WHERE c2.category_id = cat.id) AS "avgQuizScore"
        FROM categories cat
        LEFT JOIN courses c ON c.category_id = cat.id AND c.status = 'PUBLISHED'
        LEFT JOIN enrollments e ON e.course_id = c.id
       GROUP BY cat.id ORDER BY enrollments DESC`);

    const roles = await this.db.query(`SELECT role, count(*)::int AS count FROM users GROUP BY role ORDER BY role`);
    return { totals, enrollmentsByDay, topCourses, categories, roles };
  }

  async instructor(userId: string) {
    const [totals] = await this.db.query(
      `SELECT count(DISTINCT c.id)::int AS courses,
              count(DISTINCT c.id) FILTER (WHERE c.status = 'PUBLISHED')::int AS published,
              count(DISTINCT e.user_id)::int AS students,
              count(e.id)::int AS enrollments,
              count(e.completed_at)::int AS completions,
              (SELECT round(avg(r.rating)::numeric, 2)::float FROM reviews r JOIN courses c2 ON c2.id = r.course_id WHERE c2.instructor_id = $1) AS "avgRating",
              (SELECT round(avg(a.score))::int FROM quiz_attempts a JOIN quizzes q ON q.id = a.quiz_id
                 JOIN lessons l ON l.id = q.lesson_id JOIN courses c3 ON c3.id = l.course_id WHERE c3.instructor_id = $1) AS "avgQuizScore"
         FROM courses c LEFT JOIN enrollments e ON e.course_id = c.id
        WHERE c.instructor_id = $1`,
      [userId],
    );
    const courses = await this.db.query(
      `SELECT c.id, c.title, c.slug, c.status, count(e.id)::int AS enrollments,
              round(100.0 * count(e.completed_at) / NULLIF(count(e.id), 0))::int AS "completionRate",
              (SELECT round(avg(rating)::numeric, 1)::float FROM reviews r WHERE r.course_id = c.id) AS "avgRating"
         FROM courses c LEFT JOIN enrollments e ON e.course_id = c.id
        WHERE c.instructor_id = $1 GROUP BY c.id ORDER BY enrollments DESC`,
      [userId],
    );
    // Lessons whose quizzes students find hardest: where to improve the content.
    const hardestLessons = await this.db.query(
      `SELECT l.id, l.title, c.title AS "courseTitle", round(avg(a.score))::int AS "avgScore", count(a.id)::int AS attempts,
              round(100.0 * avg(a.passed::int))::int AS "passRate"
         FROM quiz_attempts a JOIN quizzes q ON q.id = a.quiz_id JOIN lessons l ON l.id = q.lesson_id
         JOIN courses c ON c.id = l.course_id
        WHERE c.instructor_id = $1
        GROUP BY l.id, c.title HAVING count(a.id) >= 3
        ORDER BY avg(a.score) ASC LIMIT 6`,
      [userId],
    );
    const enrollmentsByDay = await this.db.query(
      `SELECT to_char(d, 'YYYY-MM-DD') AS date,
              (SELECT count(*) FROM enrollments e JOIN courses c ON c.id = e.course_id
                WHERE c.instructor_id = $1 AND e.enrolled_at::date = d)::int AS enrollments
         FROM generate_series(current_date - 29, current_date, interval '1 day') d`,
      [userId],
    );
    return { totals, courses, hardestLessons, enrollmentsByDay };
  }

  async student(userId: string) {
    const [totals] = await this.db.query(
      `SELECT (SELECT count(*) FROM enrollments WHERE user_id = $1)::int AS enrolled,
              (SELECT count(*) FROM enrollments WHERE user_id = $1 AND completed_at IS NOT NULL)::int AS completed,
              (SELECT count(*) FROM lesson_progress WHERE user_id = $1)::int AS "lessonsCompleted",
              (SELECT count(*) FROM quiz_attempts WHERE user_id = $1 AND passed)::int AS "quizzesPassed",
              (SELECT round(avg(score))::int FROM quiz_attempts WHERE user_id = $1) AS "avgQuizScore",
              (SELECT count(*) FROM certificates WHERE user_id = $1)::int AS certificates,
              (SELECT COALESCE(sum(l.duration_minutes), 0)::int FROM lesson_progress p JOIN lessons l ON l.id = p.lesson_id
                WHERE p.user_id = $1) AS "minutesLearned"`,
      [userId],
    );
    const quizTrend = await this.db.query(
      `SELECT * FROM (
         SELECT a.score, a.passed, a.created_at AS date, l.title AS lesson
           FROM quiz_attempts a JOIN quizzes q ON q.id = a.quiz_id JOIN lessons l ON l.id = q.lesson_id
          WHERE a.user_id = $1 ORDER BY a.created_at DESC LIMIT 20) t ORDER BY date`,
      [userId],
    );
    const skills = await this.db.query(
      `SELECT cat.name AS category, cat.slug, round(avg(a.score))::int AS score, count(*)::int AS attempts
         FROM quiz_attempts a JOIN quizzes q ON q.id = a.quiz_id JOIN lessons l ON l.id = q.lesson_id
         JOIN courses c ON c.id = l.course_id JOIN categories cat ON cat.id = c.category_id
        WHERE a.user_id = $1 GROUP BY cat.id ORDER BY cat.name`,
      [userId],
    );
    const activity = await this.db.query(
      `SELECT to_char(d, 'YYYY-MM-DD') AS date,
              (SELECT count(*) FROM lesson_progress p WHERE p.user_id = $1 AND p.completed_at::date = d)::int AS lessons
         FROM generate_series(current_date - 27, current_date, interval '1 day') d`,
      [userId],
    );
    return { totals, quizTrend, skills, activity };
  }
}

@ApiTags('Analytics')
@ApiBearerAuth()
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analytics: AnalyticsService) {}

  @Get('admin')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Platform-wide statistics' })
  admin() {
    return this.analytics.admin();
  }

  @Get('instructor')
  @Roles(Role.INSTRUCTOR, Role.ADMIN)
  @ApiOperation({ summary: 'Statistics for the signed-in instructor’s courses' })
  instructor(@CurrentUser() user: AuthUser) {
    return this.analytics.instructor(user.id);
  }

  @Get('me')
  @ApiOperation({ summary: 'Personal learning statistics' })
  me(@CurrentUser() user: AuthUser) {
    return this.analytics.student(user.id);
  }
}

@Module({ controllers: [AnalyticsController], providers: [AnalyticsService] })
export class AnalyticsModule {}
