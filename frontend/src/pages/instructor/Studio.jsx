import { BarChart3, BookOpen, Eye, MessageSquareWarning, Pencil, Plus, Users } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { BarList, ChartFrame, TrendChart } from '../../components/charts'
import { CourseThumb } from '../../components/CourseCard'
import { CourseStudents } from '../../components/Students'
import { Button, EmptyState, ErrorState, PageHeader, Skeleton, Stars, StatusBadge, Tabs } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import { formatHours, formatNumber, formatShortDate, levelLabel } from '../../lib/format'
import { useApi, useDocumentTitle } from '../../lib/hooks'

function CourseRow({ c, onStudents }) {
  return (
    <li className="panel group flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
      <div className="h-28 w-full shrink-0 overflow-hidden rounded-[var(--radius-control)] sm:h-24 sm:w-40">
        <CourseThumb course={c} className="h-full" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={c.status} />
          <span className="text-sm text-mute">{c.category.name}, {levelLabel[c.level]}</span>
        </div>
        <h3 className="mt-1.5 truncate text-lg">{c.title}</h3>
        <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-mute">
          <span>{c.lessonCount} {c.lessonCount === 1 ? 'lesson' : 'lessons'}, {formatHours(c.totalMinutes)}</span>
          <span className="inline-flex items-center gap-1"><Users className="size-3.5" aria-hidden />{formatNumber(c.enrollmentCount)} enrolled</span>
          {c.reviewCount > 0 && <span className="inline-flex items-center gap-1.5"><Stars value={c.avgRating} size="size-3.5" />{c.avgRating.toFixed(1)}</span>}
        </p>
        {c.status === 'REJECTED' && c.reviewNote && (
          <p className="mt-2 flex gap-2 rounded-[var(--radius-control)] border border-fail/30 bg-fail/[0.06] px-3 py-2 text-sm">
            <MessageSquareWarning className="mt-0.5 size-4 shrink-0 text-fail" aria-hidden />
            <span><span className="text-mute">Reviewer: </span>{c.reviewNote}</span>
          </p>
        )}
      </div>
      <div className="flex shrink-0 gap-2">
        <Button variant="secondary" size="sm" icon={Users} onClick={() => onStudents(c)}>Students</Button>
        <Button variant="secondary" size="sm" icon={Eye} to={`/courses/${c.slug}`}>View</Button>
        <Button size="sm" icon={Pencil} to={`/studio/courses/${c.slug}`}>Edit</Button>
      </div>
    </li>
  )
}

function MyCourses({ courses }) {
  const [studentsOf, setStudentsOf] = useState(null)
  if (courses.error) return <ErrorState error={courses.error} onRetry={courses.reload} />
  if (!courses.data) return <div className="space-y-3"><Skeleton className="h-28" /><Skeleton className="h-28" /></div>
  if (!courses.data.length) {
    return (
      <EmptyState icon={BookOpen} title="You have no courses yet" action={<Button icon={Plus} to="/studio/courses/new">Create a course</Button>}>
        Write lessons and quizzes, then submit the course for review. An administrator publishes it to the catalog.
      </EmptyState>
    )
  }
  return (
    <>
      <ul className="space-y-3">{courses.data.map((c) => <CourseRow key={c.id} c={c} onStudents={setStudentsOf} />)}</ul>
      <CourseStudents course={studentsOf} onClose={() => setStudentsOf(null)} onChanged={courses.reload} />
    </>
  )
}

