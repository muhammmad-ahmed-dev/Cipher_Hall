import { BookOpen, Clock, Users } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { assetUrl } from '../lib/api'
import { formatHours } from '../lib/format'
import { iconFor } from './brand'
import { LevelBars, ProgressBar, Stars, cx } from './ui'

/** Course image with a fallback built from the category icon when the image is missing or fails to load. */
export function CourseThumb({ course, className }) {
  const [failed, setFailed] = useState(false)
  const url = assetUrl(course.thumbnailUrl)
  const Icon = iconFor(course.category?.icon)
  return (
    <div className={cx('relative overflow-hidden bg-deep', className)}>
      {url && !failed ? (
        <img src={url} alt="" loading="lazy" onError={() => setFailed(true)} className="h-full w-full object-cover opacity-75 saturate-[0.85] transition-transform duration-700 ease-[var(--ease-out-quint)] group-hover:scale-[1.04]" />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_25%_20%,color-mix(in_oklab,var(--color-attack)_18%,transparent),transparent_55%),radial-gradient(circle_at_80%_90%,color-mix(in_oklab,var(--color-defend)_22%,transparent),transparent_55%),var(--color-deep)]">
          <Icon className="size-12 text-line" aria-hidden />
        </div>
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-panel via-panel/20 to-transparent" aria-hidden />
    </div>
  )
}

export function CourseCard({ course, progress, children }) {
  const Icon = iconFor(course.category?.icon)
  return (
    <article className="panel group relative flex flex-col overflow-hidden transition-[border-color,translate,box-shadow] duration-300 hover:-translate-y-2 hover:border-defend hover:shadow-[0_0_28px_-6px_var(--color-defend)]">
      <CourseThumb course={course} className="aspect-[16/8]" />
      <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full border border-line-soft bg-deep/80 py-1 pr-2.5 pl-2 text-xs font-medium text-paper/90 backdrop-blur">
        <Icon className="size-3.5 text-defend-hi" aria-hidden />
        {course.category?.name}
      </span>
      <div className="flex flex-1 flex-col p-5 pt-1">
        <h3 className="line-clamp-2 text-[1.15rem] leading-snug">
          <Link to={`/courses/${course.slug}`} className="transition-colors after:absolute after:inset-0 group-hover:text-defend-hi">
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
