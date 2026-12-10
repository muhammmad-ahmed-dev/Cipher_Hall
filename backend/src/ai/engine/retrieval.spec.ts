import { answerFromPassages } from './retrieval.js';

const passages = [
  {
    title: 'Parameterized queries',
    text:
      'Parameterized queries send the SQL statement and the user data to the database separately. ' +
      'Because the data is never parsed as SQL, an attacker cannot change the structure of the query. ' +
      'Every modern database driver supports placeholders.',
  },
  {
    title: 'Password hashing',
    text: 'Passwords should be hashed with a slow algorithm such as bcrypt or Argon2. A unique salt defeats rainbow tables.',
  },
  { title: 'Empty section', text: '   ' },
];

describe('answerFromPassages (offline tutor)', () => {
  it('answers from the most relevant passage and cites it', () => {
    const r = answerFromPassages(passages, 'How do parameterized queries stop an attacker changing the SQL?');
    expect(r.sources[0]).toBe('Parameterized queries');
    expect(r.answer).toMatch(/never parsed as SQL/);
    expect(r.confidence).toBeGreaterThan(0.04);
  });

  it('routes a different question to a different passage', () => {
    const r = answerFromPassages(passages, 'Why use bcrypt and a salt for passwords?');
    expect(r.sources).toEqual(['Password hashing']);
  });

  it('admits when the lesson does not cover the question and lists its topics', () => {
    const r = answerFromPassages(passages, 'kubernetes pod scheduling');
    expect(r.sources).toEqual([]);
    expect(r.answer).toMatch(/couldn't find that/);
    expect(r.answer).toMatch(/- Password hashing/);
  });

  it('answers "what is this lesson about?" from the overview and objectives', () => {
    const summary = { overview: 'This lesson explains SQL injection. It shows how to prevent it.', objectives: ['Use parameterized queries', 'Hash passwords'] };
    for (const q of ['What is the main idea of this lesson?', 'Can you summarize this?', 'What will I learn here?']) {
      const r = answerFromPassages(passages, q, summary);
      expect(r.sources).toEqual(['Overview']);
      expect(r.answer).toMatch(/explains SQL injection/);
      expect(r.answer).toMatch(/- Use parameterized queries/);
    }
  });

  it('still answers topic questions from the passages when a summary is available', () => {
    const r = answerFromPassages(passages, 'Why use bcrypt and a salt for passwords?', { overview: 'Intro.', objectives: [] });
    expect(r.sources).toEqual(['Password hashing']);
  });

  it('handles a lesson with no text', () => {
    expect(answerFromPassages([{ title: 'x', text: '' }], 'anything').confidence).toBe(0);
  });
});
