import { Award, BookOpen, CircleAlert, Flame, GraduationCap, ListChecks, Lock, Timer } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { iconFor } from '../components/brand'
import { ActivityStrip, BarList, ChartFrame, Legend, SERIES, TrendChart } from '../components/charts'
import { CourseThumb } from '../components/CourseCard'
import { ReviewForm } from '../components/ReviewForm'
import { motion } from 'framer-motion'
import { AnimatedNumber, Avatar, Badge, Button, EASE, EmptyState, LevelBars, ProgressBar, Ring, Skeleton, Stars, cx } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { formatDate, formatHours, formatNumber, formatShortDate, operatorId, timeAgo } from '../lib/format'
import { useApi, useDocumentTitle } from '../lib/hooks'
import { sideOf } from '../lib/side'

const COMPONENTS = [
  { key: 'content', label: 'Content match' },
  { key: 'weak', label: 'Weak-area boost' },
  { key: 'progression', label: 'Next level' },
  { key: 'popularity', label: 'Popularity' },
]

/** The learner's rank, level and streak, laid out like an access badge. */
function ClearanceCard({ user }) {
  const toNext = user.nextLevelXp - user.xp
  return (
    <section className="panel relative overflow-hidden p-6" aria-label="Your level">
      <div className="team-rule absolute inset-x-0 top-0" aria-hidden />
      <div className="pointer-events-none absolute -top-20 -right-20 size-56 rounded-full bg-accent/10 blur-3xl" aria-hidden />
      <div className="flex items-center gap-3">
        <Avatar user={user} size="size-11" />
        <div className="min-w-0">
          <p className="truncate font-medium">{user.fullName}</p>
          <p className="font-mono text-xs text-faint">{operatorId(user.id)}</p>
        </div>
      </div>
      <div className="mt-6 flex items-center gap-6">
        <Ring value={user.progress} size={112} stroke={7}>
          <span className="text-xs text-mute">Level</span>
          <span className="font-display text-4xl leading-none font-semibold"><AnimatedNumber value={user.level} /></span>
        </Ring>
        <div>
          <p className="font-display text-2xl font-semibold">{user.rank}</p>
          <p className="mt-1 text-[15px] tabular-nums"><AnimatedNumber value={user.xp} /> XP</p>
          <p className="text-sm text-mute">{formatNumber(toNext)} XP to level {user.level + 1}</p>
        </div>
      </div>
      <div className="relative mt-6 flex items-center gap-3 rounded-[var(--radius-control)] border border-line-soft bg-deep/70 px-4 py-3">
        <motion.span animate={user.currentStreak ? { scale: [1, 1.15, 1], rotate: [0, -6, 0] } : {}} transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}>
          <Flame className={cx('size-6', user.currentStreak ? 'text-accent-hi' : 'text-faint')} aria-hidden />
        </motion.span>
        <div className="text-sm">
          <p className="font-medium">{user.currentStreak ? `${user.currentStreak}-day streak` : 'No active streak'}</p>
          <p className="text-mute">Longest streak: {user.longestStreak} {user.longestStreak === 1 ? 'day' : 'days'}</p>
        </div>
      </div>
    </section>
  )
}

