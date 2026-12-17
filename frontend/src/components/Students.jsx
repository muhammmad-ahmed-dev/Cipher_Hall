import { Award, Flame, ListChecks, Trophy, UserMinus } from 'lucide-react'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { Link } from 'react-router-dom'
import { api, errorMessage } from '../lib/api'
import { formatDate, formatNumber, timeAgo } from '../lib/format'
import { useApi } from '../lib/hooks'
import { iconFor } from './brand'
import { Avatar, Badge, Button, ErrorState, Modal, ProgressBar, Spinner } from './ui'

/*
 * Student management shared by the instructor studio and the admin console. Removing a learner
 * deletes the enrollment and their progress in that course; issued certificates, quiz history and
 * XP stay as records, and the learner is notified.
 */

/** Asks before removing a learner, then calls the API. */
function UnenrollButton({ courseId, courseTitle, student, onDone }) {
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const remove = async () => {
    setBusy(true)
    try {
      await api.delete(`/courses/${courseId}/students/${student.id}`)
      toast.success(`${student.fullName} was removed from “${courseTitle}”`)
      onDone()
    } catch (err) {
      toast.error(errorMessage(err))
      setBusy(false)
    }
  }
  if (!asking) {
    return <Button size="sm" variant="danger" icon={UserMinus} onClick={() => setAsking(true)}>Unenroll</Button>
  }
  return (
    <span className="flex flex-wrap items-center justify-end gap-2">
      <span className="text-sm text-mute">Their progress here is deleted.</span>
      <Button size="sm" variant="ghost" onClick={() => setAsking(false)} disabled={busy}>Keep</Button>
      <Button size="sm" variant="danger" loading={busy} onClick={remove}>Remove</Button>
    </span>
  )
}

