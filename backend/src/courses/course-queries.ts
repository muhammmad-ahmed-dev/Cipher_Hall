/**
 * Shared SQL for "course card" data (catalog, dashboards, AI recommendations).
 * Aggregates (lesson count, enrollments, rating) are computed on read instead of
 * being stored on the courses table, which keeps the schema in 3NF.
 */
export const COURSE_CARD_SELECT = `
  SELECT c.id, c.slug, c.title, c.description, c.level, c.status, c.thumbnail_url, c.published_at, c.created_at,
         c.review_note,
         cat.id AS category_id, cat.slug AS category_slug, cat.name AS category_name, cat.icon AS category_icon,
         u.id AS instructor_id, u.full_name AS instructor_name, u.avatar_url AS instructor_avatar,
         COALESCE(ls.lesson_count, 0) AS lesson_count, COALESCE(ls.total_minutes, 0) AS total_minutes,
         COALESCE(es.enrollments, 0) AS enrollment_count,
         rs.avg_rating, COALESCE(rs.review_count, 0) AS review_count,
         COALESCE(tg.tags, '{}') AS tags
    FROM courses c
    JOIN categories cat ON cat.id = c.category_id
    JOIN users u ON u.id = c.instructor_id
    LEFT JOIN LATERAL (SELECT count(*)::int AS lesson_count, sum(duration_minutes)::int AS total_minutes
                         FROM lessons WHERE course_id = c.id) ls ON true
    LEFT JOIN LATERAL (SELECT count(*)::int AS enrollments FROM enrollments WHERE course_id = c.id) es ON true
    LEFT JOIN LATERAL (SELECT round(avg(rating)::numeric, 1)::float AS avg_rating, count(*)::int AS review_count
                         FROM reviews WHERE course_id = c.id) rs ON true
    LEFT JOIN LATERAL (SELECT array_agg(t.name ORDER BY t.name) AS tags
                         FROM course_tags ct JOIN tags t ON t.id = ct.tag_id WHERE ct.course_id = c.id) tg ON true`;

export interface CourseCardRow {
  id: string;
  slug: string;
  title: string;
  description: string;
  level: string;
  status: string;
  thumbnail_url: string | null;
  published_at: Date | null;
  created_at: Date;
  review_note: string | null;
  category_id: number;
  category_slug: string;
  category_name: string;
  category_icon: string;
  instructor_id: string;
  instructor_name: string;
  instructor_avatar: string | null;
  lesson_count: number;
  total_minutes: number;
  enrollment_count: number;
  avg_rating: number | null;
  review_count: number;
  tags: string[];
}

export type CourseCard = ReturnType<typeof toCourseCard>;

export function toCourseCard(r: CourseCardRow) {
  return {
    id: r.id,
    slug: r.slug,
    title: r.title,
    description: r.description,
    level: r.level,
    status: r.status,
    thumbnailUrl: r.thumbnail_url,
    publishedAt: r.published_at,
    createdAt: r.created_at,
    reviewNote: r.review_note,
    category: { id: r.category_id, slug: r.category_slug, name: r.category_name, icon: r.category_icon },
    instructor: { id: r.instructor_id, fullName: r.instructor_name, avatarUrl: r.instructor_avatar },
    lessonCount: r.lesson_count,
    totalMinutes: r.total_minutes,
    enrollmentCount: r.enrollment_count,
    avgRating: r.avg_rating,
    reviewCount: r.review_count,
    tags: r.tags,
  };
}
