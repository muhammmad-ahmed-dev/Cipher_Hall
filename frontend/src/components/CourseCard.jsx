import { BookOpen, Clock, Users } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { assetUrl } from '../lib/api'
import { formatHours } from '../lib/format'
import { sideOf } from '../lib/side'
import { iconFor } from './brand'
import { LevelBars, ProgressBar, Stars, cx } from './ui'

/** Asks Unsplash for a smaller file in a modern format; other picture addresses stay as they are. */
const light = (url) => (url?.startsWith('https://images.unsplash.com/') ? `${url.split('?')[0]}?w=640&h=340&q=45&auto=format&fit=crop` : url)

/** Course image graded into its track's identity colour, or a signal pattern with the track icon when there is none. */
export function CourseThumb({ course, className }) {
  const [failed, setFailed] = useState(false)
  const url = light(assetUrl(course.thumbnailUrl))
  const Icon = iconFor(course.category?.icon)
  return (
    <div className={cx('cover relative overflow-hidden', className)} data-side={sideOf(course.category?.slug)}>
      {/* The track's pattern is there at once; the picture fades in over it when it arrives. */}
      <div className="cover-fallback flex h-full w-full items-center justify-center">
        <Icon className="size-14" strokeWidth={1.3} aria-hidden />
      </div>
      {url && !failed && (
        <>
          <img src={url} alt="" loading="lazy" decoding="async" onLoad={(e) => e.currentTarget.classList.add('is-in')} onError={() => setFailed(true)} className="absolute inset-0 h-full w-full object-cover" />
          <div className="grade" aria-hidden />
        </>
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-panel via-panel/15 to-transparent" aria-hidden />
    </div>
  )
}

export function CourseCard({ course, progress, children }) {
  const Icon = iconFor(course.category?.icon)
  return (
    <article data-side={sideOf(course.category?.slug)} className="panel group relative flex flex-col overflow-hidden transition-[translate,box-shadow] duration-500 ease-[var(--ease-out-quint)] hover:-translate-y-1.5 hover:shadow-[0_24px_60px_-28px_var(--accent)]">
      <CourseThumb course={course} className="aspect-[16/8.5]" />
      <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-deep/75 py-1 pr-2.5 pl-2 text-xs font-medium text-paper/90 ring-1 ring-accent/25 backdrop-blur">
        <Icon className="size-3.5 text-accent-hi" aria-hidden />
        {course.category?.name}
      </span>
      <div className="flex flex-1 flex-col p-5 pt-1">
        <h3 className="line-clamp-2 text-[1.15rem] leading-snug">
          <Link to={`/courses/${course.slug}`} className="transition-colors after:absolute after:inset-0 group-hover:text-accent-hi">
            {course.title}
          </Link>
        </h3>
        <p className="mt-1.5 text-sm text-mute">{course.instructor?.fullName}</p>
        <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 pt-4 text-sm text-mute">
          <LevelBars level={course.level} />
          <span className="inline-flex items-center gap-1.5"><BookOpen className="size-4" aria-hidden />{course.lessonCount} lessons</span>
          <span className="inline-flex items-center gap-1.5"><Clock className="size-4" aria-hidden />{formatHours(course.totalMinutes)}</span>
        </div>
        <div className="mt-3 flex items-center justify-between border-t border-line-soft pt-3 text-sm">
          {course.avgRating ? (
            <span className="inline-flex items-center gap-2">
              <Stars value={course.avgRating} size="size-3.5" />
              <span className="text-mute">{course.avgRating.toFixed(1)} ({course.reviewCount})</span>
            </span>
          ) : (
            <span className="text-faint">No reviews yet</span>
          )}
          <span className="inline-flex items-center gap-1.5 text-mute"><Users className="size-4" aria-hidden />{course.enrollmentCount}</span>
        </div>
        {progress != null && <ProgressBar value={progress} className="mt-4" label="Course progress" />}
        {children && <div className="relative z-10 mt-4">{children}</div>}
      </div>
    </article>
  )
}
