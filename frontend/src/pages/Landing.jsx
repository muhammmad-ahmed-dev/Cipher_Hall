import { AnimatePresence, animate, motion, useInView, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import Lenis from 'lenis'
import { ArrowRight, ArrowUpRight, BadgeCheck, BookOpen, Bot, Check, Crosshair, Flame, ListChecks, Lock, Minus, Plus, Search, ShieldCheck, TriangleAlert } from 'lucide-react'
import { Fragment, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { iconFor } from '../components/brand'
import { Mark, Pill, Up } from '../components/marks'
import { Avatar, Skeleton, cx } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { homeOf } from '../lib/roles'
import { formatNumber } from '../lib/format'
import { useApi, useDocumentTitle } from '../lib/hooks'

/*
 * The landing page alternates white, paper and ink sections with one yellow highlighter, and moves
 * only with the scroll: headings rise in, highlights sweep across, a statement fills word by word,
 * a timeline line fills, and charts draw themselves. Lenis smooths the scroll on this page only.
 */

const EASE = [0.16, 1, 0.3, 1]

/** Weighted, smooth scrolling for this page. Off under reduced motion; removed when the page leaves. */
function useSmoothScroll() {
  const reduce = useReducedMotion()
  useEffect(() => {
    if (reduce) return undefined
    const lenis = new Lenis({ lerp: 0.1, anchors: { offset: -72 } })
    let id = requestAnimationFrame(function frame(t) {
      lenis.raf(t)
      id = requestAnimationFrame(frame)
    })
    return () => {
      cancelAnimationFrame(id)
      lenis.destroy()
    }
  }, [reduce])
}

/** A number that counts up the first time it is seen. */
function CountUp({ value, format = formatNumber }) {
  const ref = useRef(null)
  const seen = useInView(ref, { once: true, amount: 0.6 })
  const reduce = useReducedMotion()
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!seen || reduce) return undefined
    const run = animate(0, value, { duration: 1.8, ease: EASE, onUpdate: (v) => setN(Math.round(v)) })
    return () => run.stop()
  }, [seen, value, reduce])
  return <span ref={ref} className="tabular-nums">{format(reduce ? value : n)}</span>
}

/** One word of the statement, brightening as the scroll passes its place in the sentence. */
function ScrollWord({ progress, range, children }) {
  const opacity = useTransform(progress, range, [0.14, 1])
  return <motion.span style={{ opacity }}>{children}</motion.span>
}

/** A statement whose words fill in from grey to ink as it is scrolled through. */
function ScrollText({ text }) {
  const ref = useRef(null)
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.85', 'end 0.5'] })
  const words = text.split(' ')
  return (
    <p ref={ref} className="lp-statement">
      {reduce ? text : words.map((w, i) => (
        <Fragment key={i}>
          <ScrollWord progress={scrollYProgress} range={[i / words.length, (i + 1) / words.length]}>{w}</ScrollWord>{' '}
        </Fragment>
      ))}
    </p>
  )
}

/** Three real lesson topics, each shown from both sides. */
const SCENARIOS = [
  {
    id: 'sqli',
    short: 'SQL injection',
    lesson: 'SQL Injection Attacks, lesson 4',
    attack: {
      code: [
        { t: 'comment', s: '// the input is glued into the query text' },
        { t: 'code', s: 'db.query("SELECT * FROM users WHERE name = \'" + name + "\'")' },
        { t: 'blank' },
        { t: 'comment', s: '// name = ' },
        { t: 'payload', s: "' OR '1'='1' --", inline: true },
      ],
      out: '2,481 rows returned: every account in the table',
      tutor: 'The quote closes the string early, and OR \'1\'=\'1\' is true for every row, so the WHERE clause stops filtering anything.',
    },
    defend: {
      code: [
        { t: 'comment', s: '// the query and the value travel separately' },
        { t: 'code', s: 'db.query("SELECT * FROM users WHERE name = $1", [name])' },
        { t: 'blank' },
        { t: 'comment', s: '// name = ' },
        { t: 'safe', s: "' OR '1'='1' --", inline: true },
      ],
      out: '0 rows returned: the input was only ever data',
      tutor: 'With a parameterized query the database never parses the value as SQL, so the quotes are just characters in a name.',
    },
  },
  {
    id: 'xss',
    short: 'XSS',
    lesson: 'Cross-Site Scripting (XSS), lesson 2',
    attack: {
      code: [
        { t: 'comment', s: '// a comment from another user is rendered as HTML' },
        { t: 'code', s: 'post.innerHTML = comment.body' },
        { t: 'blank' },
        { t: 'comment', s: '// comment.body = ' },
        { t: 'payload', s: '<img src=x onerror=steal(document.cookie)>', inline: true },
      ],
      out: 'onerror fired: the session cookie left the browser',
      tutor: 'innerHTML turns the text into real elements. The broken image fires onerror, which runs the attacker\'s script in the victim\'s session.',
    },
    defend: {
      code: [
        { t: 'comment', s: '// render user text as text, never as markup' },
        { t: 'code', s: 'post.textContent = comment.body' },
        { t: 'blank' },
        { t: 'comment', s: '// comment.body = ' },
        { t: 'safe', s: '<img src=x onerror=steal(document.cookie)>', inline: true },
      ],
      out: 'Shown as plain text: no element, no script',
      tutor: 'textContent never parses HTML, so the payload is displayed literally. Add a Content Security Policy as a second layer.',
    },
  },
  {
    id: 'passwords',
    short: 'Passwords',
    lesson: 'Authentication & Authorization, lesson 6',
    attack: {
      code: [
        { t: 'comment', s: '// passwords stored exactly as typed' },
        { t: 'code', s: 'INSERT INTO users (email, password) VALUES ($1, $2)' },
        { t: 'blank' },
        { t: 'comment', s: '// leaked database dump' },
        { t: 'payload', s: 'alice@corp.io   Summer2026!' },
      ],
      out: 'Every password readable after one breach',
      tutor: 'Anyone who reads the table, through SQL injection, a backup or an insider, gets working passwords, often reused on other sites.',
    },
    defend: {
      code: [
        { t: 'comment', s: '// slow, salted, one-way hash' },
        { t: 'code', s: 'const hash = await bcrypt.hash(password, 12)' },
        { t: 'blank' },
        { t: 'comment', s: '// leaked database dump' },
        { t: 'safe', s: 'alice@corp.io   $2b$12$Q9x1mWk3vZ…' },
      ],
      out: 'Cracking one hash takes years, not seconds',
      tutor: 'bcrypt adds a unique salt and is deliberately slow, so precomputed tables fail and guessing at scale becomes impractical.',
    },
  },
]

