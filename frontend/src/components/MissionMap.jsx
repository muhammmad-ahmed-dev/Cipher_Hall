import { motion } from 'framer-motion'
import { Check, ListChecks, Lock } from 'lucide-react'
import { Link } from 'react-router-dom'
import { EASE, cx } from './ui'

/**
 * A course drawn as a mission path: one node per lesson, joined by a line that fills in
 * as lessons are completed. The current lesson pulses; locked lessons stay dim.
 *
 * lessons: [{ id, title, position, completed, durationMinutes?, hasQuiz? }]
 */
export function MissionMap({ lessons, currentId, linkable = true, onNavigate, compact = false }) {
  return (
    <ol className={cx('relative', compact ? 'py-2' : 'py-1')}>
      {lessons.map((l, i) => {
        const current = l.id === currentId
        const last = i === lessons.length - 1
        const title = l.title.replace(/^Lesson \d+:\s*/, '')
        const node = (
          <span className="relative z-10 flex shrink-0 flex-col items-center self-stretch">
            <span
              className={cx(
                'relative flex items-center justify-center rounded-full border-2 font-display font-bold transition-colors',
                compact ? 'size-6 text-[10px]' : 'size-8 text-xs',
                l.completed ? 'border-accent bg-accent text-on-accent' : current ? 'border-accent bg-ink text-accent-hi' : 'border-line bg-ink text-faint',
              )}
            >
              {current && !l.completed && (
                <motion.span
                  className="absolute -inset-1.5 rounded-full border-2 border-accent"
                  animate={{ scale: [1, 1.35], opacity: [0.7, 0] }}
                  transition={{ duration: 1.6, repeat: Infinity, ease: 'easeOut' }}
                  aria-hidden
                />
              )}
              {l.completed ? <Check className={compact ? 'size-3' : 'size-3.5'} strokeWidth={3} aria-label="Completed" /> : l.position}
            </span>
            {!last && (
              <span className="relative w-[2px] flex-1 bg-line-soft" aria-hidden>
                {l.completed && (
                  <motion.span
                    className="absolute inset-0 origin-top bg-accent"
                    initial={{ scaleY: 0 }}
                    animate={{ scaleY: 1 }}
                    transition={{ duration: 0.5, ease: EASE, delay: Math.min(i, 12) * 0.04 }}
                  />
                )}
              </span>
            )}
          </span>
        )
        const body = (
          <span className={cx('min-w-0 flex-1', compact ? 'pb-3.5' : 'pb-5', last && 'pb-1')}>
            <span className={cx('line-clamp-2 leading-snug', compact ? 'text-sm' : 'text-[15px]', current ? 'font-medium text-paper' : l.completed ? 'text-paper/80' : 'text-mute')}>{title}</span>
            {!compact && (l.durationMinutes || l.hasQuiz) && (
              <span className="mt-1 flex items-center gap-3 text-xs text-faint">
                {l.durationMinutes && <span>{l.durationMinutes} min</span>}
                {l.hasQuiz && <span className="inline-flex items-center gap-1"><ListChecks className="size-3.5" aria-hidden />Quiz</span>}
              </span>
            )}
          </span>
        )
        const row = cx('group flex gap-3.5 rounded-xl', compact ? 'px-3 pt-0' : 'px-3 pt-0', linkable && 'transition-colors')
        return (
          <li key={l.id} className="relative">
            {linkable ? (
              <Link to={`/learn/${l.id}`} onClick={onNavigate} aria-current={current ? 'page' : undefined} className={cx(row, 'hover:[&_.line-clamp-2]:text-paper')}>
                {node}
                <span className={cx('flex min-w-0 flex-1 gap-2 pt-1', current && 'rounded-lg')}>{body}</span>
              </Link>
            ) : (
              <div className={row}>
                {node}
                <span className="flex min-w-0 flex-1 gap-2 pt-1">
                  {body}
                  <Lock className="mt-0.5 size-3.5 shrink-0 text-faint" aria-label="Enroll to open" />
                </span>
              </div>
            )}
          </li>
        )
      })}
    </ol>
  )
}
