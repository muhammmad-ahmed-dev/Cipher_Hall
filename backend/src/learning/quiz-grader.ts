import { randomInt } from 'node:crypto';

/**
 * Pure grading function (no database), so it is easy to unit test.
 * The client only ever sends option ids; correctness is decided here, on the server.
 */
export interface GradableQuestion {
  id: string;
  explanation: string;
  options: { id: string; isCorrect: boolean }[];
}

export interface SubmittedAnswer {
  questionId: string;
  optionId: string | null;
}

export interface GradeResult {
  score: number; // 0..100
  correctCount: number;
  total: number;
  passed: boolean;
  results: { questionId: string; selectedOptionId: string | null; correctOptionId: string | null; correct: boolean; explanation: string }[];
}

export function gradeQuiz(questions: GradableQuestion[], answers: SubmittedAnswer[], passingScore: number): GradeResult {
  const chosen = new Map(answers.map((a) => [a.questionId, a.optionId]));
  const results = questions.map((q) => {
    const selected = chosen.get(q.id) ?? null;
    // An option id from a different question never counts as correct.
    const selectedValid = selected !== null && q.options.some((o) => o.id === selected);
    const correctOption = q.options.find((o) => o.isCorrect) ?? null;
    const correct = selectedValid && correctOption?.id === selected;
    return {
      questionId: q.id,
      selectedOptionId: selectedValid ? selected : null,
      correctOptionId: correctOption?.id ?? null,
      correct,
      explanation: q.explanation,
    };
  });
  const correctCount = results.filter((r) => r.correct).length;
  const total = questions.length;
  const score = total === 0 ? 0 : Math.round((correctCount / total) * 100);
  return { score, correctCount, total, passed: score >= passingScore, results };
}

/**
 * What the student may see after an attempt. A failed attempt says which answers were wrong, but not
 * the right option or its explanation: otherwise the key could be memorised and used to pass.
 */
export function visibleResult(graded: GradeResult) {
  if (graded.passed) return graded;
  return {
    ...graded,
    results: graded.results.map(({ questionId, selectedOptionId, correct }) => ({ questionId, selectedOptionId, correct })),
  };
}

// "All of the above" or "Both A and B" only make sense in the order the instructor wrote.
const ORDER_MATTERS = /\b(above|below|previous|following options)\b|\b(both|neither|only|options?)\s+\(?[a-h]\)?\b(?=\s*(,|and|or|nor|&|$))/i;

/** A new option order for each attempt (Fisher-Yates), so remembering "a, b, c" does not help. */
export function shuffleOptions<T extends { label: string }>(options: T[]): T[] {
  const out = [...options];
  if (out.some((o) => ORDER_MATTERS.test(o.label))) return out;
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** XP for a quiz attempt: only the first pass of a quiz earns XP, with a bonus for 100%. */
export function quizXp(score: number, passed: boolean, alreadyPassed: boolean): number {
  if (!passed || alreadyPassed) return 0;
  return 25 + (score === 100 ? 10 : 0);
}
