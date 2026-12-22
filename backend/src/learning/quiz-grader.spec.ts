import { gradeQuiz, quizXp, shuffleOptions, visibleResult, type GradableQuestion } from './quiz-grader.js';

const questions: GradableQuestion[] = [
  { id: 'q1', explanation: 'e1', options: [{ id: 'a', isCorrect: true }, { id: 'b', isCorrect: false }] },
  { id: 'q2', explanation: 'e2', options: [{ id: 'c', isCorrect: false }, { id: 'd', isCorrect: true }] },
  { id: 'q3', explanation: 'e3', options: [{ id: 'e', isCorrect: true }, { id: 'f', isCorrect: false }] },
];

describe('gradeQuiz', () => {
  it('scores a perfect attempt as 100 and passed', () => {
    const r = gradeQuiz(questions, [
      { questionId: 'q1', optionId: 'a' },
      { questionId: 'q2', optionId: 'd' },
      { questionId: 'q3', optionId: 'e' },
    ], 70);
    expect(r).toMatchObject({ score: 100, correctCount: 3, total: 3, passed: true });
    expect(r.results.every((x) => x.correct)).toBe(true);
  });

  it('rounds the percentage and applies the passing score', () => {
    const r = gradeQuiz(questions, [
      { questionId: 'q1', optionId: 'a' },
      { questionId: 'q2', optionId: 'd' },
      { questionId: 'q3', optionId: 'f' },
    ], 70);
    expect(r.score).toBe(67);
    expect(r.passed).toBe(false);
    expect(r.results[2]).toMatchObject({ correct: false, selectedOptionId: 'f', correctOptionId: 'e', explanation: 'e3' });
  });

  it('counts unanswered questions as wrong', () => {
    const r = gradeQuiz(questions, [{ questionId: 'q1', optionId: 'a' }], 30);
    expect(r).toMatchObject({ score: 33, correctCount: 1, passed: true });
    expect(r.results[1].selectedOptionId).toBeNull();
  });

  it('never accepts a correct option id borrowed from another question', () => {
    // 'a' is the right answer to q1; submitting it for q3 must not be graded as correct.
    const r = gradeQuiz(questions, [{ questionId: 'q3', optionId: 'a' }], 0);
    expect(r.results[2]).toMatchObject({ correct: false, selectedOptionId: null });
  });

  it('ignores answers for questions that are not in the quiz', () => {
    const r = gradeQuiz(questions, [{ questionId: 'not-a-question', optionId: 'a' }], 50);
    expect(r.correctCount).toBe(0);
  });

  it('returns 0 for an empty quiz instead of dividing by zero', () => {
    expect(gradeQuiz([], [], 50)).toMatchObject({ score: 0, total: 0, passed: false });
  });
});

describe('visibleResult', () => {
  it('hides the correct option and explanation after a failed attempt', () => {
    const r = visibleResult(gradeQuiz(questions, [{ questionId: 'q1', optionId: 'a' }], 70));
    expect(r).toMatchObject({ passed: false, score: 33 });
    expect(r.results[0]).toEqual({ questionId: 'q1', selectedOptionId: 'a', correct: true });
    expect(JSON.stringify(r)).not.toMatch(/correctOptionId|explanation/);
  });

  it('shows them once the student passes', () => {
    const r = visibleResult(gradeQuiz(questions, [{ questionId: 'q1', optionId: 'a' }], 30));
    expect(r.results[1]).toMatchObject({ correct: false, correctOptionId: 'd', explanation: 'e2' });
  });
});

describe('shuffleOptions', () => {
  const options = ['TCP', 'UDP', 'ICMP', 'ARP'].map((label) => ({ label }));

  it('changes the order but keeps every option', () => {
    const orders = new Set(Array.from({ length: 200 }, () => shuffleOptions(options).map((o) => o.label).join()));
    expect(orders.size).toBeGreaterThan(5);
    expect(shuffleOptions(options)).toHaveLength(4);
    expect(new Set(shuffleOptions(options))).toEqual(new Set(options));
    expect(options[0].label).toBe('TCP');
  });

  it.each(['All of the above', 'Both A and B'])('keeps the order when an option is "%s"', (label) => {
    const fixed = [...options, { label }];
    for (let i = 0; i < 20; i++) expect(shuffleOptions(fixed)).toEqual(fixed);
  });
});

describe('quizXp', () => {
  it('awards nothing for a failed attempt', () => expect(quizXp(40, false, false)).toBe(0));
  it('awards nothing when the quiz was already passed before', () => expect(quizXp(100, true, true)).toBe(0));
  it('awards 25 XP for a first pass', () => expect(quizXp(80, true, false)).toBe(25));
  it('adds a 10 XP bonus for a perfect first pass', () => expect(quizXp(100, true, false)).toBe(35));
});
