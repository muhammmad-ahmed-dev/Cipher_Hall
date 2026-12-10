import { evaluate, type EvalUser } from './evaluation.js';
import { popularityScores, Recommender, WEIGHTS, type CourseFeatures, type LearnerHistory } from './recommender.js';

const course = (id: string, categorySlug: string, level: string, text: string, extra: Partial<CourseFeatures> = {}): CourseFeatures => ({
  id,
  title: id,
  categorySlug,
  categoryName: categorySlug,
  level,
  text,
  avgRating: 4.2,
  reviewCount: 10,
  enrollmentCount: 20,
  ...extra,
});

const catalog: CourseFeatures[] = [
  course('web-101', 'web', 'BEGINNER', 'web application security http cookies sessions owasp'),
  course('web-201', 'web', 'INTERMEDIATE', 'web application owasp injection cross site scripting csrf'),
  course('web-301', 'web', 'ADVANCED', 'advanced web exploitation deserialization ssrf owasp'),
  course('crypto-101', 'crypto', 'BEGINNER', 'cryptography encryption hashing keys aes rsa'),
  course('crypto-201', 'crypto', 'INTERMEDIATE', 'public key cryptography rsa elliptic curve signatures'),
  course('net-101', 'net', 'BEGINNER', 'network protocols tcp ip packets routing firewall', { enrollmentCount: 90, avgRating: 4.9, reviewCount: 40 }),
  course('net-201', 'net', 'INTERMEDIATE', 'network intrusion detection packet analysis wireshark'),
  course('cloud-101', 'cloud', 'BEGINNER', 'cloud security iam aws shared responsibility'),
];

const history = (enrollments: LearnerHistory['enrollments'], scores: [string, number, number][] = []): LearnerHistory => ({
  enrollments,
  categoryScores: new Map(scores.map(([c, avg, attempts]) => [c, { avg, attempts }])),
});

describe('Recommender', () => {
  const rec = new Recommender(catalog);

  it('weights sum to 1 so scores stay in [0, 1]', () => {
    expect(Object.values(WEIGHTS).reduce((a, b) => a + b, 0)).toBeCloseTo(1);
  });

  it('never recommends a course the learner is already enrolled in', () => {
    const out = rec.recommend(history([{ courseId: 'web-101', progress: 1, completed: true, rating: 5 }]), 8);
    expect(out.map((r) => r.courseId)).not.toContain('web-101');
  });

  it('uses a cold-start ranking for a new learner, led by beginner-friendly popular courses', () => {
    const out = rec.recommend(history([]), 3);
    expect(out).toHaveLength(3);
    expect(out[0].courseId).toBe('net-101');
    expect(out[0].reasons[0]).toMatch(/starting point/);
  });

  it('suggests the next level after a completed course and explains why', () => {
    const out = rec.recommend(history([{ courseId: 'web-101', progress: 1, completed: true, rating: 5 }]), 3);
    expect(out[0].courseId).toBe('web-201');
    expect(out[0].components.progression).toBe(1);
    expect(out[0].reasons.join(' ')).toMatch(/Next level after completing "web-101"/);
  });

  it('boosts a weak area (quiz average below 70%) with non-advanced material', () => {
    const out = rec.recommend(
      history([{ courseId: 'web-101', progress: 1, completed: true, rating: null }], [['crypto', 40, 3]]),
      8,
    );
    const crypto = out.find((r) => r.courseId === 'crypto-101')!;
    expect(crypto.components.weak).toBeGreaterThan(0);
    expect(crypto.reasons.join(' ')).toMatch(/weak area: crypto \(your quiz average is 40%\)/);
  });

  it('ignores a weak area backed by only one quiz attempt', () => {
    const out = rec.recommend(history([{ courseId: 'web-101', progress: 1, completed: true, rating: null }], [['crypto', 10, 1]]), 8);
    expect(out.every((r) => r.components.weak === 0)).toBe(true);
  });

  it('shows at most two courses per category in the top results', () => {
    const out = rec.recommend(history([{ courseId: 'net-101', progress: 0.5, completed: false, rating: null }]), 4);
    const perCat = new Map<string, number>();
    for (const r of out) {
      const cat = catalog.find((c) => c.id === r.courseId)!.categorySlug;
      perCat.set(cat, (perCat.get(cat) ?? 0) + 1);
    }
    expect(Math.max(...perCat.values())).toBeLessThanOrEqual(2);
  });

  it('finds similar courses by content', () => {
    const [top] = rec.similar('crypto-101', 1);
    expect(top.courseId).toBe('crypto-201');
    expect(top.similarity).toBeGreaterThan(0);
  });
});

describe('popularityScores', () => {
  it('pulls few-review ratings towards the prior (Bayesian average)', () => {
    const scores = popularityScores([
      course('one-review', 'x', 'BEGINNER', 'a', { avgRating: 5, reviewCount: 1, enrollmentCount: 10 }),
      course('many-reviews', 'x', 'BEGINNER', 'b', { avgRating: 4.6, reviewCount: 200, enrollmentCount: 10 }),
    ]);
    expect(scores.get('many-reviews')!).toBeGreaterThan(scores.get('one-review')!);
  });
});

describe('evaluate (leave-one-out)', () => {
  it('beats the popularity baseline when learners follow a learning path', () => {
    const rec = new Recommender(catalog);
    const users: EvalUser[] = ['u1', 'u2', 'u3'].map((userId) => ({
      userId,
      history: ['web-101', 'cloud-101', 'web-201'].map((courseId) => ({ courseId, progress: 1, completed: true, rating: 5 })),
      attempts: [],
    }));
    users.push({
      userId: 'u4',
      history: ['crypto-101', 'web-101', 'crypto-201'].map((courseId) => ({ courseId, progress: 1, completed: true, rating: null })),
      attempts: [],
    });
    const { model, popularityBaseline } = evaluate(rec, users, catalog.length, 3);
    expect(model.usersEvaluated).toBe(4);
    expect(model.hitRate).toBe(1);
    expect(model.hitRate).toBeGreaterThan(popularityBaseline.hitRate);
    expect(model.mrr).toBeGreaterThan(popularityBaseline.mrr);
  });

  it('skips learners with fewer than three enrollments', () => {
    const rec = new Recommender(catalog);
    const r = evaluate(rec, [{ userId: 'x', history: [{ courseId: 'web-101', progress: 1, completed: true, rating: null }], attempts: [] }], catalog.length);
    expect(r.model).toMatchObject({ usersEvaluated: 0, hitRate: 0, mrr: 0 });
  });
});
