import { AnimatePresence, motion, useScroll } from 'framer-motion'
import {
  ArrowUpRight,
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
import { homeOf } from '../lib/roles'
import { roleLabel, timeAgo } from '../lib/format'
import { Logo } from './brand'
import { useCommandPalette } from './CommandPalette'
import { FrameField } from './FrameField'
import { RewardLayer } from './RewardLayer'
import { Avatar, Badge, Button, EASE, Spinner, cx } from './ui'

const NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['STUDENT'] },
  { to: '/courses', label: 'Courses', icon: BookOpen },
  { to: '/certificates', label: 'Certificates', icon: Award, roles: ['STUDENT'] },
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
          className={cx('panel absolute right-0 z-40 mt-3 overflow-hidden shadow-[0_30px_80px_-24px_rgb(0_0_0/0.35)]', className)}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/** The visitor's own clock, set in the header like an instrument. */
function SystemClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(t)
  }, [])
  const offset = -now.getTimezoneOffset() / 60
  return (
    <div className="hidden h-full flex-col justify-center border-x border-[var(--rule)] px-5 text-xs leading-[1.45] tabular-nums xl:flex" aria-hidden>
      <span className="text-accent-hi">Local time</span>
      <span>{now.toLocaleTimeString('en-GB')}</span>
      <span className="text-accent-hi">UTC{offset >= 0 ? '+' : ''}{offset}</span>
    </div>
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
              className="absolute top-1.5 right-1.5 flex min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] leading-4 font-bold text-on-accent ring-2 ring-ink"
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
        {user.role === 'STUDENT' && (
          <Link to="/certificates" onClick={() => setOpen(false)} className={item}>
            <Award className="size-4 text-mute" /> My certificates
          </Link>
        )}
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
      <Search className="size-4 transition-colors group-hover:text-accent-hi" aria-hidden />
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
            className={cx('group relative flex items-center gap-3 rounded-[var(--radius-control)] px-3.5 py-3 text-[15px] transition-colors', active ? 'font-bold text-on-accent' : 'text-mute hover:text-paper')}
          >
            {active && (
              <motion.span layoutId={`nav-active-${id}`} className="absolute inset-0 rounded-[var(--radius-control)] bg-accent" transition={{ type: 'spring', stiffness: 420, damping: 36 }} />
            )}
            <Icon className={cx('relative size-[18px] transition-[color,transform] duration-300 group-hover:translate-x-0.5', !active && 'group-hover:text-accent-hi')} aria-hidden />
            <span className="relative">{label}</span>
          </NavLink>
        )
      })}
    </nav>
  )
}

const FOOTER = [
  ['Learn', [['Courses', '/courses'], ['Leaderboard', '/leaderboard'], ['Verify a certificate', '/verify']]],
  ['Account', [['Sign in', '/login'], ['Create account', '/register'], ['Forgot password', '/forgot-password']]],
]

function Footer() {
  const link = 'text-mute transition-colors hover:text-accent-hi'
  return (
    <footer className="no-print relative border-t border-accent bg-ink">
      <div className="mx-auto grid max-w-[88rem] gap-10 px-5 py-12 text-sm sm:grid-cols-2 sm:px-8 lg:grid-cols-[1.4fr_1fr_1fr_1fr] lg:px-12">
        <div>
          <Logo />
          <p className="mt-5 max-w-xs text-mute">Free, hands-on cybersecurity courses that teach both sides: the attack and the fix.</p>
        </div>
        {FOOTER.map(([title, links]) => (
          <nav key={title} aria-label={title}>
            <p className="mb-3 font-semibold uppercase">{title}</p>
            <ul className="space-y-1.5">{links.map(([label, to]) => <li key={to}><Link to={to} className={link}>{label}</Link></li>)}</ul>
          </nav>
        ))}
        <div>
          <p className="mb-3 font-semibold uppercase">Project</p>
          <ul className="space-y-1.5">
            <li><a href="https://github.com/muhammmad-ahmed-dev/Cipher_Hall" className={link} target="_blank" rel="noreferrer">Source code</a></li>
            <li><a href={`${API_URL}/docs`} className={link} target="_blank" rel="noreferrer">API documentation</a></li>
            <li className="text-faint">Air University, Islamabad</li>
          </ul>
        </div>
      </div>
      <div className="end-strip" aria-hidden><i /><span>&gt; Ready for lesson one_</span><i /></div>
    </footer>
  )
}

const GUEST_NAV = [
  { to: '/courses', label: 'Courses' },
  { to: '/leaderboard', label: 'Leaderboard' },
  { to: '/verify', label: 'Verify' },
]