const SIDES = [
  { id: 'attack', label: 'Attack', icon: Crosshair },
  { id: 'defend', label: 'Defend', icon: ShieldCheck },
]

/**
 * Flips between the two sides by itself until someone takes over, so the idea lands without a
 * click. It holds still while hovered or focused, and never moves alone under reduced motion.
 */
function useSides(first, every, onCycle) {
  const [side, setSide] = useState(first)
  const [touched, setTouched] = useState(false)
  const [paused, setPaused] = useState(false)
  const reduce = useReducedMotion()
  const cycle = useRef(onCycle)
  useEffect(() => {
    cycle.current = onCycle
  })
  const running = !touched && !paused && !reduce
  useEffect(() => {
    if (!running) return
    const t = setTimeout(() => {
      if (side !== first) cycle.current?.()
      setSide(side === 'attack' ? 'defend' : 'attack')
    }, every)
    return () => clearTimeout(t)
  }, [side, running, every, first])
  return {
    side,
    running,
    pick: (next) => {
      setTouched(true)
      if (next) setSide(next)
    },
    hold: {
      onMouseEnter: () => setPaused(true),
      onMouseLeave: () => setPaused(false),
      onFocus: () => setPaused(true),
      onBlur: () => setPaused(false),
    },
  }
}

/** Types its text out one character at a time, the way an attacker would enter it. */
function Typed({ text }) {
  const reduce = useReducedMotion()
  const [n, setN] = useState(0)
  useEffect(() => {
    if (reduce || n >= text.length) return undefined
    const t = setTimeout(() => setN(n + 1), n === 0 ? 420 : 24)
    return () => clearTimeout(t)
  }, [n, text, reduce])
  if (reduce) return text
  return <>{text.slice(0, n)}<span className={cx('demo-caret', n >= text.length && 'is-done')} aria-hidden /></>
}

/** Groups the snippet into editor rows: an inline line joins the row before it. */
const rowsOf = (code) => code.reduce((rows, l) => (l.inline && rows.length ? rows[rows.length - 1].push(l) : rows.push([l]), rows), [])
const TONE = { comment: 'text-faint', code: 'text-paper', payload: 'text-accent-hi', safe: 'text-accent-hi' }

