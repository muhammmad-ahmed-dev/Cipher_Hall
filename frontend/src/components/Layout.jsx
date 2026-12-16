import { AnimatePresence, motion } from 'framer-motion'
import {
  Award,
  Bell,
  BookOpen,
  CheckCheck,
  Flame,
  LayoutDashboard,
  LogOut,
  Menu,
  PenSquare,
  Search,
  ShieldCheck,
  Trophy,
  UserCog,
  X,
} from 'lucide-react'
import { Suspense, useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate, useOutlet } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { api, API_URL } from '../lib/api'
import { roleLabel, timeAgo } from '../lib/format'
import { Logo } from './brand'
import { useCommandPalette } from './CommandPalette'
import { RewardLayer } from './RewardLayer'
import { Avatar, Badge, Button, EASE, Spinner, cx } from './ui'

const NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/courses', label: 'Courses', icon: BookOpen },
  { to: '/certificates', label: 'Certificates', icon: Award },
  { to: '/leaderboard', label: 'Leaderboard', icon: Trophy },
  { to: '/studio', label: 'Instructor studio', icon: PenSquare, roles: ['INSTRUCTOR', 'ADMIN'] },
  { to: '/admin', label: 'Admin console', icon: ShieldCheck, roles: ['ADMIN'] },
]

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

function useOutsideClose(open, setOpen) {
  const ref = useRef(null)
  useEffect(() => {
    if (!open) return
    const onDown = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false)
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open, setOpen])
  return ref
}

/** Dropdown panel that drops in from its trigger. */
function Popover({ open, className, children }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, y: -6, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -4, scale: 0.98 }}
          transition={{ duration: 0.18, ease: EASE }}
          style={{ transformOrigin: 'top right' }}
          className={cx('panel absolute right-0 z-40 mt-2 overflow-hidden', className)}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function NotificationBell() {
  const [open, setOpen] = useState(false)
  const [data, setData] = useState({ items: [], unread: 0 })
  const ref = useOutsideClose(open, setOpen)
  const navigate = useNavigate()

  const load = () => api.get('/notifications').then((r) => setData(r.data)).catch(() => {})
  useEffect(() => {
    load()
    const t = setInterval(load, 60_000)
    return () => clearInterval(t)
  }, [])

  const openItem = async (n) => {
    setOpen(false)
    if (!n.isRead) {
      setData((d) => ({ unread: Math.max(0, d.unread - 1), items: d.items.map((x) => (x.id === n.id ? { ...x, isRead: true } : x)) }))
      api.patch(`/notifications/${n.id}/read`).catch(() => {})
    }
    if (n.link) navigate(n.link)
  }
  const readAll = async () => {
    await api.post('/notifications/read-all')
    setData((d) => ({ unread: 0, items: d.items.map((x) => ({ ...x, isRead: true })) }))
  }

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => {
          setOpen((o) => !o)
          load()
        }}
        className={cx('relative flex size-10 items-center justify-center rounded-xl text-mute transition-colors hover:bg-raised hover:text-paper', open && 'bg-raised text-paper')}
        aria-label={`Notifications, ${data.unread} unread`}
        aria-expanded={open}
      >
        <Bell className="size-[19px]" />
        <AnimatePresence>
          {data.unread > 0 && (
            <motion.span
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0 }}
              className="absolute top-1.5 right-1.5 flex min-w-4 items-center justify-center rounded-full bg-attack px-1 text-[10px] font-bold text-deep ring-2 ring-ink"
            >
              {data.unread > 9 ? '9+' : data.unread}
            </motion.span>
          )}
        </AnimatePresence>
      </button>
      <Popover open={open} className="w-[min(24rem,calc(100vw-2rem))]">
        <div className="flex items-center justify-between border-b border-line-soft px-4 py-3">
          <h2 className="text-base">Notifications</h2>
          {data.unread > 0 && (
            <button onClick={readAll} className="flex items-center gap-1 text-sm text-defend-hi hover:text-paper">
              <CheckCheck className="size-4" /> Mark all as read
            </button>
          )}
        </div>
        <ul className="max-h-96 overflow-y-auto">
          {data.items.length === 0 && <li className="px-4 py-8 text-center text-sm text-mute">You are all caught up.</li>}
          {data.items.map((n) => (
            <li key={n.id}>
              <button onClick={() => openItem(n)} className="flex w-full gap-3 px-4 py-3 text-left transition-colors hover:bg-raised/70">
                <span className={cx('mt-2 size-2 shrink-0 rounded-full', n.isRead ? 'bg-transparent' : 'bg-defend')} aria-hidden />
                <span className="min-w-0">
                  <span className={cx('block text-sm', n.isRead ? 'text-mute' : 'font-medium text-paper')}>{n.title}</span>
                  <span className="mt-0.5 block text-sm text-mute">{n.message}</span>
                  <span className="mt-1 block text-xs text-faint">{timeAgo(n.createdAt)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </Popover>
    </div>
  )
}

function AccountMenu() {
  const { user, logout } = useAuth()
  const [open, setOpen] = useState(false)
  const ref = useOutsideClose(open, setOpen)
  const item = 'flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm transition-colors hover:bg-raised/70'
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((o) => !o)} className="flex items-center rounded-full transition-transform active:scale-95" aria-label="Account menu" aria-expanded={open}>
        <Avatar user={user} />
      </button>
      <Popover open={open} className="w-64 py-1">
        <div className="border-b border-line-soft px-4 py-3">
          <p className="truncate font-medium">{user.fullName}</p>
          <p className="truncate text-sm text-mute">{user.email}</p>
          <Badge tone="defend" className="mt-2">{roleLabel[user.role]}</Badge>
        </div>
        <Link to="/profile" onClick={() => setOpen(false)} className={item}>
          <UserCog className="size-4 text-mute" /> Profile and password
        </Link>
        <Link to="/certificates" onClick={() => setOpen(false)} className={item}>
          <Award className="size-4 text-mute" /> My certificates
        </Link>
        <button onClick={logout} className={item}>
          <LogOut className="size-4 text-mute" /> Sign out
        </button>
      </Popover>
    </div>
  )
}