/** Learners enrolled in one course, for its instructor or an admin. */
export function CourseStudents({ course, onClose, onChanged }) {
  const list = useApi(course ? `/courses/${course.id}/students` : null)
  const d = list.data
  const done = () => {
    list.reload()
    onChanged?.()
  }
  return (
    <Modal open={Boolean(course)} onClose={onClose} title={course ? `Students in ${course.title}` : ''} wide>
      {course && (
        <>
          <h2 className="pr-8 text-2xl">Students</h2>
          <p className="mt-1 text-mute">{course.title}</p>
          {list.error && <div className="mt-6"><ErrorState error={list.error} onRetry={list.reload} /></div>}
          {!d && !list.error && <Spinner label="Loading students" />}
          {d && !d.students.length && <p className="mt-8 rounded-[var(--radius-control)] border border-dashed border-line px-4 py-10 text-center text-mute">No one is enrolled in this course yet.</p>}
          {d && d.students.length > 0 && (
            <>
              <p className="mt-4 text-sm text-mute">
                {formatNumber(d.students.length)} enrolled, {formatNumber(d.students.filter((s) => s.completedAt).length)} completed
              </p>
              <ul className="mt-3 divide-y divide-line-soft">
                {d.students.map((s) => (
                  <li key={s.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center">
                    <span className="flex min-w-0 flex-1 items-center gap-3">
                      <Avatar user={s} size="size-9" />
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{s.fullName}{!s.isActive && <span className="ml-2 text-sm text-faint">(suspended)</span>}</span>
                        <span className="block truncate text-sm text-mute">{s.email}</span>
                      </span>
                    </span>
                    <span className="w-full sm:w-44">
                      <span className="flex justify-between text-sm">
                        <span>{s.completedLessons} of {s.totalLessons} lessons</span>
                        <span className="text-mute">{s.progress}%</span>
                      </span>
                      <ProgressBar value={s.progress} className="mt-1.5" tone={s.completedAt ? 'pass' : 'signal'} label={`${s.fullName} progress`} />
                      <span className="mt-1.5 block text-xs text-faint">
                        {s.avgQuizScore != null ? `Quiz average ${s.avgQuizScore}%, ` : ''}
                        {s.lastActivity ? `active ${timeAgo(s.lastActivity)}` : `enrolled ${timeAgo(s.enrolledAt)}`}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center justify-end gap-2 sm:w-56">
                      {s.certificateCode && <Badge tone="pass"><Award className="size-3.5" aria-hidden />Certified</Badge>}
                      <UnenrollButton courseId={course.id} courseTitle={course.title} student={s} onDone={done} />
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </Modal>
  )
}

/** One learner's whole record for an admin: courses, progress, certificates, achievements, quizzes. */
export function LearnerDetails({ userId, onClose }) {
  const r = useApi(userId ? `/users/${userId}/learning` : null)
  const d = r.data
  return (
    <Modal open={Boolean(userId)} onClose={onClose} title="Learner details" wide>
      {r.error && <ErrorState error={r.error} onRetry={r.reload} />}
      {!d && !r.error && <Spinner label="Loading the learner" />}
      {d && (
        <>
          <div className="flex items-center gap-4 pr-8">
            <Avatar user={d.user} size="size-14" />
            <div className="min-w-0">
              <h2 className="truncate text-2xl">{d.user.fullName}</h2>
              <p className="truncate text-mute">{d.user.email}, joined {formatDate(d.user.createdAt)}</p>
            </div>
          </div>

          <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { icon: Trophy, label: 'Level', value: `${d.user.level}, ${formatNumber(d.user.xp)} XP` },
              { icon: Flame, label: 'Streak', value: `${d.user.currentStreak} days (best ${d.user.longestStreak})` },
              { icon: ListChecks, label: 'Quizzes', value: d.quiz.attempts ? `${d.quiz.passed} passed of ${d.quiz.attempts}, ${d.quiz.avgScore}% avg` : 'None yet' },
              { icon: Award, label: 'Certificates', value: formatNumber(d.certificates.length) },
            ].map(({ icon: Icon, label, value }) => (
              <div key={label} className="rounded-[var(--radius-control)] bg-raised px-3 py-3">
                <dt className="flex items-center gap-1.5 text-sm text-mute"><Icon className="size-3.5" aria-hidden />{label}</dt>
                <dd className="mt-1 text-[15px] font-medium">{value}</dd>
              </div>
            ))}
          </dl>

          <h3 className="mt-8 text-lg">Courses</h3>
          {!d.enrollments.length && <p className="mt-2 text-mute">Not enrolled in any course.</p>}
          <ul className="mt-2 divide-y divide-line-soft">
            {d.enrollments.map((e) => (
              <li key={e.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center">
                <span className="min-w-0 flex-1">
                  <Link to={`/courses/${e.slug}`} className="block truncate font-medium hover:text-accent-hi">{e.title}</Link>
                  <span className="block text-sm text-mute">{e.categoryName}, enrolled {formatDate(e.enrolledAt)}{e.completedAt ? `, completed ${formatDate(e.completedAt)}` : ''}</span>
                </span>
                <span className="w-full sm:w-36">
                  <span className="flex justify-between text-sm"><span>{e.completedLessons} of {e.totalLessons}</span><span className="text-mute">{e.progress}%</span></span>
                  <ProgressBar value={e.progress} className="mt-1.5" tone={e.completedAt ? 'pass' : 'signal'} label={`Progress in ${e.title}`} />
                </span>
                <span className="flex shrink-0 justify-end sm:w-56">
                  <UnenrollButton courseId={e.id} courseTitle={e.title} student={d.user} onDone={r.reload} />
                </span>
              </li>
            ))}
          </ul>

          <h3 className="mt-8 text-lg">Certificates</h3>
          {!d.certificates.length && <p className="mt-2 text-mute">No certificates yet.</p>}
          <ul className="mt-2 space-y-2">
            {d.certificates.map((c) => (
              <li key={c.code} className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-control)] bg-raised px-3 py-2.5">
                <span className="min-w-0"><span className="block truncate font-medium">{c.courseTitle}</span><span className="text-sm text-mute">Issued {formatDate(c.issuedAt)}</span></span>
                <Link to={`/verify/${c.code}`} className="font-mono text-sm text-accent-hi hover:underline">{c.code}</Link>
              </li>
            ))}
          </ul>

          <h3 className="mt-8 text-lg">Achievements</h3>
          {!d.achievements.length && <p className="mt-2 text-mute">No achievements unlocked yet.</p>}
          <ul className="mt-3 flex flex-wrap gap-2">
            {d.achievements.map((a) => {
              const Icon = iconFor(a.icon)
              return (
                <li key={a.code} title={`${a.description} Unlocked ${formatDate(a.earnedAt)}.`} className="inline-flex items-center gap-2 rounded-full bg-raised px-3 py-1.5 text-sm">
                  <Icon className="size-4 text-accent-hi" aria-hidden />{a.title}
                </li>
              )
            })}
          </ul>
        </>
      )}
    </Modal>
  )
}
