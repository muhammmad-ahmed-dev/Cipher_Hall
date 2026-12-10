import { cosine, normalize, TfIdfIndex, tokenize, weightedCentroid } from './tfidf.js';

describe('tokenize', () => {
  it('lower-cases, strips HTML and drops stopwords and numbers', () => {
    expect(tokenize('<p>The SQL Injection attack in 2024</p>')).toEqual(['sql', 'injection', 'attack']);
  });

  it('keeps security terms like c++ and c#', () => {
    expect(tokenize('Exploits in C++ and C#')).toEqual(['exploit', 'c++', 'c#']);
  });

  it('applies light plural stemming without breaking words ending in "ss"', () => {
    expect(tokenize('firewalls access passwords')).toEqual(['firewall', 'access', 'password']);
  });
});

describe('TfIdfIndex', () => {
  const index = new TfIdfIndex([
    { id: 'sqli', text: 'SQL injection attacks against database queries' },
    { id: 'xss', text: 'Cross site scripting attacks in the browser' },
    { id: 'crypto', text: 'Symmetric encryption, AES keys and block ciphers' },
  ]);

  it('produces unit-length vectors', () => {
    const v = index.vector('sqli')!;
    const norm = Math.sqrt([...v.values()].reduce((s, x) => s + x * x, 0));
    expect(norm).toBeCloseTo(1);
  });

  it('ranks the relevant document first for a query', () => {
    const q = index.embed('how do injection attacks reach the database?');
    const ranked = ['sqli', 'xss', 'crypto'].sort((a, b) => cosine(q, index.vector(b)!) - cosine(q, index.vector(a)!));
    expect(ranked[0]).toBe('sqli');
  });

  it('weights rare terms above common ones', () => {
    const v = index.vector('sqli')!;
    expect(v.get('sql')!).toBeGreaterThan(v.get('attack')!); // "attack" appears in two documents
  });

  it('ignores query terms the corpus has never seen', () => {
    expect(index.embed('quantum blockchain').size).toBe(0);
  });
});

describe('vector helpers', () => {
  it('cosine of a normalised vector with itself is 1, with a disjoint one is 0', () => {
    const a = normalize(new Map([['x', 3], ['y', 4]]));
    expect(cosine(a, a)).toBeCloseTo(1);
    expect(cosine(a, new Map([['z', 1]]))).toBe(0);
  });

  it('normalize leaves the zero vector unchanged', () => {
    expect(normalize(new Map()).size).toBe(0);
  });

  it('weightedCentroid favours heavier weights and skips zero weights', () => {
    const c = weightedCentroid([
      { vector: new Map([['a', 1]]), weight: 3 },
      { vector: new Map([['b', 1]]), weight: 1 },
      { vector: new Map([['c', 1]]), weight: 0 },
    ]);
    expect(c.get('a')!).toBeGreaterThan(c.get('b')!);
    expect(c.has('c')).toBe(false);
  });
});
