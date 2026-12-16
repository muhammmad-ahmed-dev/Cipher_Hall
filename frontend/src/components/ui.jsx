import { AnimatePresence, animate, motion, useReducedMotion } from 'framer-motion'
import { LoaderCircle, Star, X } from 'lucide-react'
import { useEffect, useId, useRef } from 'react'
import { Link } from 'react-router-dom'
import { assetUrl } from '../lib/api'
import { initials, levelLabel, levelRank, statusLabel } from '../lib/format'

const cx = (...c) => c.filter(Boolean).join(' ')
export { cx }

/** Shared easing so every transition in the app moves the same way. */
export const EASE = [0.22, 1, 0.36, 1]

const BUTTON = {
  primary:
    'bg-defend-deep text-white font-semibold shadow-[inset_0_1px_0_rgb(255_255_255/0.3),0_8px_24px_-10px_var(--color-defend)] hover:bg-defend hover:shadow-[inset_0_1px_0_rgb(255_255_255/0.35),0_10px_30px_-8px_var(--color-defend)]',
  attack: 'bg-attack text-deep font-semibold shadow-[inset_0_1px_0_rgb(255_255_255/0.3),0_8px_24px_-10px_var(--color-attack)] hover:bg-attack-hi',
  secondary: 'border border-line bg-raised/60 text-paper hover:border-faint hover:bg-raised',
  ghost: 'text-mute hover:text-paper hover:bg-raised/70',
  danger: 'border border-attack/50 text-attack hover:bg-attack/10',
  success: 'bg-pass text-deep font-semibold hover:brightness-110',
}
const SIZE = { sm: 'h-8 px-3 text-sm gap-1.5', md: 'h-10 px-4 text-[15px] gap-2', lg: 'h-12 px-6 text-base gap-2.5' }

/** Button, or a router link styled as one when `to` is given. */
export function Button({ variant = 'primary', size = 'md', to, href, loading, className, children, icon: Icon, ...props }) {
  const classes = cx(
    'inline-flex shrink-0 items-center justify-center rounded-[var(--radius-control)] transition-[background-color,box-shadow,border-color,color,transform] duration-200 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45',
    BUTTON[variant],
    SIZE[size],
    className,
  )
  const content = (
    <>
      {loading ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : Icon ? <Icon className="size-4" aria-hidden /> : null}
      {children}
    </>
  )
  if (to) return <Link to={to} className={classes} {...props}>{content}</Link>
  if (href) return <a href={href} className={classes} {...props}>{content}</a>
  return (
    <button type="button" className={classes} disabled={loading || props.disabled} {...props}>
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
          <motion.p key="e" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-1.5 text-sm text-attack" role="alert">{error}</motion.p>
        ) : hint ? (
          <p className="mt-1.5 text-sm text-faint">{hint}</p>
        ) : null}
      </AnimatePresence>
    </div>
  )
}

/** Quiet loading state: a scanning team-coloured bar instead of a big spinner. */
export function Spinner({ label = 'Loading' }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-24 text-mute" role="status">
      <div className="relative h-[3px] w-40 overflow-hidden rounded-full bg-line-soft" aria-hidden>
        <div className="absolute inset-y-0 w-1/3 animate-scan rounded-full bg-[linear-gradient(90deg,var(--color-attack),var(--color-defend))]" />
      </div>
      <span className="text-sm">{label}…</span>
    </div>
  )
}

export function Skeleton({ className }) {
  return (
    <div className={cx('relative overflow-hidden rounded-[var(--radius-panel)] bg-panel/70', className)} aria-hidden>
      <div className="absolute inset-y-0 w-1/2 animate-scan bg-[linear-gradient(90deg,transparent,rgb(255_255_255/0.04),transparent)]" />
    </div>
  )
}

export function ErrorState({ error, onRetry, title = 'This page did not load' }) {
  const message = error?.response?.data?.message ?? (error?.code === 'ERR_NETWORK' ? 'The CipherHall server cannot be reached. Check that the API is running, then try again.' : 'The server returned an error.')
  return (
    <div className="panel mx-auto my-10 max-w-lg overflow-hidden text-center">
      <div className="h-[2px] bg-attack" aria-hidden />
      <div className="p-7">
        <h2 className="text-xl">{title}</h2>
        <p className="mt-2 text-mute">{Array.isArray(message) ? message[0] : message}</p>
        {onRetry && <Button variant="secondary" className="mt-5" onClick={onRetry}>Try again</Button>}
      </div>
    </div>
  )
}

