import { cosine, TfIdfIndex, weightedCentroid } from './tfidf.js';

/**
 * Hybrid course recommender.
 *
 *   score = 0.55 * contentSimilarity   (TF-IDF cosine between the learner's profile and the course)
 *         + 0.20 * weakAreaBoost       (categories where the learner's quiz average is below 70%)
 *         + 0.15 * progression         (next level in a category the learner has completed)
 *         + 0.10 * popularity          (Bayesian-average rating and enrolment count)
 *
 * A new learner with no history gets a cold-start ranking (popularity + beginner-friendliness).
 * Results are diversified: at most 2 courses per category in the top-k.
 * Every recommendation carries human-readable reasons (explainable AI).
 */
export const WEIGHTS = { content: 0.55, weak: 0.2, progression: 0.15, popularity: 0.1 } as const;
export const WEAK_THRESHOLD = 70;
const LEVEL_RANK: Record<string, number> = { BEGINNER: 0, INTERMEDIATE: 1, ADVANCED: 2 };

export interface CourseFeatures {
  id: string;
  title: string;
  categorySlug: string;
  categoryName: string;
  level: string;
  text: string; // title + description + tags + lesson titles
  avgRating: number | null;
  reviewCount: number;
  enrollmentCount: number;
}

export interface LearnerHistory {
  enrollments: { courseId: string; progress: number; completed: boolean; rating: number | null }[];
  /** Average quiz score (0-100) per category slug. */
  categoryScores: Map<string, { avg: number; attempts: number }>;
}

export interface Recommendation {
  courseId: string;
  score: number;
  reasons: string[];
  components: { content: number; weak: number; progression: number; popularity: number };
}

export class Recommender {
  readonly index: TfIdfIndex;
  private readonly byId: Map<string, CourseFeatures>;
  private readonly popularity: Map<string, number>;

  constructor(private readonly courses: CourseFeatures[]) {
    this.index = new TfIdfIndex(courses.map((c) => ({ id: c.id, text: c.text })));
    this.byId = new Map(courses.map((c) => [c.id, c]));
    this.popularity = popularityScores(courses);
  }

  recommend(history: LearnerHistory, k = 6): Recommendation[] {
    const enrolled = new Set(history.enrollments.map((e) => e.courseId));
    const candidates = this.courses.filter((c) => !enrolled.has(c.id));
    if (!history.enrollments.length) return this.coldStart(candidates, k);

    // 1. Interest profile: weighted centroid of the courses the learner engaged with.
    const profile = weightedCentroid(
      history.enrollments
        .map((e) => ({
          vector: this.index.vector(e.courseId)!,
          weight: (e.completed ? 1 : 0.5 + 0.5 * e.progress) + (e.rating ? (e.rating - 3) * 0.25 : 0),
        }))
        .filter((x) => x.vector),
    );

    // 2. Weak areas and highest completed level per category.
    const weak = new Map<string, number>();
    for (const [cat, s] of history.categoryScores) {
      if (s.attempts >= 2 && s.avg < WEAK_THRESHOLD) weak.set(cat, (WEAK_THRESHOLD - s.avg) / WEAK_THRESHOLD);
    }
    const completedLevel = new Map<string, { rank: number; title: string }>();
    for (const e of history.enrollments) {
      const c = this.byId.get(e.courseId);
      if (!c || !e.completed) continue;
      const rank = LEVEL_RANK[c.level] ?? 0;
      if ((completedLevel.get(c.categorySlug)?.rank ?? -1) < rank) completedLevel.set(c.categorySlug, { rank, title: c.title });
    }

    const scored = candidates.map((c) => {
      const vec = this.index.vector(c.id)!;
      const content = cosine(profile, vec);
      const levelRank = LEVEL_RANK[c.level] ?? 0;
      // Reinforce weak categories with beginner/intermediate material, not advanced.
      const weakness = weak.get(c.categorySlug) ?? 0;
      const weakBoost = weakness > 0 && levelRank <= 1 ? Math.min(1, 0.5 + weakness) : 0;
      const done = completedLevel.get(c.categorySlug);
      const progression = done ? (levelRank === done.rank + 1 ? 1 : levelRank === done.rank ? 0.4 : 0) : 0;
      const popularity = this.popularity.get(c.id) ?? 0;
      const components = { content, weak: weakBoost, progression, popularity };
      const score =
        WEIGHTS.content * content + WEIGHTS.weak * weakBoost + WEIGHTS.progression * progression + WEIGHTS.popularity * popularity;
      return { course: c, score, components };
    });

    scored.sort((a, b) => b.score - a.score);
    return diversify(scored, k).map(({ course, score, components }) => ({
      courseId: course.id,
      score: round(score),
      components: { content: round(components.content), weak: round(components.weak), progression: round(components.progression), popularity: round(components.popularity) },
      reasons: this.explain(course, components, history, weak, completedLevel),
    }));
  }