/** Signed-out navigation, parted by plus signs. */
function GuestNav() {
  return (
    <nav className="hidden items-center gap-4 text-sm uppercase lg:flex" aria-label="Main">
      {GUEST_NAV.map(({ to, label }, i) => (
        <span key={to} className="flex items-center gap-4">
          {i > 0 && <span className="text-accent" aria-hidden>+</span>}
          <NavLink to={to} className={({ isActive }) => cx('py-2 transition-colors', isActive ? 'text-accent-hi' : 'hover:text-accent-hi')}>{label}</NavLink>
        </span>
      ))}
    </nav>
  )
}

/** The lesson player keeps one key for all lessons so the outline and tutor stay mounted between lessons. */
const pageKey = (pathname) => (pathname.startsWith('/learn/') ? '/learn' : pathname)

/** Black slats with a red edge that close over the old page and open on the new one. */
function Shutter() {
  return <div className="shutter no-print" aria-hidden>{[0, 1, 2, 3, 4, 5].map((i) => <i key={i} style={{ animationDelay: `${i * 0.035}s` }} />)}</div>
}

/** A thin red line along the header that shows how far down the page you are. */
function ScrollLine() {
  const { scrollYProgress } = useScroll()
  return <motion.span className="absolute inset-x-0 -bottom-[2px] h-[3px] origin-left bg-accent" style={{ scaleX: scrollYProgress }} aria-hidden />
}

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
  // Counts moves between pages, so the shutter plays once for each and never on the first load.
  const here = pageKey(location.pathname)
  const [trip, setTrip] = useState({ here, n: 0 })
  if (trip.here !== here) setTrip({ here, n: trip.n + 1 })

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
      <FrameField path={shown} />
      {trip.n > 0 && <Shutter key={trip.n} />}
      <a href="#main" className="sr-only z-50 rounded bg-accent px-3 py-2 text-on-accent focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Skip to content
      </a>
      <header
        className="no-print sticky top-0 z-30 border-b border-accent/70 bg-ink"
      >
        <div className="flex h-16 items-center gap-2 px-3 min-[360px]:px-4 sm:gap-5 sm:px-6 lg:px-8">
          {user && !immersive && (
            <button onClick={() => setDrawer(true)} className="-ml-1.5 flex size-11 items-center justify-center rounded-full text-mute hover:text-paper lg:hidden" aria-label="Open menu">
              <Menu className="size-5" />
            </button>
          )}
          <Logo to={user ? homeOf(user) : '/'} />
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
              <div className="ml-auto flex h-full items-center gap-1 sm:gap-4">
                <SystemClock />
                <Button variant="ghost" to="/login" className="px-3">Sign in</Button>
                <Button to="/register" className="max-sm:hidden">Start learning<ArrowUpRight className="ml-3 size-5" aria-hidden /></Button>
                <button aria-label="Toggle navigation" aria-expanded={drawer} onClick={() => setDrawer(!drawer)} className="flex size-11 items-center justify-center rounded-full text-paper hover:bg-raised/60 lg:hidden">
                  {drawer ? <X size={21} /> : <Menu size={21} />}
                </button>
              </div>
            </>
          )}
        </div>
        <ScrollLine />
        <AnimatePresence>
          {!user && drawer && (
            <motion.nav
              aria-label="Mobile navigation"
              className="absolute inset-x-0 top-full h-[calc(100dvh-4rem)] overflow-y-auto bg-ink px-5 pt-6 lg:hidden"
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
          <aside className="no-print sticky top-16 hidden h-[calc(100dvh-4rem)] w-64 shrink-0 flex-col pt-4 after:absolute after:inset-y-0 after:right-0 after:w-px after:bg-line lg:flex bg-ink/75">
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
                  <Logo to={homeOf(user)} />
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
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0, transition: { duration: 0.45, ease: EASE }, transitionEnd: { transform: 'none' } }}
              exit={{ opacity: 0, transition: { duration: 0.12, delay: 0.26 } }}
            >
              <Suspense fallback={<Spinner />}>
                {location.pathname === '/' || location.pathname.startsWith('/learn/') ? (
                  outlet
                ) : (
                  <div className="mx-auto w-full max-w-[88rem] px-4 pt-10 pb-16 sm:px-8 lg:px-12">{outlet}</div>
                )}
              </Suspense>
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
      {(!user || landing) && !immersive && <Footer />}
      {user && <RewardLayer />}
    </div>
  )
}
