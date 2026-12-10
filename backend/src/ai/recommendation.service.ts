import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { CoursesService } from '../courses/courses.service.js';
import { evaluate, type EvalUser } from './engine/evaluation.js';
import { Recommender, WEIGHTS, type CourseFeatures, type LearnerHistory } from './engine/recommender.js';

const MODEL_TTL_MS = 5 * 60_000;

/**
 * Integration layer: React -> NestJS (this service) -> AI engine -> PostgreSQL -> React.
 * The TF-IDF model over the published catalog is built in memory and refreshed every 5 minutes.
 */
@Injectable()
export class RecommendationService {
  private model: { recommender: Recommender; builtAt: number; size: number } | null = null;

  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly courses: CoursesService,
  ) {}

  private async recommender(): Promise<Recommender> {
    if (this.model && Date.now() - this.model.builtAt < MODEL_TTL_MS) return this.model.recommender;
    const rows = await this.db.query(
      `SELECT c.id, c.title, c.description, c.level, cat.slug AS cat_slug, cat.name AS cat_name,
              (SELECT string_agg(t.name, ' ') FROM course_tags ct JOIN tags t ON t.id = ct.tag_id WHERE ct.course_id = c.id) AS tags,
              (SELECT string_agg(l.title, ' ') FROM lessons l WHERE l.course_id = c.id) AS lesson_titles,
              (SELECT round(avg(rating)::numeric, 2)::float FROM reviews WHERE course_id = c.id) AS avg_rating,
              (SELECT count(*) FROM reviews WHERE course_id = c.id)::int AS review_count,
              (SELECT count(*) FROM enrollments WHERE course_id = c.id)::int AS enrollment_count
         FROM courses c JOIN categories cat ON cat.id = c.category_id
        WHERE c.status = 'PUBLISHED'`,
    );
    const features: CourseFeatures[] = rows.map((r: Record<string, string & number>) => ({
      id: r.id,
      title: r.title,
      categorySlug: r.cat_slug,
      categoryName: r.cat_name,
      level: r.level,
      // Title and tags repeated to weight them above lesson titles.
      text: `${r.title} ${r.title} ${r.tags ?? ''} ${r.tags ?? ''} ${r.cat_name} ${r.description} ${r.lesson_titles ?? ''}`,
      avgRating: r.avg_rating,
      reviewCount: r.review_count,
      enrollmentCount: r.enrollment_count,
    }));
    const recommender = new Recommender(features);
    this.model = { recommender, builtAt: Date.now(), size: features.length };
    return recommender;
  }

  private async history(userId: string): Promise<LearnerHistory> {
    const enrollments = await this.db.query(
      `SELECT e.course_id AS "courseId", e.completed_at IS NOT NULL AS completed,
              COALESCE((SELECT count(*) FROM lesson_progress p JOIN lessons l ON l.id = p.lesson_id
                         WHERE p.user_id = e.user_id AND l.course_id = e.course_id)::float
                       / NULLIF((SELECT count(*) FROM lessons WHERE course_id = e.course_id), 0), 0) AS progress,
              r.rating
         FROM enrollments e LEFT JOIN reviews r ON r.user_id = e.user_id AND r.course_id = e.course_id
        WHERE e.user_id = $1 ORDER BY e.enrolled_at`,
      [userId],
    );
    const scores: { slug: string; avg: number; attempts: number }[] = await this.db.query(
      `SELECT cat.slug, avg(a.score)::float AS avg, count(*)::int AS attempts
         FROM quiz_attempts a
         JOIN quizzes q ON q.id = a.quiz_id JOIN lessons l ON l.id = q.lesson_id
         JOIN courses c ON c.id = l.course_id JOIN categories cat ON cat.id = c.category_id
        WHERE a.user_id = $1 GROUP BY cat.slug`,
      [userId],
    );
    return {
      enrollments,
      categoryScores: new Map(scores.map((s) => [s.slug, { avg: s.avg, attempts: s.attempts }])),
    };
  }

  async forUser(userId: string, limit = 6) {
    const [rec, history] = await Promise.all([this.recommender(), this.history(userId)]);
    const recs = rec.recommend(history, limit);
    const cards = await this.courses.cardsByIds(recs.map((r) => r.courseId));
    const weakAreas = [...history.categoryScores]
      .filter(([, s]) => s.attempts >= 2 && s.avg < 70)
      .map(([slug, s]) => ({ category: slug, avgScore: Math.round(s.avg) }));
    return {
      strategy: history.enrollments.length ? 'hybrid' : 'cold-start',
      weights: WEIGHTS,
      weakAreas,
      items: cards.map((card, i) => ({ course: card, score: recs[i].score, reasons: recs[i].reasons, components: recs[i].components })),
    };
  }

  async similar(courseId: string, limit = 4) {
    const rec = await this.recommender();
    const sims = rec.similar(courseId, limit);
    const cards = await this.courses.cardsByIds(sims.map((s) => s.courseId));
    return cards.map((card, i) => ({ course: card, similarity: sims[i].similarity }));
  }

  /** Admin: offline leave-one-out evaluation against a popularity baseline. */
  async evaluation(k = 5) {
    this.model = null; // evaluate against fresh data
    const rec = await this.recommender();
    const rows: { user_id: string; course_id: string; completed: boolean; progress: number; rating: number | null }[] = await this.db.query(
      `SELECT e.user_id, e.course_id, e.completed_at IS NOT NULL AS completed, r.rating,
              COALESCE((SELECT count(*) FROM lesson_progress p JOIN lessons l ON l.id = p.lesson_id
                         WHERE p.user_id = e.user_id AND l.course_id = e.course_id)::float
                       / NULLIF((SELECT count(*) FROM lessons WHERE course_id = e.course_id), 0), 0) AS progress
         FROM enrollments e JOIN users u ON u.id = e.user_id
         JOIN courses c ON c.id = e.course_id AND c.status = 'PUBLISHED'
         LEFT JOIN reviews r ON r.user_id = e.user_id AND r.course_id = e.course_id
        WHERE u.role = 'STUDENT' ORDER BY e.user_id, e.enrolled_at`,
    );
    const attempts: { user_id: string; course_id: string; slug: string; score: number }[] = await this.db.query(
      `SELECT a.user_id, l.course_id, cat.slug, a.score
         FROM quiz_attempts a JOIN quizzes q ON q.id = a.quiz_id JOIN lessons l ON l.id = q.lesson_id
         JOIN courses c ON c.id = l.course_id JOIN categories cat ON cat.id = c.category_id`,
    );
    const users = new Map<string, EvalUser>();
    for (const r of rows) {
      if (!users.has(r.user_id)) users.set(r.user_id, { userId: r.user_id, history: [], attempts: [] });
      users.get(r.user_id)!.history.push({ courseId: r.course_id, completed: r.completed, progress: r.progress, rating: r.rating });
    }
    for (const a of attempts) users.get(a.user_id)?.attempts.push({ courseId: a.course_id, categorySlug: a.slug, score: a.score });
    const started = Date.now();
    const result = evaluate(rec, [...users.values()], this.model!.size, k);
    return { ...result, catalogSize: this.model!.size, method: 'leave-one-out (most recent enrollment held out)', runtimeMs: Date.now() - started };
  }
}
