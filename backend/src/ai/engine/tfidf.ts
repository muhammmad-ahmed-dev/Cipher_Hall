/**
 * Minimal TF-IDF vector space model (no external ML library, so every step can be
 * explained in the viva):
 *   tf(t, d)  = count of term t in document d / number of terms in d
 *   idf(t)    = ln((1 + N) / (1 + df(t))) + 1          (smoothed)
 *   weight    = tf * idf, then each vector is L2-normalised
 *   similarity = cosine = dot product of two normalised vectors
 */
export type SparseVector = Map<string, number>;

const STOPWORDS = new Set(
  (
    'a an and are as at be been but by can do does for from has have how i if in into is it its may more most no not of on or our ' +
    'over should so such than that the their then there these they this to too under up use used using was we were what when where ' +
    'which while who why will with you your about after all also any before between both each few other own same some through ' +
    'learn learning lesson course understand introduction overview basics key how what'
  ).split(' '),
);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/<[^>]+>/g, ' ')
    .split(/[^a-z0-9+#]+/)
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t) && !/^\d+$/.test(t))
    .map((t) => (t.length > 4 && t.endsWith('s') && !t.endsWith('ss') ? t.slice(0, -1) : t));
}

export class TfIdfIndex {
  private readonly idf = new Map<string, number>();
  private readonly vectors = new Map<string, SparseVector>();

  constructor(docs: { id: string; text: string }[]) {
    const tokenized = docs.map((d) => ({ id: d.id, tokens: tokenize(d.text) }));
    const df = new Map<string, number>();
    for (const d of tokenized) for (const t of new Set(d.tokens)) df.set(t, (df.get(t) ?? 0) + 1);
    const n = docs.length;
    for (const [t, f] of df) this.idf.set(t, Math.log((1 + n) / (1 + f)) + 1);
    for (const d of tokenized) this.vectors.set(d.id, this.weigh(d.tokens));
  }

  get size() {
    return this.vectors.size;
  }

  vector(id: string): SparseVector | undefined {
    return this.vectors.get(id);
  }

  /** Vector for arbitrary text (e.g. a student's question) in this index's term space. */
  embed(text: string): SparseVector {
    return this.weigh(tokenize(text));
  }

  private weigh(tokens: string[]): SparseVector {
    const tf = new Map<string, number>();
    for (const t of tokens) tf.set(t, (tf.get(t) ?? 0) + 1);
    const v: SparseVector = new Map();
    for (const [t, c] of tf) {
      const idf = this.idf.get(t);
      if (idf) v.set(t, (c / tokens.length) * idf);
    }
    return normalize(v);
  }
}

export function normalize(v: SparseVector): SparseVector {
  let norm = 0;
  for (const x of v.values()) norm += x * x;
  norm = Math.sqrt(norm);
  if (norm === 0) return v;
  const out: SparseVector = new Map();
  for (const [k, x] of v) out.set(k, x / norm);
  return out;
}

export function cosine(a: SparseVector, b: SparseVector): number {
  const [small, large] = a.size < b.size ? [a, b] : [b, a];
  let dot = 0;
  for (const [k, x] of small) {
    const y = large.get(k);
    if (y) dot += x * y;
  }
  return dot;
}

/** Weighted sum of vectors, re-normalised (used to build a learner's interest profile). */
export function weightedCentroid(items: { vector: SparseVector; weight: number }[]): SparseVector {
  const sum: SparseVector = new Map();
  for (const { vector, weight } of items) {
    if (weight === 0) continue;
    for (const [k, x] of vector) sum.set(k, (sum.get(k) ?? 0) + x * weight);
  }
  for (const [k, x] of sum) if (x <= 0) sum.delete(k);
  return normalize(sum);
}
