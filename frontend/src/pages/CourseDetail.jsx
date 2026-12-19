import { Award, BookOpen, Check, CircleCheck, Clock, PenSquare, Sparkles, Star, Users } from 'lucide-react'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { CourseCard, CourseThumb } from '../components/CourseCard'
import { MissionMap } from '../components/MissionMap'
import { Avatar, Badge, Button, ErrorState, LevelBars, ProgressBar, Spinner, Stars, cx } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { api, errorMessage } from '../lib/api'
import { formatHours, formatNumber, statusLabel, timeAgo } from '../lib/format'
import { isLearner } from '../lib/roles'
import { useApi, useDocumentTitle } from '../lib/hooks'
import { sideOf, useSide } from '../lib/side'
import { NotFound } from './Status'

function ReviewForm({ courseId, existing, onSaved }) {
  const [rating, setRating] = useState(existing?.rating ?? 0)
  const [hover, setHover] = useState(0)
  const [comment, setComment] = useState(existing?.comment ?? '')
  const [saving, setSaving] = useState(false)
  const save = async (e) => {
    e.preventDefault()
    if (!rating) return toast.error('Choose a rating from 1 to 5 stars')
    setSaving(true)
    try {
      await api.put(`/courses/${courseId}/reviews`, { rating, comment: comment.trim() || undefined })
      toast.success(existing ? 'Review updated' : 'Review posted. Thank you!')
      onSaved()
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }
  return (
    <form onSubmit={save} className="panel p-5">
      <h3 className="text-lg">{existing ? 'Update your review' : 'Review this course'}</h3>
      <div className="mt-3 flex gap-1" role="radiogroup" aria-label="Rating" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => setRating(n)} onMouseEnter={() => setHover(n)} className="rounded p-0.5">
            <Star className={cx('size-7 transition-transform', n <= (hover || rating) ? 'scale-110 fill-accent text-accent-hi' : 'text-line')} />
          </button>
        ))}
      </div>
      <label htmlFor="review-comment" className="sr-only">Comment</label>
      <textarea id="review-comment" value={comment} onChange={(e) => setComment(e.target.value)} rows={3} maxLength={1000} placeholder="What did you learn? What could be clearer? (optional)" className="field mt-3" />
      <Button type="submit" className="mt-3" loading={saving}>{existing ? 'Update review' : 'Post review'}</Button>
    </form>
  )
}