function Analytics() {
  const a = useApi('/analytics/instructor')
  if (a.error) return <ErrorState error={a.error} onRetry={a.reload} />
  if (!a.data) return <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-2"><Skeleton className="h-72" /><Skeleton className="h-72" /></div>
  const { totals, courses, hardestLessons, enrollmentsByDay } = a.data
  const stats = [
    ['Published courses', `${totals.published} of ${totals.courses}`],
    ['Students', formatNumber(totals.students)],
    ['Enrollments', formatNumber(totals.enrollments)],
    ['Completions', formatNumber(totals.completions)],
    ['Average rating', totals.avgRating ? totals.avgRating.toFixed(1) : 'None yet'],
    ['Average quiz score', totals.avgQuizScore != null ? `${totals.avgQuizScore}%` : 'None yet'],
  ]
  const published = courses.filter((c) => c.status === 'PUBLISHED').sort((a, b) => b.enrollments - a.enrollments)

  return (
    <div className="space-y-5">
      <dl className="stat-grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
        {stats.map(([k, v]) => (
          <div key={k} className="lit px-4 py-5 sm:px-5">
            <dt className="text-sm text-mute">{k}</dt>
            <dd className="mt-2 font-display text-[1.7rem] leading-tight font-medium">{v}</dd>
          </div>
        ))}
      </dl>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-2">
        <ChartFrame
          title="New enrollments"
          subtitle="Students enrolling in your courses per day, last 30 days."
          table={{ columns: ['Date', 'Enrollments'], rows: enrollmentsByDay.map((d) => [formatShortDate(d.date), d.enrollments]) }}
        >
          <TrendChart data={enrollmentsByDay} xKey="date" series={[{ key: 'enrollments', label: 'Enrollments' }]} xFormatter={formatShortDate} labelFormatter={formatShortDate} />
        </ChartFrame>

        <ChartFrame
          title="Completion rate by course"
          subtitle="Share of enrolled students who finished every lesson, for your 10 most-enrolled courses."
          table={{ columns: ['Course', 'Enrollments', 'Completion', 'Rating'], rows: published.map((c) => [c.title, c.enrollments, `${c.completionRate}%`, c.avgRating ? c.avgRating.toFixed(1) : '-']) }}
        >
          {published.length ? (
            <BarList rows={published.slice(0, 10).map((c) => ({ label: c.title, value: c.completionRate, title: `${c.enrollments} enrolled` }))} max={100} format={(v) => `${v}%`} />
          ) : (
            <p className="text-sm text-mute">Completion rates appear once a course is published.</p>
          )}
        </ChartFrame>
      </div>

      <section className="panel p-5" aria-labelledby="hardest">
        <h3 id="hardest" className="text-lg">Lessons students find hardest</h3>
        <p className="mt-0.5 text-sm text-mute">Lowest average quiz scores. Consider adding examples or rewording questions here.</p>
        {hardestLessons.length ? (
          <div className="mt-4 overflow-x-auto">
            <table className="data-table w-full min-w-[34rem] text-[15px]">
              <thead>
                <tr className="border-b border-line text-left text-sm text-mute">
                  <th className="py-2 pr-4 font-medium">Lesson</th>
                  <th className="py-2 pr-4 font-medium">Course</th>
                  <th className="py-2 pr-4 text-right font-medium">Attempts</th>
                  <th className="py-2 pr-4 text-right font-medium">Pass rate</th>
                  <th className="py-2 text-right font-medium">Average</th>
                </tr>
              </thead>
              <tbody>
                {hardestLessons.map((l) => (
                  <tr key={l.id} className="border-b border-line-soft last:border-0">
                    <td className="py-2.5 pr-4">{l.title}</td>
                    <td className="py-2.5 pr-4 text-mute">{l.courseTitle}</td>
                    <td className="py-2.5 pr-4 text-right tabular-nums">{l.attempts}</td>
                    <td className="py-2.5 pr-4 text-right tabular-nums">{l.passRate}%</td>
                    <td className={`py-2.5 text-right font-medium tabular-nums ${l.avgScore < 70 ? 'text-fail' : ''}`}>{l.avgScore}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mt-4 text-sm text-mute">No quiz attempts yet.</p>
        )}
      </section>
    </div>
  )
}

export default function Studio() {
  useDocumentTitle('Instructor studio')
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'analytics' ? 'analytics' : 'courses'
  const courses = useApi('/instructor/courses')
  const { user } = useAuth()
  const admin = user?.role === 'ADMIN'

  return (
    <div>
      <PageHeader
        title="Instructor studio"
        actions={(
          <>
            {admin && <Button variant="secondary" icon={BookOpen} to="/admin?tab=courses">Every instructor's courses</Button>}
            <Button icon={Plus} to="/studio/courses/new">New course</Button>
          </>
        )}
      >
        {admin
          ? 'Courses you write yourself appear here. Every instructor’s courses, in any status, are in the admin console, where you can open, edit or delete them.'
          : 'Draft courses, send them for review, and see how students are doing.'}
      </PageHeader>
      <Tabs
        value={tab}
        onChange={(v) => setParams(v === 'courses' ? {} : { tab: v }, { replace: true })}
        tabs={[
          { value: 'courses', label: 'My courses', icon: BookOpen, count: courses.data?.length },
          { value: 'analytics', label: 'Analytics', icon: BarChart3 },
        ]}
      />
      {tab === 'courses' ? <MyCourses courses={courses} /> : <Analytics />}
      {tab === 'courses' && courses.data?.some((c) => c.status === 'PENDING_REVIEW') && (
        <p className="mt-4 text-sm text-mute">
          Courses in review are locked for students until an administrator approves them. <Link to="/courses" className="text-accent-hi hover:underline">Browse the catalog</Link>
        </p>
      )}
    </div>
  )
}
