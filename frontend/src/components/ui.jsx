import { AnimatePresence, animate, motion, useReducedMotion } from 'framer-motion'
import { CircleAlert, Star, X } from 'lucide-react'
import { useEffect, useId, useRef } from 'react'
import { Link, useLocation } from 'react-router-dom'
import skull from '../assets/skull.webp?inline'
import { assetUrl } from '../lib/api'
import { initials, levelLabel, levelRank, statusLabel } from '../lib/format'

const cx = (...c) => c.filter(Boolean).join(' ')
export { cx }

/** Shared easing so every transition in the app moves the same way. */
export const EASE = [0.22, 1, 0.36, 1]

const BUTTON = {
  primary: 'btn-solid font-semibold [--fill:var(--accent)]',
  attack: 'btn-solid font-semibold [--fill:var(--color-attack)]',
  secondary: 'btn-line font-medium text-paper',
  ghost: 'text-mute hover:bg-raised/60 hover:text-paper',
  danger: 'btn-line font-medium text-fail [--accent:var(--color-fail)]',
  success: 'btn-solid font-semibold [--fill:var(--color-pass)]',
}
const SIZE = { sm: 'h-9 px-3.5 text-[13px] gap-1.5', md: 'h-11 px-4.5 text-sm gap-2', lg: 'h-[3.25rem] px-6 text-[15px] gap-2.5' }

/** Button, or a router link styled as one when `to` is given. */
export function Button({ variant = 'primary', size = 'md', to, href, loading, className, children, icon: Icon, ...props }) {
  const classes = cx(
    'btn inline-flex shrink-0 items-center justify-center rounded-xl whitespace-nowrap disabled:pointer-events-none disabled:opacity-45',
    BUTTON[variant],
    SIZE[size],
    className,
  )
  const content = (
    <>
      {loading ? <Blocks /> : Icon ? <Icon className="size-4" aria-hidden /> : null}
      {children}
    </>
  )
  const magnetic = size === 'lg' ? '' : undefined
  if (to) return <Link to={to} className={classes} data-magnetic={magnetic} {...props}>{content}</Link>
  if (href) return <a href={href} className={classes} data-magnetic={magnetic} {...props}>{content}</a>
  return (
    <button type="button" className={classes} data-magnetic={magnetic} disabled={loading || props.disabled} {...props}>
      {content}
    </button>
  )
}

export function Field({ label, error, hint, children, htmlFor }) {
  return (
    <div>
      {label && <label className="label" htmlFor={htmlFor}>{label}</label>}
      {children}
      <AnimatePresence initial={false}>
        {error ? (
          <motion.p key="e" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-1.5 text-sm text-fail" role="alert">{error}</motion.p>
        ) : hint ? (
          <p className="mt-1.5 text-sm text-faint">{hint}</p>
        ) : null}
      </AnimatePresence>
    </div>
  )
}

/** Small red blocks that light up in turn: the waiting sign inside buttons and messages. */
export function Blocks({ count = 3, className }) {
  return (
    <span className={cx('blocks', className)} aria-hidden>
      {Array.from({ length: count }, (_, i) => <i key={i} style={{ animationDelay: `${(i - count) * 0.11}s` }} />)}
    </span>
  )
}

/** Loading state: a scan line passes over the wireframe skull and lights it up as it goes. */
export function Spinner({ label = 'Loading' }) {
  return (
    <div className="flex flex-col items-center justify-center py-20" role="status">
      <div className="scan-skull" aria-hidden>
        <img src={skull} alt="" width="168" height="248" />
        <img src={skull} alt="" width="168" height="248" className="is-lit" />
        <span />
      </div>
      <p className="mt-6 text-sm text-paper">&gt; {label}<span className="loader-cursor text-accent-hi" aria-hidden>_</span></p>
      <Blocks count={12} className="mt-3" />
    </div>
  )
}

export function Skeleton({ className }) {
  return (
    <div className={cx('relative overflow-hidden rounded-[var(--radius-panel)] border border-line-soft bg-panel/60', className)} aria-hidden>
      <div className="absolute inset-y-0 w-1/2 animate-scan bg-[linear-gradient(90deg,transparent,color-mix(in_oklab,var(--accent)_9%,transparent),transparent)]" />
    </div>
  )
}

export function ErrorState({ error, onRetry, title = 'This page did not load' }) {
  const message = error?.response?.data?.message ?? (error?.code === 'ERR_NETWORK' ? 'The CipherHall server cannot be reached. Check that the API is running, then try again.' : 'The server returned an error.')
  return (
    <div className="panel mx-auto my-10 max-w-lg overflow-hidden text-center">
      <div className="h-px bg-fail" aria-hidden />
      <div className="px-7 py-9">
        <CircleAlert className="mx-auto mb-4 size-8 text-fail" strokeWidth={1.5} aria-hidden />
        <h2 className="text-xl">{title}</h2>
        <p className="mt-2 text-mute">{Array.isArray(message) ? message[0] : message}</p>
        {onRetry && <Button variant="secondary" className="mt-5" onClick={onRetry}>Try again</Button>}
      </div>
    </div>
  )
}