export function EmptyState({ icon: Icon, title, children, action }) {
  return (
    <div className="flex flex-col items-center rounded-[var(--radius-panel)] border border-dashed border-line px-6 py-12 text-center">
      {Icon && (
        <span className="mb-4 flex size-12 items-center justify-center rounded-2xl border border-line-soft bg-raised/60">
          <Icon className="size-6 text-mute" aria-hidden />
        </span>
      )}
      <h3 className="text-lg">{title}</h3>
      {children && <p className="mt-1.5 max-w-md text-mute">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

const TONE = {
  neutral: 'border-line text-mute',
  signal: 'border-defend/40 text-defend-hi bg-defend/10',
  defend: 'border-defend/40 text-defend-hi bg-defend/10',
  attack: 'border-attack/40 text-attack-hi bg-attack/10',
  ice: 'border-ice/30 text-ice bg-ice/[0.07]',
  pass: 'border-pass/40 text-pass bg-pass/10',
  fail: 'border-attack/40 text-attack-hi bg-attack/10',
}
export function Badge({ tone = 'neutral', className, children }) {
  return <span className={cx('inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium', TONE[tone], className)}>{children}</span>
}

const STATUS_TONE = { DRAFT: 'neutral', PENDING_REVIEW: 'ice', PUBLISHED: 'pass', REJECTED: 'fail' }

/** Course workflow status: Draft, In review, Published, Changes requested. */
export function StatusBadge({ status }) {
  return <Badge tone={STATUS_TONE[status]}>{statusLabel[status]}</Badge>
}

export function ProgressBar({ value, className, tone = 'signal', label }) {
  const pct = Math.max(0, Math.min(100, Math.round(value)))
  return (
    <div className={cx('h-1.5 w-full overflow-hidden rounded-full bg-deep', className)} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <motion.div
        className={cx('h-full rounded-full', tone === 'pass' ? 'bg-pass' : 'bg-[linear-gradient(90deg,var(--color-defend-deep),var(--color-defend-hi))]')}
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
          <span key={i} className={cx('w-[3px] rounded-sm', i <= n ? (n === 3 ? 'bg-attack' : 'bg-defend') : 'bg-line')} style={{ height: 4 + i * 3 }} />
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
        <Star key={i} className={cx(size, i <= Math.round(v) ? 'fill-[#ffc65c] text-[#ffc65c]' : 'text-line')} aria-hidden />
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
      className={cx(size, 'inline-flex shrink-0 items-center justify-center rounded-full font-display text-sm font-semibold text-paper ring-1 ring-line', className)}
      style={{ background: 'linear-gradient(135deg, color-mix(in oklab, var(--color-attack) 45%, var(--color-raised)), color-mix(in oklab, var(--color-defend) 45%, var(--color-raised)))' }}
      aria-hidden
    >
      {initials(user?.fullName)}
    </span>
  )
}

/** Circular progress (used for the level ring): the arc fades from attack to defend. */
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
            <stop offset="0%" stopColor="var(--color-attack)" />
            <stop offset="100%" stopColor="var(--color-defend)" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-deep)" strokeWidth={stroke} />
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
            className={cx('panel relative max-h-[90vh] w-full overflow-y-auto p-6 outline-none sm:p-7', wide ? 'max-w-3xl' : 'max-w-lg')}
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.3, ease: EASE }}
          >
            {onClose && (
              <button onClick={onClose} className="absolute top-4 right-4 rounded-lg p-1.5 text-faint hover:bg-raised hover:text-paper" aria-label="Close">
                <X className="size-5" />
              </button>
            )}
            {title && <h2 className="mb-4 pr-8 text-xl">{title}</h2>}
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function PageHeader({ title, children, actions }) {
  return (
    <div className="mb-9 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[2.1rem] sm:text-[2.75rem]">{title}</h1>
        {children && <p className="mt-2.5 max-w-2xl text-[17px] text-mute">{children}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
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
            'relative flex items-center gap-2 px-4 py-3 text-[15px] whitespace-nowrap transition-colors',
            value === t.value ? 'text-paper' : 'text-mute hover:text-paper',
          )}
        >
          {t.icon && <t.icon className="size-4" aria-hidden />}
          {t.label}
          {t.count != null && <span className="rounded-full bg-raised px-2 text-xs text-mute">{t.count}</span>}
          {value === t.value && (
            <motion.span layoutId={`tab-${group}`} className="absolute inset-x-2 -bottom-px h-[2px] rounded-full bg-defend" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />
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
