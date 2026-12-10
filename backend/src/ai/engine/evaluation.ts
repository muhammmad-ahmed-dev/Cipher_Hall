import { Recommender, type LearnerHistory } from './recommender.js';

export interface EvalUser {
  userId: string;
  /** Enrollments ordered oldest -> newest. */
  history: LearnerHistory['enrollments'];
  /** Quiz attempts with the category each belongs to. */
  attempts: { courseId: string; categorySlug: string; score: number }[];
}

export interface EvalMetrics {
  k: number;
  usersEvaluated: number;
  hitRate: number; // share of users whose held-out course appears in the top-k
  precisionAtK: number; // hits / k, averaged
  mrr: number; // mean reciprocal rank of the held-out course (0 if outside the full ranking)
  catalogCoverage: number; // distinct courses recommended / catalog size
}

/**
 * Offline evaluation by leave-one-out:
 * for each learner with >= 3 enrollments, hide the most recent one, recommend from the rest,
 * and check whether the hidden course is ranked highly. Compared with a popularity baseline.
 */
export function evaluate(recommender: Recommender, users: EvalUser[], catalogSize: number, k = 5) {
  const model = { hits: 0, rr: 0, recommended: new Set<string>() };
  const baseline = { hits: 0, rr: 0, recommended: new Set<string>() };
  let n = 0;

  for (const u of users) {
    if (u.history.length < 3) continue;
    const heldOut = u.history[u.history.length - 1];
    const visible = u.history.slice(0, -1);
    const visibleIds = new Set(visible.map((e) => e.courseId));
    const scores = new Map<string, { sum: number; n: number }>();
    for (const a of u.attempts) {
      if (a.courseId === heldOut.courseId) continue; // no leakage from the hidden course
      const s = scores.get(a.categorySlug) ?? { sum: 0, n: 0 };
      s.sum += a.score;
      s.n += 1;
      scores.set(a.categorySlug, s);
    }
    const categoryScores = new Map([...scores].map(([c, s]) => [c, { avg: s.sum / s.n, attempts: s.n }]));

    const ranking = recommender.recommend({ enrollments: visible, categoryScores }, catalogSize).map((r) => r.courseId);
    const pos = ranking.indexOf(heldOut.courseId);
    if (pos >= 0 && pos < k) model.hits++;
    if (pos >= 0) model.rr += 1 / (pos + 1);
    ranking.slice(0, k).forEach((id) => model.recommended.add(id));

    const popRanking = recommender.popularityRanking(visibleIds, catalogSize);
    const bpos = popRanking.indexOf(heldOut.courseId);
    if (bpos >= 0 && bpos < k) baseline.hits++;
    if (bpos >= 0) baseline.rr += 1 / (bpos + 1);
    popRanking.slice(0, k).forEach((id) => baseline.recommended.add(id));
    n++;
  }

  const metrics = (m: typeof model): EvalMetrics => ({
    k,
    usersEvaluated: n,
    hitRate: n ? round(m.hits / n) : 0,
    precisionAtK: n ? round(m.hits / (n * k)) : 0,
    mrr: n ? round(m.rr / n) : 0,
    catalogCoverage: round(m.recommended.size / Math.max(1, catalogSize)),
  });
  return { model: metrics(model), popularityBaseline: metrics(baseline) };
}

const round = (x: number) => Math.round(x * 1000) / 1000;
