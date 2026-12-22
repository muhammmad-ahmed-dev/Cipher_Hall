import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion, useTransform } from 'framer-motion'
import { ArrowLeft, ArrowRight, CircleCheck, CircleX, ListChecks, RotateCcw, Send } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { api, errorMessage } from '../lib/api'
import { Badge, Button, EASE, cx } from './ui'

const LETTERS = 'ABCDEFGH'

/** Score that counts up from 0 inside a ring that fills to the same value. */
function ScoreDial({ score, passed, passingScore }) {
  const v = useMotionValue(0)
  const text = useTransform(v, (n) => `${Math.round(n)}%`)
  const size = 132
  const stroke = 9
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const offset = useTransform(v, (n) => c * (1 - n / 100))
  const reduce = useReducedMotion()
  useEffect(() => {
    const a = animate(v, score, reduce ? { duration: 0 } : { duration: 1.2, ease: EASE, delay: 0.2 })
    return () => a.stop()
  }, [score, v, reduce])
  const tone = passed ? 'var(--color-defend)' : 'var(--color-attack)'
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-deep)" strokeWidth={stroke} />
        {/* pass mark tick */}
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-faint)" strokeWidth={stroke} strokeDasharray={`2 ${c}`} strokeDashoffset={-c * (passingScore / 100) + 1} />
        <motion.circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={tone} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} style={{ strokeDashoffset: offset }} />
      </svg>
      <motion.span className="absolute inset-0 flex items-center justify-center font-display text-4xl font-semibold" style={{ color: tone }}>{text}</motion.span>
    </div>
  )
}

/** Dots along the top of the quiz: answered, current and (after grading) right or wrong. */
function Track({ questions, index, answers, byQuestion, onJump }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Questions">
      {questions.map((q, i) => {
        const r = byQuestion.get(q.id)
        const state = r ? (r.correct ? 'right' : 'wrong') : answers[q.id] ? 'answered' : 'open'
        return (
          <button
            key={q.id}
            type="button"
            onClick={() => onJump(i)}
            aria-label={`Question ${i + 1}${state === 'answered' ? ', answered' : state === 'right' ? ', correct' : state === 'wrong' ? ', incorrect' : ''}`}
            aria-current={i === index ? 'step' : undefined}
            className={cx(
              'relative h-2 rounded-full transition-all duration-300',
              i === index ? 'w-8' : 'w-4 hover:w-5',
              state === 'right' ? 'bg-pass' : state === 'wrong' ? 'bg-fail' : state === 'answered' ? 'bg-ice' : 'bg-line',
              i === index && 'ring-2 ring-paper/30 ring-offset-2 ring-offset-panel',
            )}
          />
        )
      })}
    </div>
  )
}

/**
 * Lesson quiz, one question at a time. The client only ever holds option ids; the server grades
 * the whole attempt and says which answers were right. The correct options and explanations only
 * come back after a pass; a failed attempt shows what was wrong without giving the answers away.
 */
