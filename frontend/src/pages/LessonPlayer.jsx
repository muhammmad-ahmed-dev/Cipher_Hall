import DOMPurify from 'dompurify'
import { AnimatePresence, motion, useScroll, useSpring } from 'framer-motion'
import { Award, Bot, Check, ChevronLeft, ChevronRight, CircleCheck, Clock, Copy, ListTree, PenSquare, Target, Terminal, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { MissionMap } from '../components/MissionMap'
import { QuizPanel } from '../components/QuizPanel'
import { TutorDrawer } from '../components/TutorDrawer'
import { Button, EASE, ErrorState, Modal, ProgressBar, Spinner, cx } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { api, errorMessage } from '../lib/api'
import { useApi, useDocumentTitle } from '../lib/hooks'
import { isLearner } from '../lib/roles'
import { announceRewards } from '../lib/rewards'
import { sideOf, useSide } from '../lib/side'
import { NotFound } from './Status'

// Second layer of XSS defence (the API sanitizes on write): links open in a new tab safely.
DOMPurify.addHook('afterSanitizeAttributes', (node) => {
  if (node.tagName === 'A') {
    node.setAttribute('target', '_blank')
    node.setAttribute('rel', 'noopener noreferrer')
  }
})
const safeHtml = (html) => ({ __html: DOMPurify.sanitize(html ?? '', { USE_PROFILES: { html: true } }) })

function LessonImage({ src, alt }) {
  const [failed, setFailed] = useState(false)
  if (!src || failed) return null
  return (
    <figure className="my-6 overflow-hidden rounded-[var(--radius-panel)] border border-line-soft">
      <img src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} className="max-h-[420px] w-full object-cover" />
    </figure>
  )
}

function CodeBlock({ title, code, language }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    await navigator.clipboard.writeText(code)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }
  return (
    <div className="lit overflow-hidden rounded-[var(--radius-panel)] border border-line-soft bg-deep shadow-xl shadow-black/20">
      <div className="flex items-center justify-between gap-3 border-b border-line-soft bg-panel/50 px-4 py-2">
        <span className="flex min-w-0 items-center gap-3 text-sm text-mute">
          <Terminal className="size-4 shrink-0 text-accent-hi" aria-hidden />
          <span className="truncate">{title}</span>
          {language && <span className="rounded-md border border-line-soft px-1.5 font-mono text-[11px] text-faint">{language}</span>}
        </span>
        <button onClick={copy} className="flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-sm text-mute transition-colors hover:bg-raised hover:text-paper">
          <AnimatePresence mode="wait" initial={false}>
            <motion.span key={copied ? 'y' : 'n'} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.6, opacity: 0 }} transition={{ duration: 0.15 }}>
              {copied ? <Check className="size-4 text-pass" /> : <Copy className="size-4" />}
            </motion.span>
          </AnimatePresence>
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-[13.5px] leading-relaxed text-paper"><code>{code}</code></pre>
    </div>
  )
}

function Outline({ lesson, onNavigate }) {
  const done = lesson.outline.filter((l) => l.completed).length
  const pct = Math.round((done / lesson.outline.length) * 100)
  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-line-soft p-5">
        <Link to={`/courses/${lesson.courseSlug}`} className="flex items-center gap-1 text-sm text-mute transition-colors hover:text-paper">
          <ChevronLeft className="size-4" aria-hidden />Course overview
        </Link>
        <p className="mt-2 font-display text-lg leading-snug font-semibold">{lesson.courseTitle}</p>
        <div className="mt-3 flex items-center justify-between text-sm text-mute">
          <span>{done} of {lesson.outline.length} lessons</span>
          <span className="font-medium text-paper tabular-nums">{pct}%</span>
        </div>
        <ProgressBar value={pct} className="mt-2" tone={pct === 100 ? 'pass' : 'signal'} label="Course progress" />
      </div>
      <div className="flex-1 overflow-y-auto px-2 pt-3">
        <MissionMap lessons={lesson.outline} currentId={lesson.id} onNavigate={onNavigate} compact />
      </div>
    </div>
  )
}