function ContinueLearning({ enrollments }) {
  const active = enrollments.filter((e) => !e.completedAt).sort((a, b) => new Date(b.lastActivity ?? 0) - new Date(a.lastActivity ?? 0))
  return (
    <section className="panel p-6" aria-labelledby="continue">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h2 id="continue" className="sec-title text-2xl sm:text-3xl">Continue learning</h2>
        <Link to="/courses" className="text-sm text-accent-hi hover:text-paper">Find a new course</Link>
      </div>
      {active.length === 0 ? (
        <div className="mt-5">
          <EmptyState icon={BookOpen} title="Nothing in progress" action={<Button to="/courses">Browse courses</Button>}>
            Enroll in a course and it will appear here with your progress.
          </EmptyState>
        </div>
      ) : (
        <ul className="mt-5 space-y-2.5">
          {active.slice(0, 4).map((e, i) => (
            <motion.li
              key={e.enrollmentId}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 + i * 0.06, duration: 0.4, ease: EASE }}
              className={cx(
                'group flex items-center gap-4 rounded-[var(--radius-control)] border p-3 transition-colors',
                i === 0 ? 'border-accent/35 bg-accent/[0.07] shadow-[0_0_44px_-24px_var(--accent)]' : 'border-line-soft hover:border-accent/30',
              )}
            >
              <CourseThumb course={e} className={cx('hidden shrink-0 rounded-lg sm:block', i === 0 ? 'h-16 w-24' : 'h-12 w-20')} />
              <div className="min-w-0 flex-1">
                {i === 0 && <p className="text-xs font-medium text-accent-hi">Pick up where you left off</p>}
                <Link to={`/courses/${e.slug}`} className="block truncate font-medium transition-colors hover:text-accent-hi">{e.title}</Link>
                <p className="text-sm text-mute">
                  {e.completedLessons} of {e.totalLessons} lessons{e.lastActivity && `, last studied ${timeAgo(e.lastActivity)}`}
                </p>
                <ProgressBar value={e.progress} className="mt-2" label={`${e.title} progress`} />
              </div>
              {e.nextLessonId && <Button to={`/learn/${e.nextLessonId}`} size="sm" variant={i === 0 ? 'primary' : 'secondary'}>Resume</Button>}
            </motion.li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** The review form, opened with what the learner wrote before, so updating the stars keeps the comment. */
function RateCourse({ course, onSaved }) {
  const detail = useApi(`/courses/${course.slug}`)
  if (detail.error) {
    return (
      <p className="mt-4 text-sm text-mute">
        Your review did not load. <button type="button" onClick={detail.reload} className="text-accent-hi hover:text-paper">Try again</button>
      </p>
    )
  }
  if (!detail.data) return <Skeleton className="mt-4 h-52" />
  return <ReviewForm courseId={course.id} existing={detail.data.viewer?.myReview} onSaved={onSaved} className="mt-4 border-t border-line-soft pt-4" />
}

function CompletedCourses({ enrollments, onRated }) {
  const [open, setOpen] = useState(null)
  const done = enrollments.filter((e) => e.completedAt).sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt))
  return (
    <section aria-labelledby="completed">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h2 id="completed" className="sec-title text-2xl sm:text-3xl">Completed courses</h2>
        {done.length > 0 && <Link to="/certificates" className="text-sm text-accent-hi hover:text-paper">All certificates</Link>}
      </div>
      {done.length === 0 ? (
        <div className="mt-5">
          <EmptyState icon={GraduationCap} title="No completed courses yet">Finish every lesson in a course and it appears here, with its certificate and a place to rate it.</EmptyState>
        </div>
      ) : (
        <ul className="mt-5 grid items-start gap-4 md:grid-cols-2">
          {done.map((e) => (
            <li key={e.enrollmentId} data-side={sideOf(e.categorySlug)} className="panel p-5">
              <div className="flex gap-4">
                <CourseThumb course={e} className="hidden h-20 w-28 shrink-0 rounded-lg sm:block" />
                <div className="min-w-0 flex-1">
                  <Link to={`/courses/${e.slug}`} className="block font-medium transition-colors hover:text-accent-hi">{e.title}</Link>
                  <p className="mt-1 text-sm text-mute">Completed {formatDate(e.completedAt)}, {e.totalLessons} {e.totalLessons === 1 ? 'lesson' : 'lessons'}</p>
                  {e.myRating > 0 && <p className="mt-2 flex items-center gap-2 text-sm text-mute">Your rating <Stars value={e.myRating} /></p>}
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button size="sm" variant={e.myRating ? 'secondary' : 'primary'} aria-expanded={open === e.id} onClick={() => setOpen(open === e.id ? null : e.id)}>
                  {open === e.id ? 'Close' : e.myRating ? 'Change rating' : 'Rate course'}
                </Button>
                {e.certificateCode && <Button to={`/verify/${e.certificateCode}`} size="sm" variant="secondary" icon={Award}>Certificate</Button>}
              </div>
              {open === e.id && (
                <RateCourse
                  course={e}
                  onSaved={(rating) => {
                    setOpen(null)
                    onRated(e.id, rating)
                  }}
                />
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** One bar showing how much each signal contributed to the recommendation score. */
function ScoreBreakdown({ item, weights }) {
  const parts = COMPONENTS.map((c, i) => ({ ...c, value: (item.components[c.key] ?? 0) * weights[c.key], color: SERIES[i] })).filter((p) => p.value > 0.001)
  const label = parts.map((p) => `${p.label} ${(p.value * 100).toFixed(0)}`).join(', ')
  return (
    <div>
      <div className="flex items-baseline justify-between text-sm">
        <span className="text-mute">Match score</span>
        <span className="font-medium tabular-nums">{Math.round(item.score * 100)} / 100</span>
      </div>
      <div className="mt-1.5 flex h-2.5 gap-[2px] overflow-hidden rounded-full bg-deep" role="img" aria-label={`Score breakdown: ${label}`}>
        {parts.map((p) => (
          <div key={p.key} title={`${p.label}: ${(p.value * 100).toFixed(1)} points`} style={{ width: `${p.value * 100}%`, background: p.color }} />
        ))}
      </div>
    </div>
  )
}

function Recommendations() {
  const recs = useApi('/ai/recommendations', { params: { limit: 4 } })
  const d = recs.data
  return (
    <section aria-labelledby="recs">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="recs" className="sec-title text-2xl sm:text-3xl">Recommended for you</h2>
          <p className="mt-1 max-w-2xl text-[15px] text-mute">
            {d?.strategy === 'cold-start'
              ? 'Popular, beginner-friendly courses to start with. Recommendations become personal after your first enrollment.'
              : 'Ranked by a hybrid model that weighs what you have studied, where your quiz scores are low, the next level in tracks you finished, and course popularity.'}
          </p>
        </div>
        {d?.strategy === 'hybrid' && <Legend items={COMPONENTS.map((c, i) => ({ label: `${c.label} (${Math.round(d.weights[c.key] * 100)}%)`, color: SERIES[i] }))} />}
      </div>
      {d?.weakAreas?.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {d.weakAreas.map((w) => (
            <Badge key={w.category} tone="fail"><CircleAlert className="size-3.5" aria-hidden />Weak area: {w.category.replace(/-/g, ' ')}, {w.avgScore}% quiz average</Badge>
          ))}
        </div>
      )}
      <div className="mt-5 grid gap-4 md:grid-cols-2">
        {!d && Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-52" />)}
        {d?.items.map((item) => (
          <article key={item.course.id} data-side={sideOf(item.course.category?.slug)} className="panel group relative flex flex-col p-6 transition-[translate,box-shadow] duration-500 ease-[var(--ease-out-quint)] hover:-translate-y-1 hover:shadow-[0_24px_60px_-30px_var(--accent)]">
            <p className="text-sm text-accent-hi">{item.course.category.name}</p>
            <h3 className="mt-1 text-lg leading-snug"><Link to={`/courses/${item.course.slug}`} className="transition-colors after:absolute after:inset-0 group-hover:text-accent-hi">{item.course.title}</Link></h3>
            <div className="mt-2"><LevelBars level={item.course.level} /></div>
            <ul className="mt-3 flex-1 space-y-1.5 text-sm text-paper/85">
              {item.reasons.map((r) => (
                <li key={r} className="flex gap-2"><span className="mt-2 size-1.5 shrink-0 rounded-full bg-accent" aria-hidden />{r}</li>
              ))}
            </ul>
            {d.strategy === 'hybrid' && <div className="mt-4"><ScoreBreakdown item={item} weights={d.weights} /></div>}
          </article>
        ))}
      </div>
    </section>
  )
}

function Achievements({ list }) {
  const earned = list.filter((a) => a.earnedAt).length
  return (
    <section aria-labelledby="achievements">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h2 id="achievements" className="sec-title text-2xl sm:text-3xl">Achievements</h2>
        <p className="text-sm text-mute">{earned} of {list.length} unlocked</p>
      </div>
      <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {list.map((a) => {
          const Icon = iconFor(a.icon)
          return (
            <li key={a.code} className={cx('p-4', a.earnedAt ? 'panel' : 'rounded-[var(--radius-panel)] border border-dashed border-line opacity-60')}>
              <div className="flex items-center justify-between">
                <span className={cx('size-11', a.earnedAt ? 'icon-disc' : 'flex items-center justify-center rounded-full bg-raised/60')}>
                  <Icon className={cx('size-5', a.earnedAt ? 'text-accent-hi' : 'text-faint')} aria-hidden />
                </span>
                {!a.earnedAt && <Lock className="size-4 text-faint" aria-label="Locked" />}
              </div>
              <p className="mt-3 font-medium">{a.title}</p>
              <p className="mt-0.5 text-sm text-mute">{a.description}</p>
              {a.earnedAt && <p className="mt-2 text-xs text-faint">Unlocked {formatDate(a.earnedAt)}</p>}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export default function Dashboard() {
  useDocumentTitle('Dashboard')
  const { user, refresh } = useAuth()
  const stats = useApi('/analytics/me')
  const enrollments = useApi('/enrollments/me')
  const achievements = useApi('/achievements/me')
  const s = stats.data
  const first = user.fullName.split(' ')[0]

  const trend = s?.quizTrend.map((q, i) => ({ ...q, n: i + 1 })) ?? []

  return (
    <div className="space-y-10">
      <div className="page-heading">
        <h1 className="silver text-[2rem] sm:text-[3.1rem]">Welcome back, {first}</h1>
        <p className="mt-4 max-w-xl text-[17px] text-mute">
          {s ? `You have completed ${formatNumber(s.totals.lessonsCompleted)} lessons and spent about ${formatHours(s.totals.minutesLearned)} learning.` : 'Loading your progress…'}
        </p>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-[22rem_minmax(0,1fr)]">
        <ClearanceCard user={user} />
        {enrollments.data ? <ContinueLearning enrollments={enrollments.data} /> : <Skeleton className="h-80" />}
      </div>

      {s && (
        <dl className="stat-grid grid-cols-2 md:grid-cols-4">
          {[
            { icon: GraduationCap, label: 'Courses completed', value: s.totals.completed, suffix: ` of ${s.totals.enrolled}` },
            { icon: ListChecks, label: 'Quizzes passed', value: s.totals.quizzesPassed },
            { icon: Award, label: 'Certificates', value: s.totals.certificates },
            { icon: Timer, label: 'Average quiz score', value: s.totals.avgQuizScore ?? 0, suffix: '%' },
          ].map(({ icon: Icon, label, value, suffix }) => (
            <div key={label} className="lit px-4 py-6 sm:px-6">
              <dt className="flex items-center gap-2 text-sm text-mute"><Icon className="size-4 shrink-0 text-accent-hi" aria-hidden />{label}</dt>
              <dd className="mt-3 font-display text-[2.3rem] leading-none font-medium">
                <AnimatedNumber value={value} />
                {suffix && <span className="text-lg font-medium text-mute">{suffix}</span>}
              </dd>
            </div>
          ))}
        </dl>
      )}

      {enrollments.data && (
        <CompletedCourses
          enrollments={enrollments.data}
          onRated={(id, myRating) => {
            enrollments.setData(enrollments.data.map((e) => (e.id === id ? { ...e, myRating } : e)))
            refresh() // the first review of a course earns XP
          }}
        />
      )}

      <Recommendations />

      {s && (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-2">
          <ChartFrame
            title="Quiz scores"
            subtitle={`Your last ${trend.length} quiz attempts. The dashed line is the usual pass mark.`}
            table={{ columns: ['Date', 'Lesson', 'Score'], rows: trend.map((t) => [formatShortDate(t.date), t.lesson, `${t.score}%`]) }}
          >
            {trend.length ? (
              <TrendChart
                data={trend}
                xKey="n"
                series={[{ key: 'score', label: 'Score', dots: true }]}
                yDomain={[0, 100]}
                yTicks={[0, 25, 50, 75, 100]}
                reference={{ y: 70, label: 'Pass 70%' }}
                xFormatter={(n) => formatShortDate(trend[n - 1]?.date)}
                labelFormatter={(n) => trend[n - 1]?.lesson}
                valueFormatter={(v) => `${v}%`}
              />
            ) : (
              <p className="py-10 text-center text-mute">Take a quiz to see your scores here.</p>
            )}
          </ChartFrame>

          <ChartFrame
            title="Skills by track"
            subtitle="Average quiz score per track. The marker shows the 70% weak-area threshold."
            table={{ columns: ['Track', 'Average', 'Attempts'], rows: s.skills.map((k) => [k.category, `${k.score}%`, k.attempts]) }}
          >
            {s.skills.length ? (
              <BarList
                rows={[...s.skills].sort((a, b) => b.score - a.score).map((k) => ({ label: k.category, value: k.score, note: k.score < 70 ? 'Needs work' : null, title: `${k.attempts} attempts` }))}
                max={100}
                marker={70}
                format={(v) => `${v}%`}
              />
            ) : (
              <p className="py-10 text-center text-mute">Your skills appear after your first quiz.</p>
            )}
          </ChartFrame>

          <ChartFrame title="Study activity" subtitle="Lessons completed per day over the last 30 days." className="lg:col-span-2">
            <ActivityStrip days={s.activity} />
          </ChartFrame>
        </div>
      )}

      {achievements.data && <Achievements list={achievements.data} />}
    </div>
  )
}