  /** Content-based "students who liked this also..." for a course page. */
  similar(courseId: string, k = 4): { courseId: string; similarity: number }[] {
    const v = this.index.vector(courseId);
    if (!v) return [];
    return this.courses
      .filter((c) => c.id !== courseId)
      .map((c) => ({ courseId: c.id, similarity: round(cosine(v, this.index.vector(c.id)!)) }))
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, k);
  }

  /** Baseline used in the evaluation: rank purely by popularity. */
  popularityRanking(exclude: Set<string>, k: number): string[] {
    return this.courses
      .filter((c) => !exclude.has(c.id))
      .sort((a, b) => (this.popularity.get(b.id) ?? 0) - (this.popularity.get(a.id) ?? 0))
      .slice(0, k)
      .map((c) => c.id);
  }

  private coldStart(candidates: CourseFeatures[], k: number): Recommendation[] {
    const scored = candidates.map((c) => {
      const popularity = this.popularity.get(c.id) ?? 0;
      const beginner = c.level === 'BEGINNER' ? 1 : c.level === 'INTERMEDIATE' ? 0.4 : 0;
      return { course: c, score: 0.6 * popularity + 0.4 * beginner, components: { content: 0, weak: 0, progression: 0, popularity } };
    });
    scored.sort((a, b) => b.score - a.score);
    return diversify(scored, k).map(({ course, score, components }) => ({
      courseId: course.id,
      score: round(score),
      components,
      reasons: [
        course.level === 'BEGINNER' ? 'Great starting point for new learners' : 'Popular next step on CipherHall',
        course.avgRating ? `Rated ${course.avgRating.toFixed(1)}/5 by ${course.reviewCount} learners` : `${course.enrollmentCount} learners enrolled`,
      ],
    }));
  }

  private explain(
    course: CourseFeatures,
    comp: Recommendation['components'],
    history: LearnerHistory,
    weak: Map<string, number>,
    completedLevel: Map<string, { rank: number; title: string }>,
  ): string[] {
    const reasons: { weight: number; text: string }[] = [];
    if (comp.content > 0.05) {
      const vec = this.index.vector(course.id)!;
      const closest = history.enrollments
        .map((e) => ({ c: this.byId.get(e.courseId), sim: cosine(vec, this.index.vector(e.courseId) ?? new Map()) }))
        .filter((x) => x.c)
        .sort((a, b) => b.sim - a.sim)[0];
      if (closest?.c) reasons.push({ weight: WEIGHTS.content * comp.content, text: `Builds on what you studied in "${closest.c.title}"` });
    }
    if (comp.weak > 0) {
      const avg = Math.round(history.categoryScores.get(course.categorySlug)?.avg ?? 0);
      reasons.push({ weight: WEIGHTS.weak * comp.weak, text: `Strengthens a weak area: ${course.categoryName} (your quiz average is ${avg}%)` });
    }
    if (comp.progression > 0.5) {
      const done = completedLevel.get(course.categorySlug);
      reasons.push({ weight: WEIGHTS.progression * comp.progression, text: `Next level after completing "${done?.title}"` });
    }
    if (course.avgRating && course.avgRating >= 4) {
      reasons.push({ weight: WEIGHTS.popularity * comp.popularity, text: `Highly rated: ${course.avgRating.toFixed(1)}/5 from ${course.reviewCount} reviews` });
    }
    if (!reasons.length) reasons.push({ weight: 0, text: `Expands your skills into ${course.categoryName}` });
    void weak;
    return reasons.sort((a, b) => b.weight - a.weight).map((r) => r.text);
  }
}

/** Bayesian average rating (prior 3.5 with weight 5) blended with log-scaled enrolments, in [0,1]. */
export function popularityScores(courses: CourseFeatures[]): Map<string, number> {
  const maxEnroll = Math.max(1, ...courses.map((c) => c.enrollmentCount));
  const prior = 3.5;
  const priorWeight = 5;
  return new Map(
    courses.map((c) => {
      const bayes = (prior * priorWeight + (c.avgRating ?? prior) * c.reviewCount) / (priorWeight + c.reviewCount);
      const ratingPart = (bayes - 1) / 4;
      const enrollPart = Math.log1p(c.enrollmentCount) / Math.log1p(maxEnroll);
      return [c.id, 0.6 * ratingPart + 0.4 * enrollPart];
    }),
  );
}

function diversify<T extends { course: CourseFeatures }>(sorted: T[], k: number, perCategory = 2): T[] {
  const out: T[] = [];
  const counts = new Map<string, number>();
  for (const item of sorted) {
    const n = counts.get(item.course.categorySlug) ?? 0;
    if (n >= perCategory) continue;
    counts.set(item.course.categorySlug, n + 1);
    out.push(item);
    if (out.length === k) return out;
  }
  // Not enough variety: fill with the best remaining.
  for (const item of sorted) {
    if (out.length === k) break;
    if (!out.includes(item)) out.push(item);
  }
  return out;
}

const round = (x: number) => Math.round(x * 1000) / 1000;
