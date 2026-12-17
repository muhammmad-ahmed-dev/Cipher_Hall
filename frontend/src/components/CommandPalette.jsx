import { AnimatePresence, motion } from 'framer-motion'
import { Award, BookOpen, CornerDownLeft, LayoutDashboard, LogIn, PenSquare, Search, ShieldCheck, Trophy, UserCog } from 'lucide-react'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { api } from '../lib/api'
import { levelLabel } from '../lib/format'
import { iconFor } from './brand'
import { EASE, cx } from './ui'

const PAGES = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['STUDENT'] },
  { to: '/courses', label: 'Browse all courses', icon: BookOpen },
  { to: '/certificates', label: 'My certificates', icon: Award, roles: ['STUDENT'] },
  { to: '/leaderboard', label: 'Leaderboard', icon: Trophy },
  { to: '/verify', label: 'Verify a certificate', icon: ShieldCheck },
  { to: '/profile', label: 'Profile and password', icon: UserCog, auth: true },
  { to: '/studio', label: 'Instructor studio', icon: PenSquare, roles: ['INSTRUCTOR', 'ADMIN'] },
  { to: '/admin', label: 'Admin console', icon: ShieldCheck, roles: ['ADMIN'] },
  { to: '/login', label: 'Sign in', icon: LogIn, guest: true },
]

const PaletteContext = createContext(() => {})
// eslint-disable-next-line react-refresh/only-export-components
export const useCommandPalette = () => useContext(PaletteContext)

/** Ctrl+K (or Cmd+K) anywhere: jump to a page or search courses by title, topic or tag. */
export function CommandPaletteProvider({ children }) {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setOpen((o) => !o)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])
  const show = useCallback(() => setOpen(true), [])
  return (
    <PaletteContext.Provider value={show}>
      {children}
      <AnimatePresence>{open && <Palette onClose={() => setOpen(false)} />}</AnimatePresence>
    </PaletteContext.Provider>
  )
}

function Palette({ onClose }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [courses, setCourses] = useState([])
  const [loading, setLoading] = useState(true)
  const [active, setActive] = useState(0)
  const input = useRef(null)
  const list = useRef(null)

  useEffect(() => {
    const prev = document.activeElement
    input.current?.focus()
    return () => prev?.focus?.()
  }, [])

  // Debounced course search; an empty query shows the most popular courses.
  useEffect(() => {
    let live = true
    const t = setTimeout(() => {
      api
        .get('/courses', { params: { search: q.trim() || undefined, sort: 'popular', limit: 6 } })
        .then((r) => live && setCourses(r.data.items))
        .catch(() => live && setCourses([]))
        .finally(() => live && setLoading(false))
    }, 160)
    return () => {
      live = false
      clearTimeout(t)
    }
  }, [q])

  const items = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const pages = PAGES.filter((p) => (p.roles ? user && p.roles.includes(user.role) : p.auth ? user : p.guest ? !user : true)).filter((p) => !needle || p.label.toLowerCase().includes(needle))
    return [
      ...pages.map((p) => ({ kind: 'page', id: p.to, to: p.to, label: p.label, icon: p.icon })),
      ...courses.map((c) => ({ kind: 'course', id: c.id, to: `/courses/${c.slug}`, label: c.title, icon: iconFor(c.category?.icon), meta: `${c.category?.name}, ${levelLabel[c.level]?.toLowerCase()}` })),
      ...(needle ? [{ kind: 'search', id: 'search', to: `/courses?search=${encodeURIComponent(q.trim())}`, label: `See every course matching "${q.trim()}"`, icon: Search }] : []),
    ]
  }, [q, courses, user])

  useEffect(() => {
    list.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active])

  const go = (item) => {
    if (!item) return
    onClose()
    navigate(item.to)
  }
  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((a) => Math.min(items.length - 1, a + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(0, a - 1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      go(items[active])
    } else if (e.key === 'Escape') {
      onClose()
    }
  }

  const firstCourse = items.findIndex((i) => i.kind === 'course')

  return (
    <motion.div
      className="fixed inset-0 z-[70] flex items-start justify-center bg-deep/80 px-4 pt-[12vh] backdrop-blur-md"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label="Search CipherHall"
        className="panel w-full max-w-xl overflow-hidden shadow-[0_0_110px_-30px_var(--accent)]"
        initial={{ opacity: 0, y: -12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -8, scale: 0.98 }}
        transition={{ duration: 0.22, ease: EASE }}
      >
        <div className="flex items-center gap-3 border-b border-line-soft px-4">
          <Search className="size-5 shrink-0 text-mute" aria-hidden />
          <input
            ref={input}
            value={q}
            onChange={(e) => {
              setQ(e.target.value)
              setActive(0)
              setLoading(true)
            }}
            onKeyDown={onKeyDown}
            placeholder="Search courses or jump to a page"
            aria-label="Search courses or jump to a page"
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-list"
            aria-activedescendant={items[active] ? `palette-${active}` : undefined}
            className="h-16 min-w-0 flex-1 bg-transparent text-[16px] text-paper placeholder:text-faint focus:outline-none"
          />
          <span className="kbd">Esc</span>
        </div>
        <div className="relative h-[2px] overflow-hidden" aria-hidden>
          {loading && <div className="absolute inset-y-0 w-1/3 animate-scan bg-[linear-gradient(90deg,transparent,var(--accent))]" />}
        </div>
        <ul ref={list} id="palette-list" role="listbox" className="max-h-[min(26rem,60vh)] overflow-y-auto p-2">
          {items.map((item, i) => {
            const Icon = item.icon
            return (
              <li key={`${item.kind}-${item.id}`}>
                {i === firstCourse && <p className="px-3 pt-3 pb-1.5 text-xs font-medium text-faint">{q.trim() ? 'Courses' : 'Popular courses'}</p>}
                <button
                  id={`palette-${i}`}
                  data-index={i}
                  role="option"
                  aria-selected={i === active}
                  onMouseMove={() => setActive(i)}
                  onClick={() => go(item)}
                  className={cx('relative flex w-full items-center gap-3 rounded-[var(--radius-control)] px-3 py-2.5 text-left', i === active ? 'text-paper' : 'text-mute')}
                >
                  {i === active && <motion.span layoutId="palette-active" className="absolute inset-0 rounded-[var(--radius-control)] bg-[linear-gradient(90deg,color-mix(in_oklab,var(--accent)_20%,transparent),color-mix(in_oklab,var(--accent)_4%,transparent))]" transition={{ type: 'spring', stiffness: 600, damping: 45 }} />}
                  <Icon className={cx('relative size-4 shrink-0', i === active && 'text-accent-hi')} aria-hidden />
                  <span className="relative min-w-0 flex-1">
                    <span className="block truncate text-[15px]">{item.label}</span>
                    {item.meta && <span className="block truncate text-xs text-faint">{item.meta}</span>}
                  </span>
                  {i === active && <CornerDownLeft className="relative size-4 shrink-0 text-faint" aria-hidden />}
                </button>
              </li>
            )
          })}
          {!loading && items.length === 0 && <li className="px-3 py-8 text-center text-sm text-mute">Nothing matches. Try a topic such as "phishing" or "SQL".</li>}
        </ul>
        <div className="flex items-center gap-4 border-t border-line-soft px-4 py-2.5 text-xs text-faint">
          <span className="flex items-center gap-1.5"><span className="kbd">↑</span><span className="kbd">↓</span>to move</span>
          <span className="flex items-center gap-1.5"><span className="kbd">Enter</span>to open</span>
        </div>
      </motion.div>
    </motion.div>
  )
}
