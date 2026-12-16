import { gradeQuiz, quizXp, type GradableQuestion } from './quiz-grader.js';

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

describe('quizXp', () => {
  it('awards nothing for a failed attempt', () => expect(quizXp(40, false, false)).toBe(0));
  it('awards nothing when the quiz was already passed before', () => expect(quizXp(100, true, true)).toBe(0));
  it('awards 25 XP for a first pass', () => expect(quizXp(80, true, false)).toBe(25));
  it('adds a 10 XP bonus for a perfect first pass', () => expect(quizXp(100, true, false)).toBe(35));
});