/** The two halves of the shield slide in from their sides and lock together. */
function CourseCompleteModal({ result, courseTitle, onClose }) {
  return (
    <Modal open onClose={onClose} title="">
      <div className="flex flex-col items-center py-2 text-center">
        <div className="relative h-28 w-24" aria-hidden>
          <motion.svg viewBox="0 0 32 32" className="absolute inset-0 size-full" initial={{ x: -70, opacity: 0, rotate: -12 }} animate={{ x: 0, opacity: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 170, damping: 16, delay: 0.1 }}>
            <path d="M16 2.5 4.5 6.8v8.4c0 7.1 4.9 12.4 11.5 14.3V2.5Z" fill="var(--color-attack)" />
          </motion.svg>
          <motion.svg viewBox="0 0 32 32" className="absolute inset-0 size-full" initial={{ x: 70, opacity: 0, rotate: 12 }} animate={{ x: 0, opacity: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 170, damping: 16, delay: 0.1 }}>
            <path d="M16 2.5 27.5 6.8v8.4c0 7.1-4.9 12.4-11.5 14.3V2.5Z" fill="var(--color-defend)" />
          </motion.svg>
          <motion.svg viewBox="0 0 32 32" className="absolute inset-0 size-full" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 14, delay: 0.55 }}>
            <path d="m11.5 15.5 3.2 3.2 6.3-6.7" fill="none" stroke="var(--color-deep)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          </motion.svg>
        </div>
        <motion.h2 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5, duration: 0.45, ease: EASE }} className="mt-5 text-3xl">Course complete</motion.h2>
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.7 }}>
          <p className="mt-2 text-mute">You finished {courseTitle}. Your certificate is ready, and anyone can verify it with this code:</p>
          <p className="mx-auto mt-4 w-fit rounded-[var(--radius-control)] border border-accent/50 bg-accent/10 px-4 py-2 font-mono text-xl tracking-wider text-accent-hi">{result.certificateCode}</p>
          {result.xpGained > 0 && <p className="mt-3 text-sm text-mute">+{result.xpGained} XP</p>}
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button to={`/verify/${result.certificateCode}`} icon={Award}>View certificate</Button>
            <Button variant="secondary" to="/dashboard">Back to dashboard</Button>
          </div>
        </motion.div>
      </div>
    </Modal>
  )
}

/** Thin bar under the top bar showing how far down the lesson the reader is. */
function ReadingProgress() {
  const { scrollYProgress } = useScroll()
  const scaleX = useSpring(scrollYProgress, { stiffness: 200, damping: 40, restDelta: 0.001 })
  return <motion.div className="fixed top-16 right-0 left-0 z-30 h-[2px] origin-left bg-[linear-gradient(90deg,var(--accent-deep),var(--accent))] shadow-[0_0_14px_var(--accent)]" style={{ scaleX }} aria-hidden />
}