export function EmptyState({ icon: Icon, title, children, action }) {
  return (
    <div className="relative flex flex-col items-center overflow-hidden rounded-[var(--radius-panel)] border border-dashed border-line px-6 py-14 text-center">
      {Icon && (
        <span className="icon-disc mb-5 size-16">
          <Icon className="size-7" strokeWidth={1.5} aria-hidden />
        </span>
      )}
      <h3 className="text-lg">{title}</h3>
      {children && <p className="mt-1.5 max-w-md text-mute">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

const TONE = {
  neutral: 'ring-line text-mute',
  signal: 'bg-accent/10 text-accent-hi ring-accent/30',
  defend: 'bg-accent/10 text-accent-hi ring-accent/30',
  attack: 'bg-attack/12 text-attack-hi ring-attack/35',
  ice: 'bg-ice/[0.08] text-ice ring-ice/30',
  pass: 'bg-pass/10 text-pass ring-pass/30',
  fail: 'bg-fail/10 text-fail ring-fail/35',
}
export function Badge({ tone = 'neutral', className, children }) {
  return <span className={cx('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs leading-none font-medium ring-1 ring-inset', TONE[tone], className)}>{children}</span>
}

const STATUS_TONE = { DRAFT: 'neutral', PENDING_REVIEW: 'ice', PUBLISHED: 'pass', REJECTED: 'fail' }

/** Course workflow status: Draft, In review, Published, Changes requested. */
export function StatusBadge({ status }) {
  return <Badge tone={STATUS_TONE[status]}>{statusLabel[status]}</Badge>
}

export function ProgressBar({ value, className, tone = 'signal', label }) {
  const pct = Math.max(0, Math.min(100, Math.round(value)))
  return (
    <div className={cx('h-1 w-full rounded-full bg-line-soft', className)} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <motion.div
        className={cx('relative h-full rounded-full', tone === 'pass' ? 'bg-pass' : 'bg-[linear-gradient(90deg,var(--accent-deep),var(--accent))]', pct > 0 && pct < 100 && 'after:absolute after:top-1/2 after:right-0 after:size-2 after:-translate-y-1/2 after:rounded-full after:bg-white after:shadow-[0_0_12px_2px_var(--accent)]')}
        initial={{ width: 0 }}
        animate={{ width: `${pct}%` }}
        transition={{ duration: 0.9, ease: EASE }}
      />
    </div>
  )
}

/** Difficulty shown as signal-strength bars: one, two or three bars lit. */
export function LevelBars({ level, showLabel = true }) {
  const n = levelRank[level] ?? 1
  return (
    <span className="inline-flex items-center gap-1.5 text-sm text-mute" title={levelLabel[level]}>
      <span className="flex items-end gap-[2px]" aria-hidden>
        {[1, 2, 3].map((i) => (
          <span key={i} className={cx('w-[3px] rounded-sm', i <= n ? 'bg-accent' : 'bg-line')} style={{ height: 4 + i * 3 }} />
        ))}
      </span>
      {showLabel ? levelLabel[level] : <span className="sr-only">{levelLabel[level]}</span>}
    </span>
  )
}

export function Stars({ value, size = 'size-4', className }) {
  const v = value ?? 0
  return (
    <span className={cx('inline-flex', className)} aria-label={`${v.toFixed(1)} out of 5`} role="img">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} className={cx(size, i <= Math.round(v) ? 'fill-accent text-accent-hi' : 'text-line')} aria-hidden />
      ))}
    </span>
  )
}

export function Avatar({ user, size = 'size-9', className }) {
  const url = assetUrl(user?.avatarUrl)
  return url ? (
    <img src={url} alt="" className={cx(size, 'shrink-0 rounded-full object-cover ring-1 ring-line', className)} />
  ) : (
    <span
      className={cx(size, 'inline-flex shrink-0 items-center justify-center rounded-full font-display text-sm font-semibold text-paper ring-1 ring-accent/25', className)}
      style={{ background: 'linear-gradient(150deg, color-mix(in oklab, var(--accent) 42%, var(--color-raised)), var(--color-raised) 75%)' }}
      aria-hidden
    >
      {initials(user?.fullName)}
    </span>
  )
}