function XpChip({ user }) {
  return (
    <Link to="/dashboard" className="hidden items-center gap-3 rounded-xl border border-line-soft bg-panel/60 py-1 pr-3.5 pl-1 transition-colors hover:border-line sm:flex" title={`${user.xp} XP`}>
      <span className="flex size-8 items-center justify-center rounded-lg bg-[linear-gradient(135deg,var(--color-attack),var(--color-defend))] font-display text-sm font-bold text-deep">{user.level}</span>
      <span className="flex flex-col">
        <span className="text-xs leading-tight font-medium text-paper">{user.rank}</span>
        <span className="mt-1 h-1 w-20 overflow-hidden rounded-full bg-deep">
          <motion.span className="block h-full rounded-full bg-defend" initial={false} animate={{ width: `${Math.round(user.progress * 100)}%` }} transition={{ duration: 0.8, ease: EASE }} />
        </span>
      </span>
      {user.currentStreak > 0 && (
        <span className="flex items-center gap-1 text-sm font-medium text-attack-hi" title={`${user.currentStreak}-day streak`}>
          <Flame className="size-4" aria-hidden />
          {user.currentStreak}
        </span>
      )}
    </Link>
  )
}

/** Looks like a search field; opens the Ctrl+K palette. */
function SearchTrigger({ className }) {
  const openPalette = useCommandPalette()
  return (
    <button
      onClick={openPalette}
      className={cx('flex h-10 w-full max-w-sm items-center gap-2.5 rounded-xl border border-line-soft bg-deep/60 px-3 text-left text-[15px] text-faint transition-colors hover:border-line hover:text-mute', className)}
      aria-label="Search courses (Ctrl+K)"
    >
      <Search className="size-4" aria-hidden />
      <span className="flex-1">Search courses</span>
      <span className="kbd">{isMac ? '⌘' : 'Ctrl'}</span>
      <span className="kbd">K</span>
    </button>
  )
}

