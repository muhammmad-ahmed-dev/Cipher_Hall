import { AnimatePresence, motion, useMotionValueEvent, useScroll } from 'framer-motion'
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
import { setDotScene } from '../lib/dotScene'
import { Logo } from './brand'
import { DotField } from './DotField'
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
          initial={{ opacity: 0, y: -10, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -4, scale: 0.98 }}
          transition={{ duration: 0.24, ease: EASE }}
          style={{ transformOrigin: 'top right' }}
          className={cx('panel absolute right-0 z-40 mt-3 overflow-hidden shadow-[0_30px_80px_-20px_#000]', className)}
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
        className={cx('relative flex size-11 items-center justify-center rounded-full text-mute transition-colors hover:bg-raised/70 hover:text-paper', open && 'bg-raised text-accent-hi')}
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
              className="absolute top-1.5 right-1.5 flex min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] leading-4 font-bold text-deep ring-2 ring-ink"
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
            <button onClick={readAll} className="flex items-center gap-1 text-sm text-accent-hi hover:text-paper">
              <CheckCheck className="size-4" /> Mark all as read
            </button>
          )}
        </div>
        <ul className="max-h-96 overflow-y-auto">
          {data.items.length === 0 && <li className="px-4 py-8 text-center text-sm text-mute">You are all caught up.</li>}
          {data.items.map((n) => (
            <li key={n.id}>
              <button onClick={() => openItem(n)} className="flex w-full gap-3 px-4 py-3 text-left transition-colors hover:bg-raised/70">
                <span className={cx('mt-2 size-2 shrink-0 rounded-full', n.isRead ? 'bg-transparent' : 'bg-accent shadow-[0_0_10px_var(--accent)]')} aria-hidden />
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
    <Link to="/dashboard" className="hidden items-center gap-3 rounded-full bg-panel/70 py-1 pr-4 pl-1 ring-1 ring-line-soft transition-shadow ring-inset hover:ring-accent/50 sm:flex" title={`${user.xp} XP`}>
      <span className="icon-disc size-9 font-display text-sm font-semibold text-paper!">{user.level}</span>
      <span className="flex flex-col">
        <span className="text-xs leading-tight font-medium text-paper">{user.rank}</span>
        <span className="mt-1 h-[3px] w-20 overflow-hidden rounded-full bg-line-soft">
          <motion.span className="block h-full rounded-full bg-accent" initial={false} animate={{ width: `${Math.round(user.progress * 100)}%` }} transition={{ duration: 0.8, ease: EASE }} />
        </span>
      </span>
      {user.currentStreak > 0 && (
        <span className="flex items-center gap-1 text-sm font-medium text-accent-hi" title={`${user.currentStreak}-day streak`}>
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
      className={cx('group flex h-11 w-full max-w-md items-center gap-3 rounded-full bg-deep/60 px-4 text-left text-[15px] text-faint ring-1 ring-line-soft transition-[color,box-shadow] ring-inset hover:text-mute hover:ring-accent/45', className)}
      aria-label="Search courses (Ctrl+K)"
    >
      <Search className="size-4 transition-colors group-hover:text-accent" aria-hidden />
      <span className="flex-1 truncate">Search courses</span>
      <span className="kbd md:max-lg:hidden">{isMac ? '⌘' : 'Ctrl'}</span>
      <span className="kbd md:max-lg:hidden">K</span>
    </button>
  )
}

function SideNav({ onNavigate, id }) {
  const { user } = useAuth()
  const { pathname } = useLocation()
  return (
    <nav aria-label="Main" className="flex flex-col gap-1 p-4">
      {NAV.filter((n) => !n.roles || n.roles.includes(user.role)).map(({ to, label, icon: Icon }) => {
        const active = pathname === to || pathname.startsWith(`${to}/`)
        return (
          <NavLink
            key={to}
            to={to}
            onClick={onNavigate}
            className={cx('group relative flex items-center gap-3 rounded-[var(--radius-control)] px-3.5 py-3 text-[15px] transition-colors', active ? 'font-medium text-paper' : 'text-mute hover:text-paper')}
          >
            {active && (
              <motion.span layoutId={`nav-active-${id}`} className="absolute inset-0 rounded-[var(--radius-control)] bg-[linear-gradient(90deg,color-mix(in_oklab,var(--accent)_20%,transparent),color-mix(in_oklab,var(--accent)_3%,transparent))]" transition={{ type: 'spring', stiffness: 420, damping: 36 }}>
                <span className="absolute inset-y-2.5 left-0 w-[2px] rounded-full bg-accent shadow-[0_0_14px_1px_var(--accent)]" />
              </motion.span>
            )}
            <Icon className={cx('relative size-[18px] transition-[color,transform] duration-300 group-hover:translate-x-0.5', active ? 'text-accent' : 'group-hover:text-accent-hi')} aria-hidden />
            <span className="relative">{label}</span>
          </NavLink>
        )
      })}
    </nav>
  )
}

function Footer() {
  const link = 'transition-colors hover:text-accent-hi'
  return (
    <footer className="no-print relative mt-10">
      <div className="team-rule" aria-hidden />
      <div className="mx-auto flex max-w-[84rem] flex-col gap-8 px-5 py-12 text-[15px] text-mute sm:px-8 lg:flex-row lg:items-center lg:justify-between lg:px-12">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <Logo />
          <span className="text-faint">Learn both sides of security.</span>
        </div>
        <nav className="flex flex-wrap gap-x-8 gap-y-3" aria-label="Footer">
          <Link to="/courses" className={link}>Courses</Link>
          <Link to="/leaderboard" className={link}>Leaderboard</Link>
          <Link to="/verify" className={link}>Verify a certificate</Link>
          <a href={`${API_URL}/docs`} className={link} target="_blank" rel="noreferrer">API documentation</a>
        </nav>
      </div>
    </footer>
  )
}

const GUEST_NAV = [
  { to: '/courses', label: 'Courses' },
  { to: '/leaderboard', label: 'Leaderboard' },
  { to: '/verify', label: 'Verify a certificate' },
]

/** Signed-out navigation: a floating capsule whose light slides to the current page. */
function GuestNav() {
  const { pathname } = useLocation()
  return (
    <nav className="hidden items-center rounded-full bg-panel/55 p-1 ring-1 ring-line-soft ring-inset lg:flex" aria-label="Main">
      {GUEST_NAV.map(({ to, label }) => {
        const active = pathname === to || pathname.startsWith(`${to}/`)
        return (
          <NavLink key={to} to={to} className={cx('relative rounded-full px-5 py-2 text-[15px] transition-colors', active ? 'text-paper' : 'text-mute hover:text-paper')}>
            {active && (
              <motion.span layoutId="guest-nav" className="absolute inset-0 rounded-full bg-accent/12 ring-1 ring-accent/50 ring-inset" transition={{ type: 'spring', stiffness: 420, damping: 36 }}>
                <span className="absolute inset-x-5 -bottom-px h-px bg-[linear-gradient(90deg,transparent,var(--accent),transparent)] shadow-[0_0_12px_1px_var(--accent)]" />
              </motion.span>
            )}
            <span className="relative">{label}</span>
          </NavLink>
        )
      })}
    </nav>
  )
}

/** Which 3D dot object each page shows, and where. */
function sceneFor(path) {
  // App pages keep their object in the top-right corner, partly off screen, so it never sits under text.
  const corner = { x: 0.93, y: 0.7, scale: 0.56, opacity: 0.32 }
  // Lessons are for reading: the dots step aside completely.
  if (path.startsWith('/learn/')) return { ...corner, shape: 'cloud', opacity: 0 }
  if (path.startsWith('/dashboard')) return { ...corner, shape: 'globe' }
  if (path.startsWith('/courses/')) return { ...corner, shape: 'chip' }
  if (path.startsWith('/courses')) return { ...corner, shape: 'helix' }
  if (path.startsWith('/leaderboard')) return { ...corner, shape: 'shield' }
  if (path.startsWith('/verify') || path.startsWith('/certificates') || path.startsWith('/profile')) return { ...corner, shape: 'fingerprint' }
  if (path.startsWith('/studio')) return { ...corner, shape: 'code', scale: 0.5 }
  if (path.startsWith('/admin')) return { ...corner, shape: 'chip' }
  return { shape: 'code', x: 0, y: 0.35, scale: 0.7, opacity: 0.6 }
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
  const [scrolled, setScrolled] = useState(false)
  const { scrollY } = useScroll()
  useMotionValueEvent(scrollY, 'change', (y) => setScrolled(y > 24))

  // The dots start flying to the next page's object as soon as a link is followed.
  useEffect(() => {
    // The landing and sign-in pages place their own objects.
    if (!['/', '/login', '/register'].includes(location.pathname)) setDotScene(sceneFor(location.pathname))
  }, [location.pathname])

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
      <div className="ambient" aria-hidden />
      <DotField />
      <a href="#main" className="sr-only z-50 rounded bg-accent px-3 py-2 text-deep focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Skip to content
      </a>
      <header
        className={cx(
          'no-print sticky top-0 z-30 border-b transition-[background-color,border-color,backdrop-filter] duration-500',
          scrolled || drawer || immersive ? 'border-line-soft bg-ink/80 backdrop-blur-xl' : 'border-transparent bg-transparent',
        )}
      >
        <div className={cx('flex h-16 items-center gap-2 px-3 min-[360px]:px-4 sm:gap-4 sm:px-6', !user && 'mx-auto max-w-[84rem] lg:grid lg:grid-cols-[1fr_auto_1fr] lg:px-12')}>
          {user && !immersive && (
            <button onClick={() => setDrawer(true)} className="-ml-1.5 flex size-11 items-center justify-center rounded-full text-mute hover:text-paper lg:hidden" aria-label="Open menu">
              <Menu className="size-5" />
            </button>
          )}
          <Logo to={user ? '/dashboard' : '/'} />
          {user ? (
            <>
              <div className="flex flex-1 justify-center"><SearchTrigger className="hidden md:flex" /></div>
              <div className="flex items-center gap-1.5 sm:gap-2.5">
                {user.role === 'STUDENT' && <XpChip user={user} />}
                <NotificationBell />
                <AccountMenu />
              </div>
            </>
          ) : (
            <>
              <GuestNav />
              <div className="ml-auto flex items-center gap-0.5 sm:gap-2">
                <Button variant="ghost" to="/login" className="px-3 sm:px-5">Sign in</Button>
                <Button variant="secondary" to="/register" className="max-sm:hidden">Create account</Button>
                <button aria-label="Toggle navigation" aria-expanded={drawer} onClick={() => setDrawer(!drawer)} className="flex size-11 items-center justify-center rounded-full text-paper hover:bg-raised/60 lg:hidden">
                  {drawer ? <X size={21} /> : <Menu size={21} />}
                </button>
              </div>
            </>
          )}
        </div>
        <AnimatePresence>
          {!user && drawer && (
            <motion.nav
              aria-label="Mobile navigation"
              className="absolute inset-x-0 top-full h-[calc(100dvh-4rem)] overflow-y-auto bg-ink/97 px-5 pt-6 lg:hidden"
              initial={{ opacity: 0, clipPath: 'inset(0 0 100% 0)' }}
              animate={{ opacity: 1, clipPath: 'inset(0 0 0% 0)' }}
              exit={{ opacity: 0, clipPath: 'inset(0 0 100% 0)' }}
              transition={{ duration: 0.45, ease: EASE }}
              onClick={() => setDrawer(false)}
            >
              {GUEST_NAV.map(({ to, label }, i) => (
                <motion.div key={to} initial={{ opacity: 0, x: -18 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 + i * 0.06, duration: 0.45, ease: EASE }}>
                  <NavLink to={to} className={({ isActive }) => cx('block border-b border-line-soft py-5 font-display text-2xl', isActive ? 'text-accent-hi' : 'text-paper')}>{label}</NavLink>
                </motion.div>
              ))}
              <Button to="/register" size="lg" className="mt-8 w-full">Create account</Button>
            </motion.nav>
          )}
        </AnimatePresence>
      </header>

      <div className="flex flex-1">
        {showRail && (
          <aside className="no-print sticky top-16 hidden h-[calc(100dvh-4rem)] w-64 shrink-0 flex-col pt-4 after:absolute after:inset-y-0 after:right-0 after:w-px after:bg-[linear-gradient(transparent,var(--color-line)_20%,transparent_85%)] lg:flex">
            <SideNav id="rail" />
          </aside>
        )}
        <AnimatePresence>
          {user && drawer && (
            <motion.div
              className="fixed inset-0 z-40 bg-deep/75 backdrop-blur-sm lg:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onMouseDown={() => setDrawer(false)}
            >
              <motion.aside
                className="h-full w-[min(20rem,86vw)] border-r border-accent/25 bg-ink"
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
        <main id="main" className="relative min-w-0 flex-1 overflow-x-clip">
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
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0, transition: { duration: 0.55, ease: EASE }, transitionEnd: { transform: 'none' } }}
              exit={{ opacity: 0, y: -10, transition: { duration: 0.2, ease: 'easeIn' } }}
            >
              <Suspense fallback={<Spinner />}>
                {location.pathname === '/' || location.pathname.startsWith('/learn/') ? (
                  outlet
                ) : (
                  <div className="mx-auto w-full max-w-[84rem] px-4 pt-10 pb-16 sm:px-8 lg:px-12">{outlet}</div>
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