export default function LessonPlayer() {
  const { lessonId } = useParams()
  const navigate = useNavigate()
  const { user, refresh } = useAuth()
  const preview = !isLearner(user)
  // Keep the current lesson on screen while the next one loads, so moving between lessons never blanks the page.
  const lessonReq = useApi(`/lessons/${lessonId}`, { keepPrevious: true })
  const lesson = lessonReq.data
  const switching = Boolean(lesson) && lesson.id !== lessonId
  const [tutorOpen, setTutorOpen] = useState(false)
  const [outlineOpen, setOutlineOpen] = useState(false)
  const [prevLessonId, setPrevLessonId] = useState(lessonId)
  const [completing, setCompleting] = useState(false)
  const [celebrate, setCelebrate] = useState(null)
  useDocumentTitle(lesson?.title)
  // The lesson itself does not say which track it belongs to; its course does.
  const course = useApi(lesson ? `/courses/${lesson.courseSlug}` : null)
  useSide(sideOf(course.data?.category.slug))

  if (lessonId !== prevLessonId) {
    setPrevLessonId(lessonId)
    setOutlineOpen(false)
  }
  useEffect(() => {
    if (lesson?.id) window.scrollTo({ top: 0 })
  }, [lesson?.id])

  if (lessonReq.error?.response?.status === 404) return <NotFound />
  if (lessonReq.error?.response?.status === 403) return <ErrorState error={lessonReq.error} title="Enroll to open this lesson" />
  if (lessonReq.error) return <ErrorState error={lessonReq.error} onRetry={lessonReq.reload} />
  if (!lesson) return <Spinner label="Loading lesson" />

  const complete = async () => {
    setCompleting(true)
    try {
      const { data } = await api.post(`/lessons/${lesson.id}/complete`)
      announceRewards(data, 'Lesson complete')
      if (data.courseCompleted) setCelebrate(data)
      else if (!data.xpGained) toast.success('Lesson marked as complete')
      lessonReq.reload()
      refresh()
      if (!data.courseCompleted && lesson.nextLessonId) navigate(`/learn/${lesson.nextLessonId}`)
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setCompleting(false)
    }
  }

  return (
    <div className="flex">
      <ReadingProgress />
      {switching && (
        <div className="fixed top-16 right-0 left-0 z-40 h-[2px] overflow-hidden" role="status" aria-label="Loading lesson">
          <div className="h-full w-1/3 animate-scan bg-accent-hi" />
        </div>
      )}
      <aside className="sticky top-16 hidden h-[calc(100dvh-4rem)] w-80 shrink-0 border-r border-line-soft bg-ink/40 lg:block">
        <Outline lesson={lesson} />
      </aside>
      <AnimatePresence>
        {outlineOpen && (
          <motion.div className="fixed inset-0 z-40 bg-deep/80 backdrop-blur-sm lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={() => setOutlineOpen(false)}>
            <motion.div
              className="h-full w-80 max-w-[85vw] bg-ink"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.3, ease: EASE }}
              onMouseDown={(e) => e.stopPropagation()}
            >
              <div className="flex justify-end p-2">
                <button onClick={() => setOutlineOpen(false)} className="rounded-lg p-2 text-mute" aria-label="Close outline"><X className="size-5" /></button>
              </div>
              <div className="h-[calc(100%-3.5rem)]"><Outline lesson={lesson} onNavigate={() => setOutlineOpen(false)} /></div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className={cx('min-w-0 flex-1 transition-[padding] duration-300 ease-[var(--ease-out-quint)]', tutorOpen && 'xl:pr-[28rem]')}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.article
            key={lesson.id}
            className={cx('mx-auto max-w-3xl px-4 pt-10 pb-32 transition-opacity sm:px-8', switching && 'opacity-60')}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0, transition: { duration: 0.35, ease: EASE } }}
            exit={{ opacity: 0, transition: { duration: 0.12 } }}
          >
            <div className="mb-6 flex items-center justify-between gap-3 lg:hidden">
              <Button variant="secondary" size="sm" icon={ListTree} onClick={() => setOutlineOpen(true)}>Lessons</Button>
              <span className="truncate text-sm text-mute">{lesson.courseTitle}</span>
            </div>

            <p className="text-sm text-mute">
              Lesson <span className="text-paper tabular-nums">{lesson.position}</span> of {lesson.outline.length}
            </p>
            <h1 className="silver mt-3 text-[2.2rem] sm:text-[3.1rem]">{lesson.title.replace(/^Lesson \d+:\s*/, '')}</h1>
            <div className="mt-4 flex flex-wrap items-center gap-4 text-sm text-mute">
              <span className="inline-flex items-center gap-1.5"><Clock className="size-4" aria-hidden />{lesson.durationMinutes} min</span>
              {lesson.completed && <span className="inline-flex items-center gap-1.5 text-pass"><CircleCheck className="size-4" aria-hidden />Completed</span>}
              {lesson.canEdit && <Link to={`/studio/courses/${lesson.courseSlug}`} className="inline-flex items-center gap-1.5 text-accent-hi hover:text-paper"><PenSquare className="size-4" aria-hidden />Edit lesson</Link>}
            </div>

            {lesson.objectives.length > 0 && (
              <div className="panel mt-8 overflow-hidden">
                <div className="team-rule" aria-hidden />
                <div className="p-5">
                  <h2 className="flex items-center gap-2 text-base"><Target className="size-4 text-accent-hi" aria-hidden />By the end of this lesson you can</h2>
                  <ul className="mt-3 space-y-2 text-[15px] text-paper/90">
                    {lesson.objectives.map((o, i) => (
                      <li key={i} className="flex gap-2.5"><Check className="mt-1 size-4 shrink-0 text-accent-hi" aria-hidden />{o}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {lesson.overview && <div className="lesson-prose mt-8 text-lg" dangerouslySetInnerHTML={safeHtml(lesson.overview)} />}

            <div className="mt-12 space-y-14">
              {lesson.sections.map((s) => (
                <section key={s.id} aria-label={s.title}>
                  {s.kind === 'CODE' ? (
                    <CodeBlock title={s.title} code={s.body} language={s.codeLanguage} />
                  ) : (
                    <>
                      <h2 className="text-[1.8rem]">{s.title}</h2>
                      <LessonImage src={s.imageUrl} alt={s.kind === 'IMAGE' ? s.title : ''} />
                      {s.body && <div className="lesson-prose mt-4" dangerouslySetInnerHTML={safeHtml(s.body)} />}
                    </>
                  )}
                </section>
              ))}
            </div>

            {lesson.quiz && (
              <div className="mt-16">
                <QuizPanel
                  preview={preview}
                  key={lesson.id}
                  lesson={lesson}
                  onRewarded={(r) => {
                    announceRewards(r, r.passed ? 'Quiz passed' : 'Quiz attempt')
                    if (r.xpGained > 0) refresh()
                  }}
                />
              </div>
            )}

            <div className="mt-14 flex flex-wrap items-center justify-between gap-3 border-t border-line-soft pt-6">
              {lesson.prevLessonId ? (
                <Button variant="ghost" to={`/learn/${lesson.prevLessonId}`} icon={ChevronLeft}>Previous lesson</Button>
              ) : <span />}
              {preview ? (
                <div className="flex flex-wrap items-center justify-end gap-3">
                  <p className="text-sm text-mute">Preview: progress and quizzes are tracked for learner accounts.</p>
                  {lesson.nextLessonId
                    ? <Button to={`/learn/${lesson.nextLessonId}`}>Next lesson <ChevronRight className="size-4" aria-hidden /></Button>
                    : <Button variant="secondary" to={`/courses/${lesson.courseSlug}`}>Back to the course</Button>}
                </div>
              ) : lesson.completed ? (
                lesson.nextLessonId ? (
                  <Button to={`/learn/${lesson.nextLessonId}`}>Next lesson <ChevronRight className="size-4" aria-hidden /></Button>
                ) : (
                  <Button variant="secondary" to={`/courses/${lesson.courseSlug}`}>Back to the course</Button>
                )
              ) : (
                <Button size="lg" icon={Check} loading={completing} disabled={switching} onClick={complete}>
                  {lesson.nextLessonId ? 'Complete and continue' : 'Complete the course'}
                </Button>
              )}
            </div>
          </motion.article>
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {!tutorOpen && (
          <motion.button
            initial={{ opacity: 0, y: 16, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.9 }}
            transition={{ duration: 0.25, ease: EASE }}
            onClick={() => setTutorOpen(true)}
            className="fixed right-5 bottom-5 z-20 flex items-center gap-2 rounded-full bg-accent py-3 pr-5 pl-4 font-semibold text-on-accent shadow-[0_12px_40px_-8px_var(--accent)] transition-[background-color,box-shadow] hover:bg-accent-hi hover:shadow-[0_14px_50px_-4px_var(--accent)]"
          >
            <Bot className="size-5" aria-hidden />Ask the tutor
          </motion.button>
        )}
      </AnimatePresence>
      <TutorDrawer lesson={lesson} open={tutorOpen} onClose={() => setTutorOpen(false)} />
      {celebrate && <CourseCompleteModal result={celebrate} courseTitle={lesson.courseTitle} onClose={() => setCelebrate(null)} />}
    </div>
  )
}