/** The hero's live lesson: real vulnerable code, the payload typed in, what it does, then the fix. */
function HeroDemo() {
  const [scenario, setScenario] = useState(0)
  const { side, running, pick, hold } = useSides('attack', 6200, () => setScenario((n) => (n + 1) % SCENARIOS.length))
  const s = SCENARIOS[scenario]
  const v = s[side]
  const input = v.code.find((l) => l.t === 'payload' || l.t === 'safe')
  const typed = 0.5 + input.s.length * 0.024
  const ResultIcon = side === 'attack' ? TriangleAlert : ShieldCheck

  return (
    <div className="demo theme-dark" data-side={side} {...hold}>
      <div className="demo-glow is-attack" aria-hidden />
      <div className="demo-glow is-defend" aria-hidden />
      <div className="demo-window">
        <div className="demo-bar">
          <span className="demo-dots" aria-hidden><i /><i /><i /></span>
          <div className="demo-tabs" role="tablist" aria-label="Topic">
            {SCENARIOS.map((sc, i) => (
              <button key={sc.id} type="button" role="tab" aria-selected={i === scenario} onClick={() => { pick(); setScenario(i) }} className={cx('demo-tab', i === scenario && 'is-on')}>
                {i === scenario && <motion.span layoutId="demo-tab" className="demo-tab-bg" transition={{ type: 'spring', stiffness: 400, damping: 36 }} />}
                {sc.short}
              </button>
            ))}
          </div>
        </div>

        <div className="demo-toolbar">
          <div className="demo-toggle" role="group" aria-label="Side">
            {SIDES.map(({ id, label, icon: Icon }) => (
              <button key={id} type="button" data-side={id} aria-pressed={side === id} onClick={() => pick(id)} className={cx('demo-side', side === id && 'is-on')}>
                {side === id && <motion.span layoutId="demo-side" className="demo-side-bg" transition={{ type: 'spring', stiffness: 400, damping: 34 }} />}
                <Icon className="size-4" aria-hidden />{label}
              </button>
            ))}
          </div>
          <span className="truncate text-xs text-faint">{s.lesson}</span>
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={`${s.id}-${side}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
            <pre className="demo-code">
              {rowsOf(v.code).map((row, i) => (
                <span key={i} className="demo-row">
                  <span className="demo-num" aria-hidden>{i + 1}</span>
                  <span>
                    {row.map((l, j) => (l.t === 'blank' ? null : (
                      <span key={j} className={TONE[l.t]}>{l === input ? <Typed text={l.s} /> : l.s}</span>
                    )))}
                  </span>
                </span>
              ))}
            </pre>
            <motion.p className="demo-result" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: EASE, delay: typed }}>
              <ResultIcon className="size-4 shrink-0" aria-hidden />{v.out}
            </motion.p>
            <motion.div className="demo-tutor" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: EASE, delay: typed + 0.35 }}>
              <span className="icon-disc size-8 shrink-0"><Bot className="size-4" aria-hidden /></span>
              <p><span className="text-mute">Tutor: </span>{v.tutor}</p>
            </motion.div>
          </motion.div>
        </AnimatePresence>

        <span className="demo-timer" aria-hidden>{running && <span key={`${scenario}-${side}`} style={{ animationDuration: '6.2s' }} />}</span>
      </div>
    </div>
  )
}

/**
 * An ink section that arrives as a rounded panel inset from the page and opens out to the full
 * width as it scrolls up. Only the background layer scales, so the content never re-wraps.
 */
function InkSection({ under = 'var(--lp-white)', className, children, ...rest }) {
  const ref = useRef(null)
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'start 0.2'] })
  const scaleX = useTransform(scrollYProgress, [0, 1], [0.92, 1])
  const radius = useTransform(scrollYProgress, [0, 1], [48, 0])
  return (
    <section ref={ref} className={cx('lp-section is-ink theme-dark', className)} style={{ background: under }} {...rest}>
      <motion.div className="lp-ink-sheet" style={reduce ? undefined : { scaleX, borderRadius: radius }} aria-hidden />
      <div className="relative">{children}</div>
    </section>
  )
}

const list = { initial: 'hide', whileInView: 'show', viewport: { once: true, amount: 0.15 }, transition: { staggerChildren: 0.08, delayChildren: 0.1 } }
const rise = { hide: { opacity: 0, y: 24 }, show: { opacity: 1, y: 0, transition: { duration: 0.8, ease: [0.16, 1, 0.3, 1] } } }

/* ---- hero -------------------------------------------------------------------------------- */

function Hero() {
  const { user } = useAuth()
  const ref = useRef(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] })
  const copyY = useTransform(scrollYProgress, [0, 1], [0, 110])
  const copyFade = useTransform(scrollYProgress, [0, 0.8], [1, 0.15])
  const artY = useTransform(scrollYProgress, [0, 1], [0, -70])
  const lift = { hide: { y: '108%' }, show: { y: '0%' } }
  const fade = (delay) => ({ initial: { opacity: 0, y: 18 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.9, ease: EASE, delay } })
  return (
    <section ref={ref} className="lp-hero" aria-labelledby="hero-title">
      <div className="lp-wrap lp-hero-grid">
        <motion.div style={{ y: copyY, opacity: copyFade }}>
          <motion.div {...fade(0.05)}><Pill>Free, hands-on cybersecurity courses</Pill></motion.div>
          <motion.h1 id="hero-title" className="lp-h1" initial="hide" animate="show" transition={{ staggerChildren: 0.12, delayChildren: 0.15 }}>
            <span className="word-mask"><motion.span className="block" variants={lift} transition={{ duration: 1, ease: EASE }}>See the attack.</motion.span></span>
            <span className="word-mask"><motion.span className="block" variants={lift} transition={{ duration: 1, ease: EASE }}><Mark delay={0.9}>Write the fix.</Mark></motion.span></span>
          </motion.h1>
          <motion.p className="lp-lede mt-7" {...fade(0.4)}>
            CipherHall teaches security by doing it. Each lesson runs a real attack, explains why it works, then walks you through the fix, with an AI tutor beside you the whole way.
          </motion.p>
          <motion.div className="mt-9 flex flex-wrap gap-3" {...fade(0.5)}>
            <Link to={user ? homeOf(user) : '/register'} className="lp-btn">{user ? 'Open your dashboard' : 'Start learning free'}</Link>
            <a href="#how" className="lp-btn is-ghost">See how it works</a>
          </motion.div>
          <motion.ul className="lp-checks" {...fade(0.6)}>
            {['Every course is free', 'A tutor in every lesson', 'Certificates you can verify'].map((t) => (
              <li key={t}><span className="lp-tick"><Check className="size-3.5" strokeWidth={3} aria-hidden /></span>{t}</li>
            ))}
          </motion.ul>
        </motion.div>
        <motion.div style={{ y: artY }}>
        <motion.div className="lp-hero-art" initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1.1, ease: EASE, delay: 0.3 }}>
          <div className="lp-hero-panel" aria-hidden />
          <HeroDemo />
          <motion.div className="lp-toast" initial={{ opacity: 0, y: 16, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.8, ease: EASE, delay: 1.3 }} aria-hidden>
            <span className="lp-tick is-lg"><Check className="size-4" strokeWidth={3} /></span>
            <span><b>Quiz passed</b><small>SQL injection basics</small></span>
            <span className="lp-toast-score">9 / 10</span>
          </motion.div>
          <p className="lp-caption">Lesson content from the SQL injection, XSS and authentication courses.</p>
        </motion.div>
        </motion.div>
      </div>
    </section>
  )
}

const TOPICS = ['SQL injection', 'Cross-site scripting', 'Phishing', 'Network security', 'Cryptography', 'Malware analysis', 'Cloud security', 'Digital forensics', 'Password storage', 'Threat detection', 'AI security']

/** A band of topics that drifts sideways under the hero. */
function Marquee() {
  return (
    <div className="lp-marquee" aria-hidden>
      <div className="lp-marquee-track">
        {[0, 1].map((k) => (
          <div key={k} className="lp-marquee-group">
            {TOPICS.map((t) => <span key={t}>{t}<i /></span>)}
          </div>
        ))}
      </div>
    </div>
  )
}

/* ---- what it is ---------------------------------------------------------------------------- */

function Overview({ categories, courses }) {
  const lessons = courses.data?.items.reduce((n, c) => n + c.lessonCount, 0)
  const stats = [
    { n: categories.data?.length, text: 'learning tracks, from networking basics to AI security' },
    { n: courses.data?.total, text: 'courses, each a path of short, focused lessons' },
    { n: lessons, text: 'lessons, and every one of them is free to take' },
  ]
  return (
    <section className="lp-section" aria-label="What CipherHall is">
      <div className="lp-wrap">
        <Up><Pill>What CipherHall is</Pill></Up>
        <ScrollText text="CipherHall is a free place to learn cybersecurity by doing it. You watch real attacks land, learn why they work and write the fix, with a tutor beside you, quizzes graded fairly and a certificate anyone can check." />
        <Up className="mt-10 grid gap-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
          <p className="lp-lede">Built for students and anyone starting out in security. There is nothing to install and nothing to pay, and your place in every course is saved.</p>
          <a href="#how" className="lp-link">How a lesson works</a>
        </Up>
        <div className="lp-stats">
          {stats.map((s, i) => (
            <Up key={i} delay={i * 0.08} className={cx('lp-stat', i === 1 && 'is-strong')}>
              <span className="lp-stat-n">{s.n ? <CountUp value={s.n} /> : <Skeleton className="h-14 w-24" />}</span>
              <span className="lp-stat-t">{s.text}</span>
            </Up>
          ))}
        </div>
      </div>
    </section>
  )
}

/* ---- inside every course: cards with a small working piece of the product ------------------ */

function Card({ tone = 'white', icon: Icon, title, text, to, children, delay }) {
  return (
    <Up delay={delay} className={cx('lp-card', `is-${tone}`, tone === 'ink' && 'theme-dark')}>
      <div className="flex items-start justify-between gap-4">
        <span className="lp-icon"><Icon className="size-6" strokeWidth={1.8} aria-hidden /><i /></span>
        <Link to={to} className="lp-round" aria-label={title}><ArrowRight className="size-4" /></Link>
      </div>
      <h3 className="lp-card-title">{title}</h3>
      <p className="lp-card-text">{text}</p>
      <div className="lp-card-demo" aria-hidden>{children}</div>
    </Up>
  )
}

const stagger = (gap = 0.12, delay = 0.2) => ({ initial: 'hide', whileInView: 'show', viewport: { once: true, amount: 0.6 }, transition: { staggerChildren: gap, delayChildren: delay } })
const item = { hide: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } } }

function Features() {
  return (
    <section className="lp-section is-paper" aria-labelledby="inside">
      <div className="lp-wrap">
        <Up><Pill>Inside every course</Pill></Up>
        <Up as="h2" id="inside" className="lp-h2 mt-6">Everything you need. <Mark>Nothing to pay.</Mark></Up>
        <Up as="p" className="lp-lede mt-6" delay={0.1}>Lessons, a tutor, quizzes and certificates come with every course, and none of it sits behind a paywall.</Up>
        <div className="lp-cards">
          <Card icon={BookOpen} title="Short, focused lessons" text="Each course is a path of short lessons: the attack, why it works, then the fix. You pick up where you left off." to="/courses">
            <motion.ol className="space-y-1" {...stagger()}>
              {[['How browsers run scripts', 'done'], ['Stored XSS', 'done'], ['Reflected XSS', 'now'], ['Content Security Policy', 'next']].map(([t, s], i) => (
                <motion.li key={t} variants={item} className={cx('lp-row', s === 'now' && 'is-now', s === 'next' && 'is-next')}>
                  <span className="lp-row-dot">{s === 'done' ? <Check className="size-3" strokeWidth={3} /> : s === 'next' ? <Lock className="size-3" /> : i + 1}</span>{t}
                  {s === 'now' && <span className="ml-auto text-xs font-semibold">Continue</span>}
                </motion.li>
              ))}
            </motion.ol>
          </Card>
          <Card tone="cream" icon={Bot} title="A tutor in every lesson" text="Ask about the code in front of you and get an answer about that exact lesson, not a generic search result." to="/courses" delay={0.08}>
            <motion.div className="space-y-2.5 text-[14.5px]" {...stagger(0.7, 0.3)}>
              <motion.p variants={item} className="lp-bubble is-me">Why does <code>' OR '1'='1</code> return every row?</motion.p>
              <motion.p variants={item} className="lp-bubble">The quote ends the string early, and <code>'1'='1'</code> is true for every row, so the filter stops filtering.</motion.p>
            </motion.div>
          </Card>
          <Card icon={ListChecks} title="Quizzes graded on the server" text="Scores are worked out on the server, so they cannot be edited in the browser. Every answer is explained." to="/courses">
            <motion.ul className="space-y-1.5 text-[14.5px]" {...stagger()}>
              <motion.li variants={item} className="lp-option is-right"><Check className="size-4" strokeWidth={2.6} />A parameterized query with $1 placeholders</motion.li>
              <motion.li variants={item} className="lp-option">Escaping quotes in the input</motion.li>
              <motion.li variants={item} className="lp-option">Hiding the error messages</motion.li>
            </motion.ul>
          </Card>
          <Card tone="ink" icon={BadgeCheck} title="Certificates anyone can check" text="Finish a course and get a certificate with a public code. An employer can confirm it on this site in seconds." to="/verify" delay={0.08}>
            <motion.div className="flex flex-wrap gap-2" {...stagger(0.1)}>
              {[['Course', 'Network Basics'], ['Code', 'CH-1A2B-3C4D'], ['Status', 'Verified']].map(([k, v]) => (
                <motion.span key={k} variants={item} className={cx('lp-chip', v === 'Verified' && 'is-hl')}><small>{k}</small>{v}</motion.span>
              ))}
            </motion.div>
          </Card>
          <Card tone="cream" icon={Flame} title="XP, levels and streaks" text="Lessons and quizzes earn XP. Keep a daily streak going and climb the public leaderboard." to="/leaderboard">
            <motion.div className="flex items-end gap-1.5" {...stagger(0.06)}>
              {[28, 44, 36, 60, 52, 74, 90].map((h, i) => (
                <motion.span key={i} variants={{ hide: { scaleY: 0 }, show: { scaleY: 1, transition: { duration: 0.7, ease: EASE } } }} className={cx('lp-bar', i === 6 && 'is-hl')} style={{ height: `${h}px` }} />
              ))}
              <span className="ml-3 text-sm font-semibold">7-day streak</span>
            </motion.div>
          </Card>
          <Card icon={Search} title="Find anything with Ctrl+K" text="Search every course, track and page from the keyboard, wherever you are on the site." to="/courses" delay={0.08}>
            <motion.div className="lp-search" {...stagger(0.1)}>
              <motion.p variants={item} className="lp-search-input"><Search className="size-4" />sql<span className="demo-caret is-done" /></motion.p>
              <motion.p variants={item} className="lp-search-hit is-on">SQL Injection Attacks: A Masterclass<ArrowRight className="ml-auto size-4" /></motion.p>
              <motion.p variants={item} className="lp-search-hit">Web Application Security</motion.p>
            </motion.div>
          </Card>
        </div>
      </div>
    </section>
  )
}

/* ---- how a lesson works: a timeline whose line fills as you read ---------------------------- */

const STEPS = [
  { title: 'Watch the attack land', text: 'The lesson opens with a real exploit: the vulnerable code, the payload and what an attacker walks away with.', label: 'You see', note: 'The payload run against real code, one step at a time.' },
  { title: 'Understand why it works', text: 'Plain-language explanations take the attack apart, so you can spot the same mistake in other code.', label: 'Your tutor', note: 'Ask anything about the lesson and get an answer about that exact code.' },
  { title: 'Write the fix', text: 'The defence comes right after, with code you can copy and the reason the fix holds.', label: 'You learn', note: 'What to change, why it works, and what to check in your own projects.' },
  { title: 'Pass the quiz', text: 'Each course ends its sections with a quiz, graded on the server and explained answer by answer.', label: 'You earn', note: 'XP for every lesson and quiz, and a streak for every day you learn.' },
  { title: 'Earn the certificate', text: 'Finish every lesson and quiz to get a certificate with a code that anyone can check.', label: 'Anyone can', note: 'Confirm your certificate on CipherHall with its code, no account needed.' },
]

function Step({ step, i }) {
  const ref = useRef(null)
  const on = useInView(ref, { margin: '0px 0px -45% 0px' })
  return (
    <motion.li ref={ref} className={cx('lp-step', on && 'is-on')} initial={{ opacity: 0, y: 40 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.4 }} transition={{ duration: 0.9, ease: EASE }}>
      <span className="lp-step-dot" aria-hidden />
      <span className="lp-step-n">{String(i + 1).padStart(2, '0')}</span>
      <div>
        <h3 className="lp-step-title">{step.title}</h3>
        <p className="lp-step-text">{step.text}</p>
        <p className="lp-note"><small>{step.label}</small>{step.note}</p>
      </div>
    </motion.li>
  )
}

function HowItWorks() {
  const list = useRef(null)
  const { scrollYProgress } = useScroll({ target: list, offset: ['start 0.65', 'end 0.6'] })
  return (
    <InkSection id="how" under="var(--lp-paper)" aria-labelledby="how-title">
      <div className="lp-wrap lp-how">
        <div className="lp-how-head">
          <Up><Pill>How it works</Pill></Up>
          <Up as="h2" id="how-title" className="lp-h2 mt-6">How a lesson <Mark>works.</Mark></Up>
          <Up as="p" className="lp-lede mt-6" delay={0.1}>Every lesson follows the same five steps, from the attack to proof that you can stop it.</Up>
        </div>
        <ol ref={list} className="lp-steps">
          <span className="lp-line" aria-hidden><motion.span style={{ scaleY: scrollYProgress }} /></span>
          {STEPS.map((s, i) => <Step key={s.title} step={s} i={i} />)}
        </ol>
      </div>
    </InkSection>
  )
}

/* ---- tracks -------------------------------------------------------------------------------- */

function Tracks({ categories }) {
  return (
    <section className="lp-section" aria-labelledby="tracks">
      <div className="lp-wrap">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <Up><Pill>Learning tracks</Pill></Up>
            <Up as="h2" id="tracks" className="lp-h2 mt-6">Pick a track. <Mark>Go deep.</Mark></Up>
          </div>
          <Up><Link to="/courses" className="lp-btn is-ghost">Browse all courses</Link></Up>
        </div>
        {categories.error && <button type="button" className="lp-btn is-ghost mt-10" onClick={categories.reload}>Retry loading tracks</button>}
        <ul className="lp-tracks">
          {!categories.data && !categories.error && Array.from({ length: 6 }, (_, i) => <li key={i}><Skeleton className="my-3 h-16" /></li>)}
          {(categories.data ?? []).map((c, i) => {
            const Icon = iconFor(c.icon)
            return (
              <motion.li key={c.id} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.5 }} transition={{ duration: 0.8, ease: EASE, delay: (i % 2) * 0.06 }}>
                <Link to={`/courses?category=${c.slug}`} className="lp-track">
                  <span className="lp-icon is-sm"><Icon className="size-5" strokeWidth={1.8} aria-hidden /></span>
                  <span className="min-w-0">
                    <span className="lp-track-name">{c.name}</span>
                    <span className="lp-track-desc">{c.description}</span>
                  </span>
                  <span className="lp-track-count">{c.courseCount} {c.courseCount === 1 ? 'course' : 'courses'}</span>
                  <span className="lp-round"><ArrowUpRight className="size-4" aria-hidden /></span>
                </Link>
              </motion.li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}

/* ---- progress: charts that draw themselves ------------------------------------------------- */

const XP_WEEKS = [140, 380, 610, 920, 1310, 1780, 2290, 2965]
const CHART = { w: 640, h: 240, l: 40, r: 18, t: 18, b: 30, max: 3000 }

const pointsOf = (values) => values.map((v, i) => [
  CHART.l + (i * (CHART.w - CHART.l - CHART.r)) / (values.length - 1),
  CHART.t + (1 - v / CHART.max) * (CHART.h - CHART.t - CHART.b),
])
const curve = (pts) => pts.reduce((d, [x, y], i, a) => {
  if (i === 0) return `M${x},${y}`
  const mid = (a[i - 1][0] + x) / 2
  return `${d} C${mid},${a[i - 1][1]} ${mid},${y} ${x},${y}`
}, '')

function XpChart() {
  const pts = pointsOf(XP_WEEKS)
  const line = curve(pts)
  const base = CHART.h - CHART.b
  const view = { initial: 'hide', whileInView: 'show', viewport: { once: true, amount: 0.5 } }
  return (
    <svg viewBox={`0 0 ${CHART.w} ${CHART.h}`} className="mt-6 w-full" role="img" aria-label="Example: XP grows from 140 to 2,965 over eight weeks">
      <defs>
        <linearGradient id="xp-fill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#f5c400" stopOpacity="0.32" />
          <stop offset="1" stopColor="#f5c400" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0, 1000, 2000, 3000].map((v) => {
        const y = CHART.t + (1 - v / CHART.max) * (CHART.h - CHART.t - CHART.b)
        return (
          <g key={v}>
            <line x1={CHART.l} x2={CHART.w - CHART.r} y1={y} y2={y} stroke="var(--color-line)" strokeDasharray="3 5" />
            <text x={CHART.l - 10} y={y + 4} textAnchor="end" className="lp-axis">{v ? `${v / 1000}k` : '0'}</text>
          </g>
        )
      })}
      {pts.map(([x], i) => <text key={i} x={x} y={CHART.h - 6} textAnchor="middle" className="lp-axis">W{i + 1}</text>)}
      <motion.g {...view}>
        <motion.path d={`${line} L${pts.at(-1)[0]},${base} L${pts[0][0]},${base} Z`} fill="url(#xp-fill)" variants={{ hide: { opacity: 0 }, show: { opacity: 1, transition: { duration: 1.2, delay: 0.9 } } }} />
        <motion.path d={line} fill="none" stroke="#f5c400" strokeWidth="3" strokeLinecap="round" variants={{ hide: { pathLength: 0 }, show: { pathLength: 1, transition: { duration: 2, ease: [0.65, 0, 0.35, 1] } } }} />
        {pts.map(([x, y], i) => (
          <motion.circle key={i} cx={x} cy={y} r={i === pts.length - 1 ? 7 : 4.5} fill="var(--color-ink)" stroke="#f5c400" strokeWidth="2.5" style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
            variants={{ hide: { scale: 0 }, show: { scale: 1, transition: { duration: 0.5, ease: EASE, delay: 0.25 + i * 0.22 } } }} />
        ))}
      </motion.g>
    </svg>
  )
}

const QUIZ = [
  { label: 'Passed first time', value: 72, color: '#f5c400' },
  { label: 'Passed on a retake', value: 19, color: '#fde68a' },
  { label: 'Not passed yet', value: 9, color: '#3f3f46' },
]

function QuizDonut() {
  const R = 54
  const C = 2 * Math.PI * R
  const starts = QUIZ.map((_, i) => QUIZ.slice(0, i).reduce((n, q) => n + (q.value / 100) * C, 0))
  return (
    <div className="mt-6 flex flex-wrap items-center gap-8">
      <div className="relative size-40 shrink-0">
        <svg viewBox="0 0 140 140" className="size-full -rotate-90" aria-hidden>
          <circle cx="70" cy="70" r={R} fill="none" stroke="var(--color-line-soft)" strokeWidth="16" />
          {QUIZ.map((q, i) => {
            const len = (q.value / 100) * C
            const start = starts[i]
            return (
              <motion.circle key={q.label} cx="70" cy="70" r={R} fill="none" stroke={q.color} strokeWidth="16" strokeDashoffset={-start}
                initial={{ strokeDasharray: `0 ${C}` }} whileInView={{ strokeDasharray: `${Math.max(0, len - 3)} ${C}` }} viewport={{ once: true, amount: 0.6 }} transition={{ duration: 1.1, ease: EASE, delay: 0.2 + i * 0.45 }} />
            )
          })}
        </svg>
        <span className="absolute inset-0 grid place-items-center text-center">
          <span><b className="block text-3xl font-bold tracking-tight"><CountUp value={91} format={(v) => `${v}%`} /></b><small className="text-xs text-mute">passed</small></span>
        </span>
      </div>
      <ul className="space-y-3 text-sm">
        {QUIZ.map((q) => (
          <li key={q.label} className="flex items-center gap-3"><i className="size-3 rounded-[3px]" style={{ background: q.color }} />{q.label}<b className="ml-2">{q.value}%</b></li>
        ))}
      </ul>
    </div>
  )
}

function Leaders() {
  const leaders = useApi('/leaderboard', { params: { limit: 5 } })
  const top = leaders.data?.[0]?.xp || 1
  return (
    <>
      {leaders.error && <button type="button" className="lp-btn is-ghost mt-6" onClick={leaders.reload}>Retry loading the leaderboard</button>}
      {!leaders.error && !leaders.data && <div className="mt-6 space-y-3">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-11" />)}</div>}
      <motion.ol className="mt-5" key={leaders.data ? 'rows' : 'wait'} {...list}>
        {(leaders.data ?? []).map((u, i) => (
          <motion.li key={u.id} variants={rise} className="lp-leader">
            <span className={cx('w-6 text-lg font-bold tabular-nums', i === 0 ? 'text-accent' : 'text-faint')}>{u.rank}</span>
            <Avatar user={u} size="size-9" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-medium">{u.fullName}</span>
              <span className="lp-leader-bar" aria-hidden><motion.span initial={{ scaleX: 0 }} whileInView={{ scaleX: u.xp / top }} viewport={{ once: true }} transition={{ duration: 1.3, ease: EASE, delay: 0.1 + i * 0.1 }} /></span>
            </span>
            {u.streak > 0 && <span className="hidden items-center gap-1 text-sm text-mute sm:flex"><Flame className="size-4 text-accent" aria-hidden />{u.streak}</span>}
            <span className="w-24 shrink-0 text-right font-semibold tabular-nums"><CountUp value={u.xp} /> <span className="text-sm font-normal text-mute">XP</span></span>
          </motion.li>
        ))}
      </motion.ol>
    </>
  )
}

function Progress() {
  return (
    <InkSection aria-labelledby="progress">
      <div className="lp-wrap">
        <Up><Pill>Your dashboard</Pill></Up>
        <Up as="h2" id="progress" className="lp-h2 mt-6">See your progress <Mark>at a glance.</Mark></Up>
        <Up className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3" delay={0.1}>
          <p className="lp-lede">Your dashboard tracks XP, streaks and quiz results as you go. The first two charts use example figures.</p>
          <span className="lp-pill is-quiet"><i aria-hidden />Example figures</span>
        </Up>
        <div className="lp-charts">
          <Up className="lp-panel lg:col-span-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-lg font-semibold">XP earned</h3>
              <span className="text-sm text-mute">Eight example weeks</span>
            </div>
            <p className="mt-3 flex items-baseline gap-3"><span className="text-4xl font-bold tracking-tight text-accent"><CountUp value={2965} /></span><span className="text-sm text-mute">XP by week 8</span></p>
            <XpChart />
          </Up>
          <Up className="lp-panel" delay={0.08}>
            <h3 className="text-lg font-semibold">Quiz results</h3>
            <p className="mt-1 text-sm text-mute">Share of quizzes, one example learner</p>
            <QuizDonut />
          </Up>
          <Up className="lp-panel lg:col-span-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-lg font-semibold">Top learners right now</h3>
              <Link to="/leaderboard" className="lp-link is-small">Full leaderboard</Link>
            </div>
            <Leaders />
          </Up>
        </div>
      </div>
    </InkSection>
  )
}

/* ---- verify, questions, start -------------------------------------------------------------- */

function Verify() {
  const navigate = useNavigate()
  const [code, setCode] = useState('')
  return (
    <section className="lp-section is-paper" aria-labelledby="verify">
      <div className="lp-wrap grid items-center gap-14 lg:grid-cols-2">
        <div>
          <Up><Pill>Certificates</Pill></Up>
          <Up as="h2" id="verify" className="lp-h2 mt-6">Proof that <Mark>holds up.</Mark></Up>
          <Up as="p" className="lp-lede mt-6" delay={0.1}>Every certificate carries a code. Anyone, an employer included, can enter it here to confirm the name, the course and the date.</Up>
          <Up delay={0.15}>
            <form className="lp-verify" onSubmit={(e) => { e.preventDefault(); if (code.trim()) navigate(`/verify/${encodeURIComponent(code.trim().toUpperCase())}`) }}>
              <label htmlFor="verify-code" className="sr-only">Certificate code</label>
              <input id="verify-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="CH-1A2B-3C4D" autoComplete="off" spellCheck="false" />
              <button type="submit" className="lp-btn">Check certificate</button>
            </form>
          </Up>
        </div>
        <Up className="lp-cert" delay={0.1} aria-hidden>
          <div className="flex items-center justify-between">
            <span className="lp-icon is-sm"><ShieldCheck className="size-5" strokeWidth={1.8} /></span>
            <span className="text-sm font-semibold">CipherHall</span>
          </div>
          <p className="mt-10 text-sm text-mute">Certificate of completion</p>
          <p className="mt-2 text-3xl font-bold tracking-tight">Computer Networking Basics</p>
          <p className="mt-4 text-mute">Awarded to <b className="text-paper">your name</b>, after every lesson and quiz.</p>
          <div className="mt-10 flex flex-wrap items-center justify-between gap-4">
            <span className="lp-chip"><small>Code</small>CH-1A2B-3C4D</span>
            <motion.span className="lp-seal" initial={{ opacity: 0, scale: 1.3, rotate: -20 }} whileInView={{ opacity: 1, scale: 1, rotate: -8 }} viewport={{ once: true, amount: 0.8 }} transition={{ duration: 0.8, ease: EASE, delay: 0.5 }}>
              <BadgeCheck className="size-4" />Verified
            </motion.span>
          </div>
        </Up>
      </div>
    </section>
  )
}

const FAQ = [
  ['Is CipherHall really free?', 'Yes. Every course, quiz and certificate is free. You only need an account to save your progress, earn XP and receive certificates.'],
  ['Do I need any experience?', 'No. Start with the Foundations track: lessons explain each idea before they use it, and every course is marked Beginner, Intermediate or Advanced.'],
  ['Is it legal to learn attacks?', 'The lessons show how attacks work so that you can defend against them. Only ever test systems you own or have written permission to test.'],
  ['How does the AI tutor work?', 'Each lesson has a tutor panel. It answers from that lesson\'s content, so its answers stay on the topic you are studying.'],
  ['How are quizzes graded?', 'Your answers are sent to the server, which checks them and records the score, so a score cannot be changed in the browser. Every answer comes with an explanation.'],
  ['How does someone check my certificate?', 'Every certificate has a code such as CH-1A2B-3C4D. Anyone can enter it on the Verify page to see the name, the course and the date, without an account.'],
]

function Faq() {
  const [open, setOpen] = useState(0)
  return (
    <section className="lp-section" aria-labelledby="faq">
      <div className="lp-wrap grid gap-12 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
        <div>
          <Up><Pill>Questions</Pill></Up>
          <Up as="h2" id="faq" className="lp-h2 mt-6">Questions learners <Mark>ask us.</Mark></Up>
        </div>
        <motion.ul className="lp-faq" {...list}>
          {FAQ.map(([q, a], i) => {
            const isOpen = open === i
            return (
              <motion.li key={q} variants={rise}>
                <button type="button" aria-expanded={isOpen} aria-controls={`faq-${i}`} onClick={() => setOpen(isOpen ? -1 : i)} className="lp-faq-q">
                  {q}
                  <span className={cx('lp-round', isOpen && 'is-on')}>{isOpen ? <Minus className="size-4" /> : <Plus className="size-4" />}</span>
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div id={`faq-${i}`} initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.5, ease: EASE }} className="overflow-hidden">
                      <p className="lp-faq-a">{a}</p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.li>
            )
          })}
        </motion.ul>
      </div>
    </section>
  )
}

function Final({ courses }) {
  const { user } = useAuth()
  const firsts = (courses.data?.items ?? []).filter((c) => c.level === 'BEGINNER').slice(0, 3)
  return (
    <InkSection aria-labelledby="start">
      <div className="lp-wrap grid items-center gap-14 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <div>
          <Up><Pill>Start today</Pill></Up>
          <Up as="h2" id="start" className="lp-h2 is-xl mt-6">Your first lesson takes <Mark>ten minutes.</Mark></Up>
          <Up as="p" className="lp-lede mt-6" delay={0.1}>Create a free account, pick a track and start with the attack. The fix comes right after.</Up>
          <Up className="mt-9 flex flex-wrap gap-3" delay={0.15}>
            <Link to={user ? homeOf(user) : '/register'} className="lp-btn is-light">{user ? 'Open your dashboard' : 'Create a free account'}</Link>
            <Link to="/courses" className="lp-btn is-ghost">Browse courses</Link>
          </Up>
        </div>
        <Up className="lp-panel" delay={0.1}>
          <h3 className="text-lg font-semibold">Good first courses</h3>
          {!courses.data && !courses.error && <div className="mt-5 space-y-3">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-16" />)}</div>}
          <motion.ul className="mt-3" key={firsts.length} {...list}>
            {firsts.map((c) => (
              <motion.li key={c.id} variants={rise}>
                <Link to={`/courses/${c.slug}`} className="lp-course">
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{c.title}</span>
                    <span className="text-sm text-mute">{c.lessonCount} lessons, about {Math.max(1, Math.round(c.totalMinutes / 60))} hours</span>
                  </span>
                  <span className="lp-round"><ArrowRight className="size-4" aria-hidden /></span>
                </Link>
              </motion.li>
            ))}
          </motion.ul>
        </Up>
      </div>
    </InkSection>
  )
}

export default function Landing() {
  useDocumentTitle()
  useSmoothScroll()
  const categories = useApi('/categories')
  const courses = useApi('/courses', { params: { limit: 100 } })
  return (
    <div className="lp">
      <Hero />
      <Marquee />
      <Overview categories={categories} courses={courses} />
      <Features />
      <HowItWorks />
      <Tracks categories={categories} />
      <Progress />
      <Verify />
      <Faq />
      <Final courses={courses} />
    </div>
  )
}