function SideNav({ onNavigate, id }) {
  const { user } = useAuth()
  const { pathname } = useLocation()
  return (
    <nav aria-label="Main" className="flex flex-col gap-0.5 p-3">
      {NAV.filter((n) => !n.roles || n.roles.includes(user.role)).map(({ to, label, icon: Icon }) => {
        const active = pathname === to || pathname.startsWith(`${to}/`)
        return (
          <NavLink
            key={to}
            to={to}
            onClick={onNavigate}
            className={cx('relative flex items-center gap-3 rounded-[var(--radius-control)] px-3 py-2.5 text-[15px] transition-colors', active ? 'text-paper' : 'text-mute hover:text-paper')}
          >
            {active && (
              <motion.span layoutId={`nav-active-${id}`} className="absolute inset-0 rounded-[var(--radius-control)] border border-line-soft bg-raised" transition={{ type: 'spring', stiffness: 500, damping: 40 }}>
                <span className="absolute top-2.5 bottom-2.5 -left-3 w-[3px] rounded-r bg-defend" />
              </motion.span>
            )}
            <Icon className={cx('relative size-[18px]', active && 'text-defend-hi')} aria-hidden />
            <span className="relative">{label}</span>
          </NavLink>
        )
      })}
    </nav>
  )
}

function Footer() {
  return (
    <footer className="no-print border-t border-line-soft">
      <div className="team-rule opacity-60" aria-hidden />
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-9 text-sm text-mute sm:px-6 lg:px-10">
        <div className="flex items-center gap-3">
          <Logo />
          <span className="text-faint">Learn both sides of security.</span>
        </div>
        <nav className="flex flex-wrap gap-5" aria-label="Footer">
          <Link to="/courses" className="hover:text-paper">Courses</Link>
          <Link to="/leaderboard" className="hover:text-paper">Leaderboard</Link>
          <Link to="/verify" className="hover:text-paper">Verify a certificate</Link>
          <a href={`${API_URL}/docs`} className="hover:text-paper" target="_blank" rel="noreferrer">API documentation</a>
        </nav>
      </div>
    </footer>
  )
}

/** The lesson player keeps one key for all lessons so the outline and tutor stay mounted between lessons. */
const pageKey = (pathname) => (pathname.startsWith('/learn/') ? '/learn' : pathname)

/**
 * Page frame: top bar for everyone, a side rail once signed in (hidden in the lesson player and on the landing page).
 * Pages cross-fade: the old page leaves, the window scrolls to the top, then the new page enters. The frame itself
 * (rail on or off, footer) follows the page that is on screen, so nothing jumps while the old page is leaving.
 */