export function QuizPanel({ lesson, onRewarded, preview = false }) {
  const summary = lesson.quiz
  const [quiz, setQuiz] = useState(null)
  const [answers, setAnswers] = useState({})
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const [index, setIndex] = useState(0)
  const [dir, setDir] = useState(1)
  const root = useRef(null)

  const start = async () => {
    setBusy(true)
    try {
      const { data } = await api.get(`/lessons/${lesson.id}/quiz`)
      setQuiz(data)
      setAnswers({})
      setResult(null)
      setIndex(0)
      setDir(1)
      setTimeout(() => root.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const submit = async () => {
    setBusy(true)
    try {
      const payload = { answers: quiz.questions.map((q) => ({ questionId: q.id, optionId: answers[q.id] })).filter((a) => a.optionId) }
      const { data } = await api.post(`/quizzes/${quiz.id}/attempts`, payload)
      setResult(data)
      setIndex(0)
      onRewarded?.(data)
      root.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const total = quiz?.questions.length ?? 0
  const answered = quiz ? quiz.questions.filter((q) => answers[q.id]).length : 0
  const byQuestion = new Map(result?.results.map((r) => [r.questionId, r]) ?? [])
  const q = quiz?.questions[index]
  const last = index === total - 1

  const go = (i) => {
    if (!quiz) return
    const next = Math.max(0, Math.min(total - 1, i))
    setDir(next >= index ? 1 : -1)
    setIndex(next)
  }
  const choose = (optionId) => {
    if (result || !q) return
    setAnswers((a) => ({ ...a, [q.id]: optionId }))
  }

  // Keyboard: 1-9 or A-H picks an option, Enter moves on, arrow keys step through questions.
  useEffect(() => {
    if (!quiz || !q) return
    const onKey = (e) => {
      if (e.target.closest?.('input, textarea, select, [contenteditable="true"]') || e.ctrlKey || e.metaKey || e.altKey) return
      if (!root.current?.contains(document.activeElement) && document.activeElement !== document.body) return
      const k = e.key.toUpperCase()
      const n = /^[1-9]$/.test(k) ? Number(k) - 1 : LETTERS.indexOf(k)
      if (!result && n >= 0 && n < q.options.length && k.length === 1) {
        e.preventDefault()
        choose(q.options[n].id)
      } else if (e.key === 'ArrowRight' || (e.key === 'Enter' && !result && answers[q.id] && !last)) {
        e.preventDefault()
        go(index + 1)
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        go(index - 1)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  })

  const r = q && byQuestion.get(q.id)

  return (
    <section id="quiz" ref={root} className="panel scroll-mt-24 overflow-hidden" aria-labelledby="quiz-title">
      <div className="team-rule" aria-hidden />
      <div className="p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 id="quiz-title" className="flex items-center gap-2.5 text-2xl"><ListChecks className="size-6 text-accent-hi" aria-hidden />Check your understanding</h2>
            <p className="mt-1.5 text-[15px] text-mute">
              {summary.questionCount} {summary.questionCount === 1 ? 'question' : 'questions'}. You need {summary.passingScore}% to pass.
              {summary.bestScore != null && ` Your best score so far is ${summary.bestScore}%.`}
            </p>
          </div>
          {summary.bestScore != null && summary.bestScore >= summary.passingScore && <Badge tone="pass"><CircleCheck className="size-3.5" />Passed</Badge>}
        </div>

        {!quiz && (
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <Button size="lg" loading={busy} onClick={start}>{summary.attempts ? 'Take the quiz again' : 'Start the quiz'}</Button>
            <p className="text-sm text-faint">One question at a time. Use the number keys to answer.</p>
          </div>
        )}

        <AnimatePresence initial={false}>
          {result && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              transition={{ duration: 0.45, ease: EASE }}
              className="overflow-hidden"
            >
              <div className={cx('mt-6 flex flex-wrap items-center gap-6 rounded-[var(--radius-panel)] border p-5 sm:p-6', result.passed ? 'border-pass/35 bg-pass/[0.07]' : 'border-fail/35 bg-fail/[0.07]')} role="status">
                <ScoreDial score={result.score} passed={result.passed} passingScore={result.passingScore} />
                <div className="min-w-[14rem] flex-1">
                  <p className="font-display text-2xl font-semibold">{result.passed ? 'Passed. Nicely defended.' : `Not yet. You need ${result.passingScore}%.`}</p>
                  <p className="mt-1 text-[15px] text-mute">
                    {result.correctCount} of {result.total} correct.
                    {result.xpGained > 0 ? ` You earned ${result.xpGained} XP.` : result.passed ? ' XP is awarded on your first pass only.' : ' See which ones were wrong, review the lesson, then try again. The correct answers unlock when you pass.'}
                  </p>
                  <Button variant="secondary" className="mt-4" icon={RotateCcw} onClick={start} loading={busy}>Try again</Button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {quiz && q && (
          <div className="mt-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Track questions={quiz.questions} index={index} answers={answers} byQuestion={byQuestion} onJump={go} />
              <p className="text-sm text-mute tabular-nums">
                Question <span className="text-paper">{index + 1}</span> of {total}
                {!result && <span className="text-faint">, {answered} answered</span>}
              </p>
            </div>

            <div className="relative mt-5 overflow-hidden">
              <AnimatePresence mode="wait" initial={false} custom={dir}>
                <motion.fieldset
                  key={q.id + (result ? '-r' : '')}
                  custom={dir}
                  initial={{ opacity: 0, x: dir * 40 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: dir * -40 }}
                  transition={{ duration: 0.28, ease: EASE }}
                  disabled={Boolean(result)}
                >
                  <legend className="font-display text-xl leading-snug font-semibold text-paper sm:text-[1.4rem]">{q.prompt}</legend>
                  <div className="mt-5 space-y-2.5" role="radiogroup" aria-label={q.prompt}>
                    {q.options.map((o, i) => {
                      const chosen = answers[q.id] === o.id
                      const isCorrect = r && (r.correctOptionId === o.id || (chosen && r.correct))
                      const isWrongChoice = r && chosen && !r.correct
                      return (
                        <motion.button
                          key={o.id}
                          type="button"
                          role="radio"
                          aria-checked={chosen}
                          onClick={() => choose(o.id)}
                          initial={{ opacity: 0, y: 8 }}
                          animate={isWrongChoice ? { opacity: 1, y: 0, x: [0, -6, 6, -4, 4, 0] } : { opacity: 1, y: 0 }}
                          transition={{ delay: 0.05 + i * 0.04, duration: isWrongChoice ? 0.45 : 0.25 }}
                          className={cx(
                            'group flex w-full items-start gap-3.5 rounded-[var(--radius-control)] border px-4 py-3.5 text-left text-[15px] transition-[border-color,background-color,box-shadow] duration-200',
                            !result && 'hover:border-ice/60 hover:bg-raised/40',
                            isCorrect
                              ? 'border-pass bg-pass/12 shadow-[0_0_0_3px_color-mix(in_oklab,var(--color-defend)_18%,transparent)]'
                              : isWrongChoice
                                ? 'border-fail bg-fail/12'
                                : chosen
                                  ? 'border-ice bg-ice/10 shadow-[0_0_0_3px_color-mix(in_oklab,var(--color-ice)_16%,transparent)]'
                                  : 'border-line',
                            result && !isCorrect && !isWrongChoice && 'opacity-55',
                          )}
                        >
                          <span
                            className={cx(
                              'flex size-7 shrink-0 items-center justify-center rounded-lg border font-mono text-xs font-medium transition-colors',
                              isCorrect ? 'border-pass bg-pass text-ink' : isWrongChoice ? 'border-fail bg-fail text-ink' : chosen ? 'border-ice bg-ice text-ink' : 'border-line text-mute group-hover:border-faint',
                            )}
                            aria-hidden
                          >
                            {LETTERS[i]}
                          </span>
                          <span className="flex-1 pt-0.5">{o.label}</span>
                          {isCorrect && <CircleCheck className="mt-0.5 size-5 shrink-0 text-pass" aria-label="Correct answer" />}
                          {isWrongChoice && <CircleX className="mt-0.5 size-5 shrink-0 text-fail" aria-label="Your answer, incorrect" />}
                        </motion.button>
                      )
                    })}
                  </div>
                  {r && (
                    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }} className={cx('mt-4 rounded-r-lg border-l-2 py-2 pr-3 pl-4 text-[15px]', r.correct ? 'border-pass bg-pass/[0.06]' : 'border-fail bg-fail/[0.06]')}>
                      <p className={cx('font-medium', r.correct ? 'text-pass' : 'text-fail')}>{r.correct ? 'You got this one right.' : answers[q.id] ? 'Not quite.' : 'You skipped this one.'}</p>
                      {r.explanation && <p className="mt-0.5 text-paper/80">{r.explanation}</p>}
                    </motion.div>
                  )}
                </motion.fieldset>
              </AnimatePresence>
            </div>

            <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-line-soft pt-5">
              <Button variant="ghost" icon={ArrowLeft} disabled={index === 0} onClick={() => go(index - 1)}>Back</Button>
              {result ? (
                !last && <Button variant="secondary" onClick={() => go(index + 1)}>Next question <ArrowRight className="size-4" aria-hidden /></Button>
              ) : last ? (
                <div className="flex flex-wrap items-center justify-end gap-3">
                  {preview ? (
                    <p className="text-sm text-mute">Preview: quizzes are graded for learner accounts.</p>
                  ) : (
                    <>
                      {answered < total && <p className="text-sm text-fail">{total - answered} unanswered will count as wrong</p>}
                      <Button size="lg" icon={Send} loading={busy} disabled={answered === 0} onClick={submit}>Submit answers</Button>
                    </>
                  )}
                </div>
              ) : (
                <Button onClick={() => go(index + 1)} variant={answers[q.id] ? 'primary' : 'secondary'}>
                  {answers[q.id] ? 'Next question' : 'Skip for now'} <ArrowRight className="size-4" aria-hidden />
                </Button>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
