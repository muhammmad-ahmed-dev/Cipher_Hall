import { BookOpen, BrainCircuit, GraduationCap, CheckCircle2, ChevronLeft, ChevronRight, ClipboardCheck, Eye, LayoutDashboard, PenSquare, Search, Trash2, Users, XCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { useSearchParams } from 'react-router-dom'
import { BarList, ChartFrame, GroupedBars, Legend, SERIES, TrendChart } from '../../components/charts'
import { CourseThumb } from '../../components/CourseCard'
import { CourseStudents, LearnerDetails } from '../../components/Students'
import { Avatar, Button, EmptyState, ErrorState, Field, Modal, PageHeader, Skeleton, Spinner, StatusBadge, Tabs, cx } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import { api, errorMessage } from '../../lib/api'
import { formatDate, formatHours, formatNumber, formatShortDate, levelLabel, roleLabel, statusLabel, timeAgo } from '../../lib/format'
import { useApi, useDocumentTitle } from '../../lib/hooks'

/* ----------------------------------------------------------------------------
 * Overview
 * ------------------------------------------------------------------------- */

function Kpis({ items }) {
  return (
    <dl className="stat-grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6">
      {items.map(([k, v, note]) => (
        <div key={k} className="lit px-4 py-5 sm:px-5">
          <dt className="text-sm text-mute">{k}</dt>
          <dd className="mt-2 font-display text-[1.9rem] leading-tight font-medium">{v}</dd>
          {note && <dd className="mt-0.5 text-sm text-faint">{note}</dd>}
        </div>
      ))}
    </dl>
  )
}

function Overview() {
  const a = useApi('/analytics/admin')
  if (a.error) return <ErrorState error={a.error} onRetry={a.reload} />
  if (!a.data) return <div className="space-y-5"><Skeleton className="h-40" /><Skeleton className="h-72" /></div>
  const { totals: t, enrollmentsByDay, topCourses, categories, roles } = a.data
  const trendSeries = [
    { key: 'enrollments', label: 'Enrollments' },
    { key: 'completions', label: 'Completions' },
  ]

  return (
    <div className="space-y-5">
      <Kpis
        items={[
          ['Users', formatNumber(t.users), `${t.activeLast7Days} active in the last 7 days`],
          ['Published courses', formatNumber(t.publishedCourses), t.pendingCourses ? `${t.pendingCourses} waiting for review` : 'Review queue is empty'],
          ['Enrollments', formatNumber(t.enrollments), `${formatNumber(t.completions)} completed`],
          ['Certificates issued', formatNumber(t.certificates)],
          ['Quiz pass rate', `${t.quizPassRate}%`, `Average score ${t.avgQuizScore}%`],
          ['Tutor questions', formatNumber(t.tutorQuestions), 'Answered by the lesson tutor'],
        ]}
      />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <ChartFrame
          title="Enrollments and completions"
          subtitle="Per day across the platform, last 30 days."
          legend={<Legend items={trendSeries.map((s, i) => ({ label: s.label, color: SERIES[i] }))} />}
          table={{ columns: ['Date', 'Enrollments', 'Completions'], rows: enrollmentsByDay.map((d) => [formatShortDate(d.date), d.enrollments, d.completions]) }}
        >
          <TrendChart data={enrollmentsByDay} xKey="date" series={trendSeries} height={240} xFormatter={formatShortDate} labelFormatter={formatShortDate} />
        </ChartFrame>

        <ChartFrame
          title="Enrollments by track"
          subtitle="Where students spend their time."
          table={{ columns: ['Track', 'Courses', 'Enrollments', 'Avg quiz'], rows: categories.map((c) => [c.name, c.courses, c.enrollments, c.avgQuizScore != null ? `${c.avgQuizScore}%` : '-']) }}
        >
          <BarList rows={categories.slice(0, 8).map((c) => ({ label: c.name, value: c.enrollments, title: `${c.courses} courses` }))} format={formatNumber} />
        </ChartFrame>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <section className="panel p-5" aria-labelledby="top-courses">
          <h3 id="top-courses" className="text-lg">Most-enrolled courses</h3>
          <div className="mt-3 overflow-x-auto">
            <table className="data-table w-full min-w-[30rem] text-[15px]">
              <thead>
                <tr className="border-b border-line text-left text-sm text-mute">
                  <th className="py-2 pr-4 font-medium">Course</th>
                  <th className="py-2 pr-4 text-right font-medium">Enrolled</th>
                  <th className="py-2 pr-4 text-right font-medium">Completed</th>
                  <th className="py-2 text-right font-medium">Rating</th>
                </tr>
              </thead>
              <tbody>
                {topCourses.map((c) => (
                  <tr key={c.slug} className="border-b border-line-soft last:border-0">
                    <td className="max-w-[16rem] truncate py-2.5 pr-4" title={c.title}>{c.title}</td>
                    <td className="py-2.5 pr-4 text-right tabular-nums">{c.enrollments}</td>
                    <td className="py-2.5 pr-4 text-right tabular-nums">{c.completionRate}%</td>
                    <td className="py-2.5 text-right tabular-nums">{c.avgRating ? c.avgRating.toFixed(1) : '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <ChartFrame title="Accounts by role" table={{ columns: ['Role', 'Accounts'], rows: roles.map((r) => [roleLabel[r.role], r.count]) }}>
          <BarList rows={roles.map((r) => ({ label: roleLabel[r.role], value: r.count }))} />
        </ChartFrame>
      </div>
    </div>
  )
}

/* ----------------------------------------------------------------------------
 * Review queue
 * ------------------------------------------------------------------------- */

function ReviewQueue({ queue, onDecided }) {
  const [rejecting, setRejecting] = useState(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(null)

  const decide = async (course, decision, reviewNote) => {
    setBusy(`${course.id}:${decision}`)
    try {
      await api.patch(`/courses/${course.id}/review`, { decision, ...(reviewNote ? { note: reviewNote } : {}) })
      toast.success(decision === 'APPROVE' ? `Published “${course.title}”` : 'Sent back to the instructor with your note')
      setRejecting(null)
      setNote('')
      onDecided()
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusy(null)
    }
  }

  if (queue.error) return <ErrorState error={queue.error} onRetry={queue.reload} />
  if (!queue.data) return <Skeleton className="h-40" />
  if (!queue.data.length) {
    return (
      <EmptyState icon={ClipboardCheck} title="Nothing to review">
        Courses that instructors submit appear here. You will also get a notification.
      </EmptyState>
    )
  }

  return (
    <>
      <ul className="space-y-4">
        {queue.data.map((c) => (
          <li key={c.id} className="panel grid gap-5 p-5 md:grid-cols-[12rem_minmax(0,1fr)]">
            <div className="aspect-video overflow-hidden rounded-[var(--radius-control)] md:aspect-auto md:h-full">
              <CourseThumb course={c} className="h-full" />
            </div>
            <div className="min-w-0">
              <p className="text-sm text-mute">{c.category.name}, {levelLabel[c.level]}</p>
              <h3 className="mt-1 text-xl">{c.title}</h3>
              <p className="mt-1 flex items-center gap-2 text-sm text-mute">
                <Avatar user={c.instructor} size="size-5" />
                {c.instructor.fullName}, {c.lessonCount} {c.lessonCount === 1 ? 'lesson' : 'lessons'}, {formatHours(c.totalMinutes)}
              </p>
              <p className="mt-3 line-clamp-3 text-[15px] text-paper/85">{c.description}</p>
              {c.tags.length > 0 && <p className="mt-2 text-sm text-faint">Tags: {c.tags.join(', ')}</p>}
              <div className="mt-4 flex flex-wrap gap-2">
                <Button variant="success" icon={CheckCircle2} loading={busy === `${c.id}:APPROVE`} onClick={() => decide(c, 'APPROVE')}>Approve and publish</Button>
                <Button variant="danger" icon={XCircle} onClick={() => setRejecting(c)}>Request changes</Button>
                <Button variant="ghost" icon={Eye} to={`/courses/${c.slug}`}>Open course</Button>
              </div>
            </div>
          </li>
        ))}
      </ul>

      <Modal open={!!rejecting} onClose={() => setRejecting(null)} title="Request changes">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (note.trim().length < 5) return toast.error('Tell the instructor what to change')
            decide(rejecting, 'REJECT', note.trim())
          }}
        >
          <p className="mb-4 text-mute">“{rejecting?.title}” goes back to {rejecting?.instructor.fullName} as a draft with your note.</p>
          <Field label="What should the instructor change?" htmlFor="review-note" hint="The instructor sees this note on the course.">
            <textarea id="review-note" rows={4} maxLength={500} className="field" value={note} onChange={(e) => setNote(e.target.value)} autoFocus />
          </Field>
          <div className="mt-6 flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setRejecting(null)}>Cancel</Button>
            <Button type="submit" variant="danger" loading={busy === `${rejecting?.id}:REJECT`}>Send back</Button>
          </div>
        </form>
      </Modal>
    </>
  )
}

/* ----------------------------------------------------------------------------
 * Users
 * ------------------------------------------------------------------------- */

function useDebounced(value, ms = 300) {
  const [v, setV] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return v
}

function UsersTab() {
  const { user: me } = useAuth()
  const [search, setSearch] = useState('')
  const [role, setRole] = useState('')
  const [page, setPage] = useState(1)
  const q = useDebounced(search.trim())
  const users = useApi('/users', { params: { search: q || undefined, role: role || undefined, page, limit: 12 }, keepPrevious: true })
  const [busy, setBusy] = useState(null)
  const [details, setDetails] = useState(null)

  const update = async (u, patch, message) => {
    setBusy(u.id)
    try {
      const { data } = await api.patch(`/users/${u.id}`, patch)
      users.setData({ ...users.data, items: users.data.items.map((x) => (x.id === u.id ? data : x)) })
      toast.success(message)
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusy(null)
    }
  }

  const d = users.data
  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="relative min-w-[16rem] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-accent-hi" aria-hidden />
          <label htmlFor="user-search" className="sr-only">Search users</label>
          <input
            id="user-search"
            className="field rounded-full pl-11"
            placeholder="Search by name or email"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
          />
        </div>
        <label htmlFor="user-role" className="sr-only">Role</label>
        <select
          id="user-role"
          className="field w-auto rounded-full pl-5"
          value={role}
          onChange={(e) => {
            setRole(e.target.value)
            setPage(1)
          }}
        >
          <option value="">All roles</option>
          {Object.entries(roleLabel).map(([v, l]) => <option key={v} value={v}>{l}s</option>)}
        </select>
      </div>

      {users.error && <ErrorState error={users.error} onRetry={users.reload} />}
      {!d && !users.error && <Spinner label="Loading users" />}
      {d && (
        <div className={cx('panel overflow-x-auto transition-opacity', users.loading && 'opacity-60')}>
          <table className="data-table w-full min-w-[38rem] text-[15px]">
            <thead>
              <tr className="border-b border-line text-left text-sm text-mute">
                <th className="px-4 py-3 font-medium">User</th>
                <th className="px-4 py-3 font-medium">Role</th>
                <th className="hidden px-4 py-3 font-medium xl:table-cell">Level</th>
                <th className="px-4 py-3 font-medium">Joined</th>
                <th className="px-4 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {d.items.map((u) => {
                const self = u.id === me.id
                return (
                  <tr key={u.id} className={cx('border-b border-line-soft last:border-0', !u.isActive && 'text-mute')}>
                    <td className="max-w-[18rem] px-4 py-3">
                      <span className="flex items-center gap-3" title={u.email}>
                        <Avatar user={u} size="size-8" />
                        <span className="min-w-0">
                          <span className="block truncate font-medium">{u.fullName}{self && <span className="ml-2 text-sm text-accent-hi">(you)</span>}</span>
                          <span className="block truncate text-sm text-mute">{u.email}</span>
                        </span>
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <label htmlFor={`role-${u.id}`} className="sr-only">Role for {u.fullName}</label>
                      <select
                        id={`role-${u.id}`}
                        className="field h-9 w-auto py-0 text-sm"
                        value={u.role}
                        disabled={self || busy === u.id}
                        onChange={(e) => update(u, { role: e.target.value }, `${u.fullName} is now ${roleLabel[e.target.value].toLowerCase()}`)}
                      >
                        {Object.entries(roleLabel).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                      </select>
                    </td>
                    <td className="hidden px-4 py-3 text-sm whitespace-nowrap xl:table-cell">{u.level}, {u.rank}</td>
                    <td className="px-4 py-3 text-sm whitespace-nowrap text-mute" title={formatDate(u.createdAt)}>{timeAgo(u.createdAt)}</td>
                    <td className="px-4 py-3">
                      <span className="flex flex-wrap items-center gap-2">
                      {u.role === 'STUDENT' && (
                        <Button size="sm" variant="ghost" icon={GraduationCap} onClick={() => setDetails(u.id)}>Learning</Button>
                      )}
                      {self ? (
                        <span className="text-sm text-faint">Your account</span>
                      ) : (
                        <Button
                          size="sm"
                          variant={u.isActive ? 'secondary' : 'success'}
                          loading={busy === u.id}
                          onClick={() => update(u, { isActive: !u.isActive }, u.isActive ? `${u.fullName} can no longer sign in` : `${u.fullName} can sign in again`)}
                        >
                          {u.isActive ? 'Suspend' : 'Reactivate'}
                        </Button>
                      )}
                      </span>
                    </td>
                  </tr>
                )
              })}
              {!d.items.length && (
                <tr><td colSpan={5} className="px-4 py-10 text-center text-mute">No users match these filters.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
      <LearnerDetails userId={details} onClose={() => setDetails(null)} />
      {d && d.totalPages > 1 && (
        <nav className="mt-4 flex items-center justify-between text-sm text-mute" aria-label="Pages">
          <span>{formatNumber(d.total)} users, page {d.page} of {d.totalPages}</span>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" icon={ChevronLeft} disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
            <Button variant="secondary" size="sm" disabled={page >= d.totalPages} onClick={() => setPage((p) => p + 1)}>Next<ChevronRight className="size-4" aria-hidden /></Button>
          </div>
        </nav>
      )}
    </div>
  )
}

/* ----------------------------------------------------------------------------
 * All courses: every instructor's work, in any status, to open, edit or remove
 * ------------------------------------------------------------------------- */

function CoursesTab() {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const q = useDebounced(search.trim())
  const courses = useApi('/admin/courses', { params: { search: q || undefined, status: status || undefined, page, limit: 12 }, keepPrevious: true })
  const [removing, setRemoving] = useState(null)
  const [busy, setBusy] = useState(false)
  const [studentsOf, setStudentsOf] = useState(null)

  const remove = async () => {
    setBusy(true)
    try {
      await api.delete(`/courses/${removing.id}`)
      toast.success(`Removed “${removing.title}”`)
      setRemoving(null)
      courses.reload()
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const d = courses.data
  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="relative min-w-[16rem] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-accent-hi" aria-hidden />
          <label htmlFor="course-search" className="sr-only">Search courses</label>
          <input
            id="course-search"
            className="field rounded-full pl-11"
            placeholder="Search by course title or instructor"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
          />
        </div>
        <label htmlFor="course-status" className="sr-only">Status</label>
        <select
          id="course-status"
          className="field w-auto rounded-full pl-5"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value)
            setPage(1)
          }}
        >
          <option value="">Every status</option>
          {Object.entries(statusLabel).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </div>

      {courses.error && <ErrorState error={courses.error} onRetry={courses.reload} />}
      {!d && !courses.error && <Spinner label="Loading courses" />}
      {d && (
        <div className={cx('panel overflow-x-auto transition-opacity', courses.loading && 'opacity-60')}>
          <table className="data-table w-full min-w-[46rem] text-[15px]">
            <thead>
              <tr className="border-b border-line text-left text-sm text-mute">
                <th className="px-4 py-3 font-medium">Course</th>
                <th className="px-4 py-3 font-medium">Instructor</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 text-right font-medium">Lessons</th>
                <th className="px-4 py-3 text-right font-medium">Learners</th>
                <th className="px-4 py-3 font-medium"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {d.items.map((c) => (
                <tr key={c.id} className="border-b border-line-soft last:border-0">
                  <td className="max-w-[22rem] px-4 py-3">
                    <span className="flex items-center gap-3">
                      <CourseThumb course={c} className="h-10 w-14 shrink-0 rounded-lg" />
                      <span className="min-w-0">
                        <span className="block truncate font-medium" title={c.title}>{c.title}</span>
                        <span className="block truncate text-sm text-mute">{c.category.name}, {levelLabel[c.level]}</span>
                      </span>
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="flex items-center gap-2 whitespace-nowrap"><Avatar user={c.instructor} size="size-7" />{c.instructor.fullName}</span>
                  </td>
                  <td className="px-4 py-3"><StatusBadge status={c.status} /></td>
                  <td className="px-4 py-3 text-right tabular-nums">{formatNumber(c.lessonCount)}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{formatNumber(c.enrollmentCount)}</td>
                  <td className="px-4 py-3">
                    <span className="flex justify-end gap-1.5">
                      <Button size="sm" variant="ghost" icon={Users} onClick={() => setStudentsOf(c)} className="px-2.5" title="Enrolled students" aria-label={`Students in ${c.title}`} />
                      <Button size="sm" variant="ghost" icon={Eye} to={`/courses/${c.slug}`} className="px-2.5" title="Open the course page" aria-label={`Open ${c.title}`} />
                      <Button size="sm" variant="secondary" icon={PenSquare} to={`/studio/courses/${c.slug}`} className="px-2.5" title="Edit in the studio" aria-label={`Edit ${c.title}`} />
                      <Button size="sm" variant="danger" icon={Trash2} onClick={() => setRemoving(c)} className="px-2.5" title="Delete the course" aria-label={`Delete ${c.title}`} />
                    </span>
                  </td>
                </tr>
              ))}
              {!d.items.length && (
                <tr><td colSpan={6} className="px-4 py-10 text-center text-mute">No courses match these filters.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
      {d && d.totalPages > 1 && (
        <nav className="mt-4 flex items-center justify-between text-sm text-mute" aria-label="Pages">
          <span>{formatNumber(d.total)} courses, page {d.page} of {d.totalPages}</span>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" icon={ChevronLeft} disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
            <Button variant="secondary" size="sm" disabled={page >= d.totalPages} onClick={() => setPage((p) => p + 1)}>Next<ChevronRight className="size-4" aria-hidden /></Button>
          </div>
        </nav>
      )}

      <CourseStudents course={studentsOf} onClose={() => setStudentsOf(null)} onChanged={courses.reload} />

      <Modal open={Boolean(removing)} onClose={() => !busy && setRemoving(null)} title="Delete this course?">
        {removing && (
          <>
            <p className="text-mute">
              “{removing.title}” by {removing.instructor.fullName} will be removed with its {formatNumber(removing.lessonCount)} lessons and quizzes
              {removing.enrollmentCount > 0 ? `, and ${formatNumber(removing.enrollmentCount)} learners will lose their progress in it` : ''}. This cannot be undone.
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setRemoving(null)} disabled={busy}>Keep it</Button>
              <Button variant="danger" icon={Trash2} loading={busy} onClick={remove}>Delete course</Button>
            </div>
          </>
        )}
      </Modal>
    </div>
  )
}

/* ----------------------------------------------------------------------------
 * AI evaluation
 * ------------------------------------------------------------------------- */

const METRICS = [
  { key: 'hitRate', label: 'Hit rate', help: 'Share of students whose held-out course appears in their top k.' },
  { key: 'precisionAtK', label: 'Precision', help: 'Share of the k suggestions that were the held-out course.' },
  { key: 'mrr', label: 'MRR', help: 'Mean reciprocal rank: 1 when the held-out course is ranked first, 0.5 when second.' },
  { key: 'catalogCoverage', label: 'Coverage', help: 'Share of the catalog that appears in anyone’s suggestions.' },
]

function Evaluation() {
  const [k, setK] = useState(5)
  const ev = useApi('/ai/evaluation', { params: { k } })
  const pct = (v) => `${Math.round(v * 1000) / 10}%`
  const series = [
    { key: 'model', label: 'CipherHall recommender' },
    { key: 'baseline', label: 'Most popular courses' },
  ]

  return (
    <div className="space-y-5">
      <div className="panel flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="max-w-2xl">
          <h3 className="text-lg">How good are the course recommendations?</h3>
          <p className="mt-1 text-sm text-mute">
            For every student with at least three enrollments, the most recent one is hidden and the recommender ranks the catalog from the rest. A hit means the hidden course was in the top k. The baseline always suggests the most popular courses.
          </p>
        </div>
        <div className="flex items-center gap-2" role="radiogroup" aria-label="Number of suggestions (k)">
          <span className="text-sm text-mute">Top k:</span>
          {[3, 5, 10].map((n) => (
            <button
              key={n}
              role="radio"
              aria-checked={k === n}
              onClick={() => setK(n)}
              className={cx('h-10 w-12 rounded-full border text-sm transition-colors', k === n ? 'border-accent bg-accent/15 text-paper' : 'border-line text-mute hover:text-paper')}
            >
              {n}
            </button>
          ))}
        </div>
      </div>

      {ev.error && <ErrorState error={ev.error} onRetry={ev.reload} />}
      {!ev.data && !ev.error && <Skeleton className="h-80" />}
      {ev.data && (
        <>
          <ChartFrame
            title={`Recommender vs popularity baseline at k = ${ev.data.model.k}`}
            subtitle={`${ev.data.model.usersEvaluated} students evaluated against a catalog of ${ev.data.catalogSize} courses, in ${ev.data.runtimeMs} ms.`}
            legend={<Legend items={series.map((s, i) => ({ label: s.label, color: SERIES[i] }))} />}
            table={{
              columns: ['Metric', 'Recommender', 'Baseline'],
              rows: METRICS.map((m) => [m.label, pct(ev.data.model[m.key]), pct(ev.data.popularityBaseline[m.key])]),
            }}
          >
            <GroupedBars
              data={METRICS.map((m) => ({ metric: m.label, model: ev.data.model[m.key], baseline: ev.data.popularityBaseline[m.key] }))}
              xKey="metric"
              series={series}
              yDomain={[0, 1]}
              yTicks={[0, 0.25, 0.5, 0.75, 1]}
              valueFormatter={pct}
            />
          </ChartFrame>
          <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {METRICS.map((m) => {
              const model = ev.data.model[m.key]
              const base = ev.data.popularityBaseline[m.key]
              const lift = base > 0 ? model / base : null
              return (
                <div key={m.key} className="panel p-5">
                  <dt className="text-sm text-mute">{m.label}</dt>
                  <dd className="mt-2 font-display text-3xl font-medium">{pct(model)}</dd>
                  <dd className="text-sm text-mute">{lift ? `${lift.toFixed(1)}x the baseline (${pct(base)})` : `Baseline ${pct(base)}`}</dd>
                  <dd className="mt-2 text-sm text-faint">{m.help}</dd>
                </div>
              )
            })}
          </dl>
          <p className="text-sm text-faint">Method: {ev.data.method}. The tutor's answers are not part of this evaluation.</p>
        </>
      )}
    </div>
  )
}

/* ----------------------------------------------------------------------------
 * Page
 * ------------------------------------------------------------------------- */

const TABS = ['overview', 'courses', 'reviews', 'users', 'ai']

export default function Admin() {
  useDocumentTitle('Admin console')
  const [params, setParams] = useSearchParams()
  const tab = TABS.includes(params.get('tab')) ? params.get('tab') : 'overview'
  const queue = useApi('/admin/courses/pending')

  return (
    <div>
      <PageHeader title="Admin console">Platform health, every course, the review queue, user accounts and the recommender's measured quality.</PageHeader>
      <Tabs
        value={tab}
        onChange={(v) => setParams(v === 'overview' ? {} : { tab: v }, { replace: true })}
        tabs={[
          { value: 'overview', label: 'Overview', icon: LayoutDashboard },
          { value: 'courses', label: 'All courses', icon: BookOpen },
          { value: 'reviews', label: 'Review queue', icon: ClipboardCheck, count: queue.data?.length },
          { value: 'users', label: 'Users', icon: Users },
          { value: 'ai', label: 'AI evaluation', icon: BrainCircuit },
        ]}
      />
      {tab === 'overview' && <Overview />}
      {tab === 'courses' && <CoursesTab />}
      {tab === 'reviews' && <ReviewQueue queue={queue} onDecided={queue.reload} />}
      {tab === 'users' && <UsersTab />}
      {tab === 'ai' && <Evaluation />}
    </div>
  )
}