/** Circular progress (used for the level ring), drawn like a gauge with tick marks around it. */
export function Ring({ value, size = 120, stroke = 8, children }) {
  const id = useId()
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const pct = Math.max(0, Math.min(1, value))
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--accent-deep)" />
            <stop offset="100%" stopColor="var(--accent-hi)" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r - stroke - 2} fill="none" stroke="var(--color-line)" strokeWidth={4} strokeDasharray="1 6" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-line-soft)" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={`url(#${id})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - pct) }}
          transition={{ duration: 1.2, ease: EASE, delay: 0.15 }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  )
}

/** Dialog that fades in its backdrop and lifts its panel; Escape and outside clicks close it. */
export function Modal({ open, onClose, title, children, wide }) {
  const panel = useRef(null)
  const closeRef = useRef(onClose)
  useEffect(() => {
    closeRef.current = onClose
  })
  useEffect(() => {
    if (!open) return
    const prev = document.activeElement
    const onKey = (e) => e.key === 'Escape' && closeRef.current?.()
    document.addEventListener('keydown', onKey)
    // Move focus into the dialog unless a field inside it already took it (autoFocus).
    const t = setTimeout(() => panel.current && !panel.current.contains(document.activeElement) && panel.current.focus(), 30)
    return () => {
      clearTimeout(t)
      document.removeEventListener('keydown', onKey)
      prev?.focus?.()
    }
  }, [open])
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center bg-deep/75 p-4 backdrop-blur-md sm:items-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}
        >
          <motion.div
            ref={panel}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label={title || undefined}
            className={cx('panel max-h-[90vh] w-full overflow-y-auto p-6 shadow-[0_0_90px_-30px_var(--accent)] outline-none sm:p-8', wide ? 'max-w-3xl' : 'max-w-lg')}
            initial={{ opacity: 0, y: 28, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.3, ease: EASE }}
          >
            {onClose && (
              <button onClick={onClose} className="absolute top-4 right-4 rounded-lg p-1.5 text-faint hover:bg-raised hover:text-paper" aria-label="Close">
                <X className="size-5" />
              </button>
            )}
            {title && <h2 className="mb-4 pr-8 text-2xl">{title}</h2>}
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/** Page title, set large over the scroll film. */
export function PageHeader({ title, children, actions }) {
  const { pathname } = useLocation()
  return (
    <div className="page-heading mb-9 flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
      <div className="min-w-0">
        <h1 className="silver text-[2rem] sm:text-[3.1rem]">{title}</h1>
        {children && <p className="mt-4 max-w-2xl text-base text-mute">{children}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      <span className="page-path" aria-hidden>~{pathname}</span>
    </div>
  )
}

/** Section that rises into place the first time it scrolls into view. */
export function Reveal({ as = 'div', delay = 0, y = 28, className, children, ...props }) {
  const Tag = motion[as]
  return (
    <Tag
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 0.8, ease: EASE, delay }}
      {...props}
    >
      {children}
    </Tag>
  )
}

/** Tabs with an indicator that slides to the selected tab. */
export function Tabs({ tabs, value, onChange }) {
  const group = useId()
  return (
    <div className="mb-6 flex gap-1 overflow-x-auto overflow-y-hidden border-b border-line-soft" role="tablist">
      {tabs.map((t) => (
        <button
          key={t.value}
          role="tab"
          aria-selected={value === t.value}
          onClick={() => onChange(t.value)}
          className={cx(
            'relative flex items-center gap-2 px-4 py-3.5 text-[15px] font-medium whitespace-nowrap transition-colors',
            value === t.value ? 'text-paper' : 'text-mute hover:text-paper',
          )}
        >
          {t.icon && <t.icon className={cx('relative size-4', value === t.value && 'text-accent-hi')} aria-hidden />}
          <span className="relative">{t.label}</span>
          {t.count != null && <span className="relative rounded-full bg-raised px-2 text-xs text-mute">{t.count}</span>}
          {value === t.value && (
            <motion.span layoutId={`tab-${group}`} className="absolute inset-0 border-b-2 border-accent bg-[linear-gradient(to_top,color-mix(in_oklab,var(--accent)_16%,transparent),transparent_70%)]" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />
          )}
        </button>
      ))}
    </div>
  )
}

/** Number that counts up to its value the first time it appears (and on change). */
export function AnimatedNumber({ value, format = (n) => Math.round(n).toLocaleString('en'), duration = 1.1 }) {
  const ref = useRef(null)
  const from = useRef(0)
  const reduce = useReducedMotion()
  useEffect(() => {
    const node = ref.current
    if (!node) return
    const c = animate(from.current, value, {
      duration: reduce ? 0 : duration,
      ease: EASE,
      onUpdate: (n) => {
        node.textContent = format(n)
      },
    })
    from.current = value
    return () => c.stop()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])
  return <span ref={ref}>{format(0)}</span>
}
