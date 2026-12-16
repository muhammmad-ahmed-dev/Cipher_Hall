import type { CourseCardRow } from './course-queries.js';
import { toCourseCard } from './course-queries.js';

const row: CourseCardRow = {
  id: 'course-1',
  slug: 'sql-injection-attacks',
  title: 'SQL Injection Attacks',
  description: 'Find, exploit and fix SQL injection.',
  level: 'BEGINNER',
  status: 'PUBLISHED',
  thumbnail_url: '/uploads/sql.png',
  published_at: new Date('2026-01-15T10:00:00Z'),
  created_at: new Date('2026-01-10T09:00:00Z'),
  review_note: null,
  category_id: 3,
  category_slug: 'web-security',
  category_name: 'Web Security',
  category_icon: 'bug',
  instructor_id: 'user-1',
  instructor_name: 'Ada Lovelace',
  instructor_avatar: null,
  lesson_count: 12,
  total_minutes: 240,
  enrollment_count: 34,
  avg_rating: 4.7,
  review_count: 9,
  tags: ['owasp', 'sql'],
};

describe('toCourseCard', () => {
  it('maps snake_case database columns to the API card shape', () => {
    expect(toCourseCard(row)).toEqual({
      id: 'course-1',
      slug: 'sql-injection-attacks',
      title: 'SQL Injection Attacks',
      description: 'Find, exploit and fix SQL injection.',
      level: 'BEGINNER',
      status: 'PUBLISHED',
      thumbnailUrl: '/uploads/sql.png',
      publishedAt: new Date('2026-01-15T10:00:00Z'),
      createdAt: new Date('2026-01-10T09:00:00Z'),
      reviewNote: null,
      category: { id: 3, slug: 'web-security', name: 'Web Security', icon: 'bug' },
      instructor: { id: 'user-1', fullName: 'Ada Lovelace', avatarUrl: null },
      lessonCount: 12,
      totalMinutes: 240,
      enrollmentCount: 34,
      avgRating: 4.7,
      reviewCount: 9,
      tags: ['owasp', 'sql'],
    });
  });

  it('preserves an unrated course with a review note', () => {
    const card = toCourseCard({ ...row, avg_rating: null, review_count: 0, review_note: 'Add a quiz.' });
    expect(card.avgRating).toBeNull();
    expect(card.reviewCount).toBe(0);
    expect(card.reviewNote).toBe('Add a quiz.');
  });
});