export default function CourseDetail() {
  const { slug } = useParams()
  const { user, refresh } = useAuth()
  const navigate = useNavigate()
  const course = useApi(`/courses/${slug}`)
  const c = course.data
  const reviews = useApi(c ? `/courses/${c.id}/reviews` : null)
  const similar = useApi(c ? `/ai/similar/${c.id}` : null, { params: { limit: 3 } })
  const [showAll, setShowAll] = useState(false)
  const [enrolling, setEnrolling] = useState(false)
  useDocumentTitle(c?.title)
  useSide(sideOf(c?.category.slug))

  if (course.error?.response?.status === 404) return <NotFound />
  if (course.error) return <ErrorState error={course.error} onRetry={course.reload} />
  if (!c) return <Spinner label="Loading course" />

  const viewer = c.viewer
  const done = new Set(viewer?.completedLessonIds ?? [])
  const nextLesson = c.lessons.find((l) => !done.has(l.id)) ?? c.lessons[0]
  const canOpenLessons = viewer?.isEnrolled || viewer?.canEdit || (user && !isLearner(user))
  const lessons = showAll ? c.lessons : c.lessons.slice(0, 8)

  const enroll = async () => {
    if (!user) return navigate(`/login?next=${encodeURIComponent(`/courses/${slug}`)}`)
    setEnrolling(true)
    try {
      const { data } = await api.post('/enrollments', { courseId: c.id })
      toast.success('You are enrolled. Your first lesson is ready.')
      refresh()
      navigate(`/learn/${data.firstLessonId}`)
    } catch (err) {
      toast.error(errorMessage(err))
      setEnrolling(false)
    }
  }

  return (
    <div>
      {c.status !== 'PUBLISHED' && (
        <div className="relative z-10 mb-6 rounded-[var(--radius-control)] border border-ice/40 bg-ice/10 px-4 py-3 text-[15px]">
          <strong className="text-ice">{statusLabel[c.status]}.</strong> Only the instructor and administrators can see this course until it is published.
          {c.reviewNote && <span className="mt-1 block text-mute">Reviewer note: {c.reviewNote}</span>}
        </div>
      )}

      <section className="course-hero">
        <div className="course-hero-art" aria-hidden><CourseThumb course={c} className="h-full" /></div>
        <div className="relative grid grid-cols-[minmax(0,1fr)] items-end gap-10 lg:grid-cols-[minmax(0,1fr)_21rem]">
          <div>
            <Link to={`/courses?category=${c.category.slug}`} className="tag-pill transition-colors hover:text-paper"><span className="signal-dot" />{c.category.name}</Link>
            <h1 className="silver mt-6 max-w-3xl text-[2rem] sm:text-[3.1rem]">{c.title}</h1>
            <p className="mt-5 max-w-2xl text-base text-paper/85">{c.description}</p>
            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 text-[15px] text-mute">
              <LevelBars level={c.level} />
              <span className="inline-flex items-center gap-1.5"><BookOpen className="size-4" aria-hidden />{c.lessonCount} lessons</span>
              <span className="inline-flex items-center gap-1.5"><Clock className="size-4" aria-hidden />{formatHours(c.totalMinutes)}</span>
              <span className="inline-flex items-center gap-1.5"><Users className="size-4" aria-hidden />{formatNumber(c.enrollmentCount)} enrolled</span>
              {c.avgRating && (
                <span className="inline-flex items-center gap-2"><Stars value={c.avgRating} />{c.avgRating.toFixed(1)} from {c.reviewCount} {c.reviewCount === 1 ? 'review' : 'reviews'}</span>
              )}
            </div>
            <div className="mt-6 flex items-center gap-3">
              <Avatar user={c.instructor} />
              <span className="text-[15px]">Taught by <span className="font-medium">{c.instructor.fullName}</span></span>
            </div>
            {c.tags?.length > 0 && (
              <div className="mt-5 flex flex-wrap gap-2">
                {c.tags.map((t) => (
                  <Link key={t} to={`/courses?search=${encodeURIComponent(t)}`} className="rounded-full bg-deep/50 px-3 py-1 text-sm text-mute ring-1 ring-line ring-inset transition-[color,box-shadow] hover:text-paper hover:ring-accent/60">{t}</Link>
                ))}
              </div>
            )}
          </div>

          <aside className="panel overflow-hidden p-6 shadow-[0_30px_80px_-40px_var(--accent)]">
            <div className="team-rule absolute inset-x-0 top-0" aria-hidden />
            {viewer?.isEnrolled ? (
              <>
                <div className="flex items-baseline justify-between">
                  <p className="font-display text-4xl font-medium">{viewer.progress}%</p>
                  <p className="text-sm text-mute">{done.size} of {c.lessons.length} lessons</p>
                </div>
                <ProgressBar value={viewer.progress} className="mt-3" tone={viewer.progress === 100 ? 'pass' : 'signal'} label="Course progress" />
                {viewer.certificateCode ? (
                  <Button to={`/verify/${viewer.certificateCode}`} variant="success" size="lg" icon={Award} className="mt-5 w-full">View your certificate</Button>
                ) : (
                  <Button to={`/learn/${nextLesson.id}`} size="lg" className="mt-5 w-full">{done.size ? 'Continue learning' : 'Start the first lesson'}</Button>
                )}
              </>
            ) : (
              <>
                <p className="text-[15px] text-mute">Free course with {c.lessons.filter((l) => l.hasQuiz).length} graded quizzes and a verifiable certificate.</p>
                {user && !isLearner(user) ? (
                  <>
                    {viewer?.canEdit && <Button to={`/studio/courses/${c.slug}`} size="lg" icon={PenSquare} className="mt-4 w-full">Edit in studio</Button>}
                    {c.lessons.length > 0 && <Button to={`/learn/${c.lessons[0].id}`} variant="secondary" className={cx('w-full', viewer?.canEdit ? 'mt-3' : 'mt-4')}>Preview the lessons</Button>}
                    <p className="mt-3 text-sm text-mute">
                      {viewer?.canEdit
                        ? 'You can edit this course. Lessons open in preview: enrolling, progress and certificates are for learner accounts.'
                        : `Only ${c.instructor.fullName} and administrators can edit this course. You can preview its lessons.`}
                    </p>
                  </>
                ) : c.status === 'PUBLISHED' && (
                  <Button size="lg" className="mt-4 w-full" loading={enrolling} onClick={enroll}>{user ? 'Enroll for free' : 'Sign in to enroll'}</Button>
                )}
              </>
            )}
            {viewer?.canEdit && isLearner(user) && (
              <Button to={`/studio/courses/${c.slug}`} variant="secondary" icon={PenSquare} className="mt-3 w-full">Edit in studio</Button>
            )}
          </aside>
        </div>
      </section>

      <div className="mt-14 grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-14">
          {c.objectives?.length > 0 && (
            <section aria-labelledby="objectives">
              <h2 id="objectives" className="sec-title text-2xl sm:text-3xl">What you will be able to do</h2>
              <ul className="mt-6 grid gap-x-8 sm:grid-cols-2">
                {c.objectives.slice(0, 8).map((o, i) => (
                  <li key={i} className="flex gap-3 border-t border-line-soft py-3.5 text-[15px] text-paper/90">
                    <Check className="mt-1 size-4 shrink-0 text-accent-hi" aria-hidden />
                    {o}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="syllabus">
            <div className="flex items-end justify-between">
              <h2 id="syllabus" className="sec-title text-2xl sm:text-3xl">Syllabus</h2>
              <p className="text-sm text-mute">{c.lessons.length} lessons, {formatHours(c.totalMinutes)}</p>
            </div>
            <div className="panel mt-5 p-4 sm:p-5">
              <MissionMap
                lessons={lessons.map((l) => ({ ...l, completed: done.has(l.id) }))}
                currentId={viewer?.isEnrolled ? nextLesson.id : null}
                linkable={Boolean(canOpenLessons)}
              />
            </div>
            {c.lessons.length > 8 && (
              <Button variant="ghost" className="mt-3" onClick={() => setShowAll((s) => !s)}>
                {showAll ? 'Show fewer lessons' : `Show all ${c.lessons.length} lessons`}
              </Button>
            )}
          </section>

          <section aria-labelledby="reviews">
            <h2 id="reviews" className="sec-title text-2xl sm:text-3xl">Reviews</h2>
            <div className="mt-5 space-y-4">
              {viewer?.isEnrolled && <ReviewForm key={viewer.myReview?.rating ?? 'new'} courseId={c.id} existing={viewer.myReview} onSaved={() => { course.reload(); reviews.reload(); refresh() }} />}
              {reviews.data?.length === 0 && <p className="text-mute">No reviews yet. Learners who enroll can leave the first one.</p>}
              {reviews.data?.map((r) => (
                <article key={r.id} className="border-b border-line-soft pb-4">
                  <div className="flex items-center gap-3">
                    <Avatar user={r.author} size="size-8" />
                    <div>
                      <p className="text-[15px] font-medium">{r.author.fullName}</p>
                      <p className="flex items-center gap-2 text-sm text-faint"><Stars value={r.rating} size="size-3.5" />{timeAgo(r.createdAt)}</p>
                    </div>
                  </div>
                  {r.comment && <p className="mt-2 text-[15px] text-paper/85">{r.comment}</p>}
                </article>
              ))}
            </div>
          </section>
        </div>

        <aside className="space-y-4" aria-labelledby="similar">
          <h2 id="similar" className="flex items-center gap-2 text-xl"><Sparkles className="size-5 text-accent-hi" aria-hidden />Similar courses</h2>
          <p className="text-sm text-mute">Picked by comparing course content with TF-IDF similarity.</p>
          {similar.data?.map(({ course: s, similarity }) => (
            <CourseCard key={s.id} course={s}>
              <Badge tone="ice"><CircleCheck className="size-3" aria-hidden />{Math.round(similarity * 100)}% content match</Badge>
            </CourseCard>
          ))}
        </aside>
      </div>
    </div>
  )
}