export function Layout() {
  const { user } = useAuth()
  const location = useLocation()
  const outlet = useOutlet()
  const [shown, setShown] = useState(location.pathname)
  const [drawer, setDrawer] = useState(false)

  // Same page key (e.g. one lesson to the next, or a query change): no exit animation, so update the frame now.
  useEffect(() => {
    setDrawer(false)
    if (pageKey(location.pathname) === pageKey(shown)) setShown(location.pathname)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname])

  const immersive = shown.startsWith('/learn/')
  const landing = shown === '/'
  const showRail = Boolean(user) && !immersive && !landing

  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only z-50 rounded bg-defend px-3 py-2 text-deep focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Skip to content
      </a>
      <header className="no-print sticky top-0 z-30 border-b border-line-soft bg-ink/75 backdrop-blur-xl backdrop-saturate-150">
        <div className="flex h-16 items-center gap-4 px-4 sm:px-6">
          {user && !immersive && (
            <button onClick={() => setDrawer(true)} className="rounded-lg p-1.5 text-mute hover:text-paper lg:hidden" aria-label="Open menu">
              <Menu className="size-5" />
            </button>
          )}
          <Logo to={user ? '/dashboard' : '/'} />
          <div className="flex flex-1 justify-center px-2">{user && <SearchTrigger className="hidden md:flex" />}</div>
          {user ? (
            <div className="flex items-center gap-1.5 sm:gap-2.5">
              {user.role === 'STUDENT' && <XpChip user={user} />}
              <NotificationBell />
              <AccountMenu />
            </div>
          ) : (
            <nav className="flex items-center gap-1 sm:gap-2" aria-label="Main">
              <NavLink to="/courses" className="hidden rounded-lg px-3 py-2 text-[15px] text-mute transition-colors hover:text-paper sm:block">Courses</NavLink>
              <NavLink to="/leaderboard" className="hidden rounded-lg px-3 py-2 text-[15px] text-mute transition-colors hover:text-paper md:block">Leaderboard</NavLink>
              <NavLink to="/verify" className="hidden rounded-lg px-3 py-2 text-[15px] text-mute transition-colors hover:text-paper lg:block">Verify a certificate</NavLink>
              <Button variant="ghost" to="/login">Sign in</Button>
              <Button to="/register" className="hidden sm:inline-flex">Create account</Button>
            </nav>
          )}
        </div>
      </header>

      <div className="flex flex-1">
        {showRail && (
          <aside className="no-print sticky top-16 hidden h-[calc(100dvh-4rem)] w-60 shrink-0 flex-col border-r border-line-soft lg:flex">
            <SideNav id="rail" />
          </aside>
        )}
        <AnimatePresence>
          {drawer && (
            <motion.div
              className="fixed inset-0 z-40 bg-deep/75 backdrop-blur-sm lg:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onMouseDown={() => setDrawer(false)}
            >
              <motion.aside
                className="h-full w-72 border-r border-line-soft bg-ink"
                initial={{ x: '-100%' }}
                animate={{ x: 0 }}
                exit={{ x: '-100%' }}
                transition={{ duration: 0.32, ease: EASE }}
                onMouseDown={(e) => e.stopPropagation()}
              >
                <div className="flex h-16 items-center justify-between border-b border-line-soft px-4">
                  <Logo to="/dashboard" />
                  <button onClick={() => setDrawer(false)} className="rounded-lg p-1.5 text-mute hover:text-paper" aria-label="Close menu">
                    <X className="size-5" />
                  </button>
                </div>
                <div className="p-3 pb-0"><SearchTrigger /></div>
                <SideNav id="drawer" onNavigate={() => setDrawer(false)} />
              </motion.aside>
            </motion.div>
          )}
        </AnimatePresence>
        <main id="main" className="min-w-0 flex-1">
          <AnimatePresence
            mode="wait"
            initial={false}
            onExitComplete={() => {
              window.scrollTo(0, 0)
              setShown(window.location.pathname)
            }}
          >
            <motion.div
              key={pageKey(location.pathname)}
              initial={{ opacity: 0, x: 40, filter: 'blur(8px)' }}
              animate={{ opacity: 1, x: 0, filter: 'blur(0px)', transition: { duration: 0.45, ease: EASE }, transitionEnd: { filter: 'none' } }}
              exit={{ opacity: 0, x: -28, filter: 'blur(6px)', transition: { duration: 0.18, ease: 'easeIn' } }}
            >
              <Suspense fallback={<Spinner />}>
                {location.pathname === '/' || location.pathname.startsWith('/learn/') ? (
                  outlet
                ) : (
                  <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-10 lg:py-10">{outlet}</div>
                )}
              </Suspense>
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
      {!user && !immersive && <Footer />}
      {user && <RewardLayer />}
    </div>
  )
}
