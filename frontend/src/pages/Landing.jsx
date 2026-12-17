import { AnimatePresence, animate, motion, useInView, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform } from 'framer-motion'
import { ArrowRight, ArrowUpRight, BadgeCheck, BookOpen, Bot, Check, Crosshair, Flame, Lock, Search, ShieldCheck, TriangleAlert, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { LogoMark, iconFor } from '../components/brand'
import { Avatar, Button, EASE, Reveal, Skeleton, cx } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { formatNumber } from '../lib/format'
import { useApi, useDocumentTitle } from '../lib/hooks'
import { sideOf } from '../lib/side'

/*
 * The landing page is built around one idea: every topic has a red team (attack) and a blue team
 * (defence). The hero shows a front line between the two that moves with the side you pick, and
 * each section below comes alive as it scrolls into view: words rise into place, numbers count up,
 * charts grow, and a pinned story walks through a lesson step by step.
 */

/** A heading whose words rise one after another as it scrolls into view. */
function Words({ text, delay = 0, className }) {
  const words = text.split(' ')
  return (
    <motion.span className={className} initial="hide" whileInView="show" viewport={{ once: true, amount: 0.5 }} transition={{ staggerChildren: 0.07, delayChildren: delay }}>
      {words.map((w, i) => (
        <span key={i}>
          <span className="word-mask">
            <motion.span className="inline-block" variants={{ hide: { y: '110%' }, show: { y: '0%' } }} transition={{ duration: 0.85, ease: EASE }}>{w}</motion.span>
          </span>
          {i < words.length - 1 && ' '}
        </span>
      ))}
    </motion.span>
  )
}

/** A number that counts up the first time it is seen. */
function CountUp({ value, format = formatNumber }) {
  const ref = useRef(null)
  const seen = useInView(ref, { once: true, amount: 0.6 })
  const reduce = useReducedMotion()
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!seen || reduce) return undefined
    const run = animate(0, value, { duration: 1.6, ease: EASE, onUpdate: (v) => setN(Math.round(v)) })
    return () => run.stop()
  }, [seen, value, reduce])
  return <span ref={ref} className="tabular-nums">{format(reduce ? value : n)}</span>
}

/** A thin bar across the top of the page that fills as the page is read. */
function ScrollMeter() {
  const { scrollYProgress } = useScroll()
  const scaleX = useSpring(scrollYProgress, { stiffness: 140, damping: 30, restDelta: 0.001 })
  return <motion.div className="scroll-meter" style={{ scaleX }} aria-hidden />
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
    <div className="demo" data-side={side} {...hold}>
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

/** The first screen: what CipherHall is on the left, a lesson running live on the right. */
function Hero() {
  const { user } = useAuth()
  const ref = useRef(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] })
  const copyY = useTransform(scrollYProgress, [0, 1], [0, 90])
  const fade = useTransform(scrollYProgress, [0, 0.7], [1, 0])
  const demoY = useTransform(scrollYProgress, [0, 1], [0, -40])
  const rise = { hide: { y: '105%' }, show: { y: '0%' } }

  return (
    <section ref={ref} className="hero" aria-labelledby="hero-title">
      <div className="hero-bg" aria-hidden><div className="hero-grid" /></div>
      <div className="hero-inner">
        <motion.div style={{ y: copyY, opacity: fade }}>
          <motion.h1 id="hero-title" className="display hero-title" initial="hide" animate="show" transition={{ staggerChildren: 0.12, delayChildren: 0.15 }}>
            <span className="word-mask"><motion.span className="block" variants={rise} transition={{ duration: 0.9, ease: EASE }}>See the attack.</motion.span></span>
            <span className="word-mask"><motion.span className="block text-mute" variants={rise} transition={{ duration: 0.9, ease: EASE }}>Write the fix.</motion.span></span>
          </motion.h1>
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: EASE, delay: 0.45 }}>
            <p className="hero-text">Free, hands-on lessons that show how real attacks work and how to stop them, with an AI tutor in every lesson and certificates anyone can verify.</p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Button size="lg" to={user ? '/dashboard' : '/register'}>{user ? 'Open your dashboard' : 'Start learning free'}</Button>
              <Button size="lg" variant="secondary" to="/courses" icon={BookOpen}>Browse courses</Button>
            </div>
            <ul className="hero-points">
              {['Every course is free', 'A tutor in every lesson', 'Certificates you can verify'].map((t) => (
                <li key={t}><Check className="size-4 text-accent" aria-hidden />{t}</li>
              ))}
            </ul>
          </motion.div>
        </motion.div>
        <motion.div style={{ y: demoY }} initial={{ opacity: 0, y: 28, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 1, ease: EASE, delay: 0.35 }}>
          <HeroDemo />
        </motion.div>
      </div>
    </section>
  )
}

/* ---- the pinned story: one visual per step ------------------------------------------------ */

function Window({ title, side, children }) {
  return (
    <div className="viz-window" data-side={side}>
      <p className="viz-head"><span /><span /><span /><b>{title}</b></p>
      <div className="p-5 sm:p-6">{children}</div>
    </div>
  )
}

const step = (i) => ({ initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.5, ease: EASE, delay: 0.15 + i * 0.12 } })

function LessonViz() {
  const lessons = [
    ['How browsers run scripts', 'done'],
    ['Stored XSS', 'done'],
    ['Reflected XSS', 'now'],
    ['DOM-based XSS', 'next'],
    ['Content Security Policy', 'next'],
  ]
  return (
    <Window title="Cross-Site Scripting (XSS)" side="defend">
      <motion.div {...step(0)}>
        <p className="flex items-baseline justify-between text-sm"><span className="text-mute">Course progress</span><span className="font-semibold"><CountUp value={52} format={(v) => `${v}%`} /></span></p>
        <span className="viz-meter"><motion.span initial={{ scaleX: 0 }} animate={{ scaleX: 0.52 }} transition={{ duration: 1.2, ease: EASE, delay: 0.3 }} /></span>
      </motion.div>
      <ol className="mt-5 space-y-1.5">
        {lessons.map(([t, state], i) => (
          <motion.li key={t} {...step(i + 1)} className={cx('flex items-center gap-3 rounded-lg px-3 py-2.5 text-[14.5px]', state === 'now' && 'bg-accent/10 ring-1 ring-accent/35', state === 'next' && 'text-faint')}>
            <span className={cx('grid size-6 shrink-0 place-items-center rounded-full text-xs', state === 'done' ? 'bg-pass/15 text-pass' : state === 'now' ? 'bg-accent text-ink' : 'ring-1 ring-line')}>
              {state === 'done' ? <Check className="size-3.5" /> : state === 'next' ? <Lock className="size-3" /> : i + 1}
            </span>
            <span className="flex-1">{t}</span>
            {state === 'now' && <span className="text-xs text-accent-hi">Continue</span>}
          </motion.li>
        ))}
      </ol>
    </Window>
  )
}

function QuizViz() {
  const R = 46
  const C = 2 * Math.PI * R
  return (
    <Window title="Quiz: SQL injection basics" side="defend">
      <div className="flex items-center gap-6">
        <svg viewBox="0 0 110 110" className="size-28 shrink-0 -rotate-90" aria-hidden>
          <circle cx="55" cy="55" r={R} fill="none" stroke="var(--color-line)" strokeWidth="9" />
          <motion.circle cx="55" cy="55" r={R} fill="none" stroke="var(--color-pass)" strokeWidth="9" strokeLinecap="round" strokeDasharray={C} initial={{ strokeDashoffset: C }} animate={{ strokeDashoffset: C * 0.1 }} transition={{ duration: 1.5, ease: EASE, delay: 0.3 }} />
        </svg>
        <div>
          <p className="font-display text-4xl font-semibold"><CountUp value={90} format={(v) => `${v}%`} /></p>
          <p className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-pass/15 px-2.5 py-0.5 text-sm text-pass"><Check className="size-3.5" />Passed, 9 of 10</p>
        </div>
      </div>
      <ul className="mt-5 space-y-2 text-[14.5px]">
        {[['Parameterized queries stop it', true], ['Escaping quotes is enough', false], ['ORMs never need care', false]].map(([t, ok], i) => (
          <motion.li key={t} {...step(i + 1)} className={cx('flex items-center gap-2.5 rounded-lg px-3 py-2 ring-1', ok ? 'bg-pass/10 ring-pass/40' : 'text-mute ring-line-soft')}>
            {ok ? <Check className="size-4 text-pass" /> : <X className="size-4 text-fail" />}{t}
          </motion.li>
        ))}
      </ul>
    </Window>
  )
}

function TracksViz({ categories }) {
  const rows = [...(categories.data ?? [])].sort((a, b) => b.courseCount - a.courseCount).slice(0, 7)
  const max = rows[0]?.courseCount || 1
  return (
    <Window title="Courses per track" side="defend">
      {!rows.length && <div className="space-y-3">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-6" />)}</div>}
      <ul className="space-y-3">
        {rows.map((c, i) => (
          <li key={c.id} data-side={sideOf(c.slug)} className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)_2rem] items-center gap-3 text-sm">
            <span className="truncate text-mute">{c.name}</span>
            <span className="h-2.5 overflow-hidden rounded-full bg-line-soft">
              <motion.span className="block h-full origin-left rounded-full bg-[linear-gradient(90deg,var(--accent-deep),var(--accent))]" initial={{ scaleX: 0 }} animate={{ scaleX: c.courseCount / max }} transition={{ duration: 1, ease: EASE, delay: 0.2 + i * 0.08 }} />
            </span>
            <span className="text-right font-semibold tabular-nums">{c.courseCount}</span>
          </li>
        ))}
      </ul>
    </Window>
  )
}

function CertViz() {
  return (
    <div className="viz-cert">
      <div className="flex items-center justify-between">
        <LogoMark className="size-9" />
        <span className="text-sm text-mute">CipherHall</span>
      </div>
      <p className="mt-6 text-sm text-mute">Certificate of completion</p>
      <p className="mt-1 font-display text-2xl font-semibold sm:text-3xl">Computer Networking Basics</p>
      <p className="mt-4 text-sm text-mute">Awarded to <span className="text-paper">your name</span>, after every lesson and quiz.</p>
      <div className="mt-6 flex items-end justify-between gap-4">
        <span className="font-mono text-sm text-accent-hi">CH-1A2B-3C4D</span>
        <motion.span className="viz-stamp" initial={{ opacity: 0, scale: 1.12 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.6, ease: EASE, delay: 0.5 }}>
          <BadgeCheck className="size-4" />Verified
        </motion.span>
      </div>
    </div>
  )
}

/** A lesson from start to finish. The stage is pinned and shows each step as the page scrolls. */
const BEATS = [
  { label: 'Learn', tone: 'defend', title: 'Learn in short steps.', text: 'Each course is a path of short lessons: the attack, why it works, then the fix. Your place is saved, so you can stop anytime.' },
  { label: 'Quiz', tone: 'defend', title: 'Prove you got it.', text: 'Quizzes are graded on the server, so a score cannot be edited in the browser, and every answer is explained.' },
  { label: 'Tracks', tone: 'defend', title: 'Go as deep as you like.', text: 'Twelve tracks, from networking basics to cloud, forensics and malware analysis. Every course is free.' },
  { label: 'Proof', tone: 'defend', title: 'Leave with proof.', text: 'Finish a course and get a certificate with a code that anyone, an employer included, can check on this site.' },
]

function Story({ categories }) {
  const ref = useRef(null)
  const reduce = useReducedMotion()
  const [beat, setBeat] = useState(0)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  useMotionValueEvent(scrollYProgress, 'change', (v) => setBeat(Math.min(BEATS.length - 1, Math.max(0, Math.floor(v * BEATS.length)))))
  const fill = useSpring(scrollYProgress, { stiffness: 120, damping: 28 })

  const jump = (i) => {
    const el = ref.current
    if (!el) return
    const span = el.offsetHeight - window.innerHeight
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + (span * (i + 0.5)) / BEATS.length, behavior: 'smooth' })
  }
  const visual = (i) => [<LessonViz key="l" />, <QuizViz key="q" />, <TracksViz key="t" categories={categories} />, <CertViz key="c" />][i]

  // Under reduced motion the steps are simply listed, with no pinned scroll.
  if (reduce) {
    return (
      <section ref={ref} className="mx-auto max-w-[84rem] px-5 py-24 sm:px-8 lg:px-12" aria-labelledby="story-title">
        <h2 id="story-title" className="display text-[clamp(2.2rem,5vw,4rem)]">How a lesson works</h2>
        <ol className="mt-10 grid gap-8 md:grid-cols-2">
          {BEATS.map((b, i) => (
            <li key={b.label} className="flex gap-5">
              <span className="story-num">{i + 1}</span>
              <div><h3 className="text-xl">{b.title}</h3><p className="mt-1 text-mute">{b.text}</p></div>
            </li>
          ))}
        </ol>
      </section>
    )
  }

  const b = BEATS[beat]
  return (
    <section ref={ref} className="story" style={{ height: `${BEATS.length * 85 + 15}svh` }} aria-labelledby="story-title">
      <div className="story-pin">
        <div className="story-copy">
          <h2 id="story-title" className="text-sm font-medium text-mute">How a lesson works</h2>
          <ol className="story-rail">
            {BEATS.map((x, i) => (
              <li key={x.label}>
                <button type="button" onClick={() => jump(i)} aria-current={i === beat ? 'step' : undefined} className={cx('story-step', i === beat && 'is-on', i < beat && 'is-done')} data-side={x.tone}>
                  <span className="story-bar" />
                  <span>{i + 1}. {x.label}</span>
                </button>
              </li>
            ))}
          </ol>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={beat} data-side={b.tone} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.5, ease: EASE }}>
              <p className="story-count" aria-hidden><span>{String(beat + 1).padStart(2, '0')}</span> / {String(BEATS.length).padStart(2, '0')}</p>
              <h3 className="display story-title">{b.title}</h3>
              <p className="mt-5 max-w-md text-lg text-mute">{b.text}</p>
            </motion.div>
          </AnimatePresence>
        </div>
        <div className="story-stage" data-side={b.tone} aria-hidden>
          <div className="story-halo" />
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={beat} className="relative w-full max-w-[34rem]" initial={{ opacity: 0, y: 28 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -18 }} transition={{ duration: 0.6, ease: EASE }}>
              {visual(beat)}
            </motion.div>
          </AnimatePresence>
        </div>
        <motion.span className="story-fill" style={{ scaleX: fill }} aria-hidden />
      </div>
    </section>
  )
}

/** The Ctrl+K palette, typing a few real searches by itself. */
const PALETTE = [
  { q: 'sql', hits: [['Course', 'SQL Injection Attacks: A Masterclass'], ['Track', 'Web Security'], ['Course', 'OWASP Top 10 Web Application Security']] },
  { q: 'network', hits: [['Course', 'Computer Networking Basics'], ['Course', 'TCP/IP Protocols: A Deep Dive'], ['Track', 'Foundations']] },
  { q: 'certif', hits: [['Page', 'My certificates'], ['Page', 'Verify a certificate'], ['Page', 'Leaderboard']] },
]

function PaletteDemo() {
  const reduce = useReducedMotion()
  const [n, setN] = useState(0)
  const [typed, setTyped] = useState(reduce ? PALETTE[0].q.length : 0)
  const item = PALETTE[n]
  useEffect(() => {
    if (reduce) return undefined
    const done = typed >= item.q.length
    const t = setTimeout(() => {
      if (!done) setTyped(typed + 1)
      else {
        setN((n + 1) % PALETTE.length)
        setTyped(0)
      }
    }, done ? 2600 : 140)
    return () => clearTimeout(t)
  }, [typed, n, item.q.length, reduce])
  const shown = typed >= item.q.length

  return (
    <div className="palette" aria-hidden>
      <div className="flex items-center gap-3 border-b border-line px-4 py-3.5">
        <Search className="size-4 text-mute" />
        <span className="flex-1 font-mono text-[15px] text-paper">{item.q.slice(0, typed)}<span className="loader-cursor text-accent">|</span></span>
        <span className="kbd">Esc</span>
      </div>
      <ul className="p-2">
        {item.hits.map(([kind, name], i) => (
          <li key={name} className={cx('flex items-center gap-3 rounded-lg px-3 py-2.5 text-[15px] transition-opacity duration-300', shown ? 'opacity-100' : 'opacity-0', i === 0 && 'bg-white/[0.06]')} style={{ transitionDelay: `${i * 70}ms` }}>
            <span className="w-14 text-xs text-faint">{kind}</span>
            <span className="truncate">{name}</span>
            {i === 0 && <ArrowRight className="ml-auto size-4 text-accent" />}
          </li>
        ))}
      </ul>
    </div>
  )
}

const bubble = { hide: { opacity: 0, y: 12, scale: 0.96 }, show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.5, ease: EASE } } }

function Bento() {
  return (
    <section className="mx-auto max-w-[84rem] px-5 py-24 sm:px-8 lg:px-12 lg:py-32" aria-labelledby="inside">
      <Reveal className="max-w-3xl">
        <h2 id="inside" className="display text-[clamp(2.2rem,5vw,4.25rem)]"><Words text="Everything a course needs. Nothing to pay for." /></h2>
      </Reveal>
      <div className="bento mt-12">
        <Reveal className="bento-tile bento-palette">
          <div>
            <h3 className="text-xl">Go anywhere with Ctrl+K</h3>
            <p className="mt-2 max-w-md text-mute">Search every course, track and page from the keyboard, wherever you are on the site.</p>
          </div>
          <PaletteDemo />
        </Reveal>
        <Reveal className="bento-tile bento-tutor" delay={0.06}>
          <h3 className="text-xl">A tutor in every lesson</h3>
          <motion.div className="mt-5 space-y-3 text-[14.5px]" aria-hidden initial="hide" whileInView="show" viewport={{ once: true, amount: 0.6 }} transition={{ staggerChildren: 0.9, delayChildren: 0.3 }}>
            <motion.p variants={bubble} className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-white/[0.07] px-4 py-2.5">Why does <code className="font-mono text-accent-hi">' OR '1'='1</code> return every row?</motion.p>
            <motion.div variants={bubble} className="flex gap-2.5">
              <span className="icon-disc size-8 shrink-0"><Bot className="size-4" /></span>
              <p className="rounded-2xl rounded-tl-md border border-line px-4 py-2.5 text-paper/90">The quote ends the string early, and '1'='1' is true for every row, so the filter stops filtering.</p>
            </motion.div>
          </motion.div>
        </Reveal>
        <Reveal className="bento-tile bento-xp" delay={0.12}>
          <div className="flex items-center gap-5" aria-hidden>
            <svg viewBox="0 0 80 80" className="size-24 shrink-0 -rotate-90">
              <circle cx="40" cy="40" r="34" fill="none" stroke="var(--color-line)" strokeWidth="6" />
              <motion.circle cx="40" cy="40" r="34" fill="none" stroke="var(--accent)" strokeWidth="6" strokeLinecap="round" strokeDasharray="213.6" initial={{ strokeDashoffset: 213.6 }} whileInView={{ strokeDashoffset: 59.8 }} viewport={{ once: true }} transition={{ duration: 1.6, ease: EASE, delay: 0.2 }} />
              <text x="40" y="47" textAnchor="middle" transform="rotate(90 40 40)" className="fill-paper font-display text-[22px] font-semibold">8</text>
            </svg>
            <div>
              <p className="font-display text-2xl font-semibold">Operator</p>
              <p className="text-sm text-mute"><CountUp value={2965} /> XP</p>
              <p className="mt-2 flex items-center gap-1.5 text-sm text-accent-hi"><Flame className="size-4" /> 5-day streak</p>
            </div>
          </div>
          <h3 className="mt-6 text-xl">XP, levels and streaks</h3>
          <p className="mt-1.5 text-mute">Lessons and quizzes earn XP. Keep a daily streak and climb the board.</p>
        </Reveal>
        <Reveal className="bento-tile bento-quiz" delay={0.06}>
          <h3 className="text-xl">Quizzes graded on the server</h3>
          <p className="mt-2 text-mute">Scores can't be changed in the browser, and every answer is explained.</p>
          <div className="mt-6 rounded-xl border border-line-soft bg-deep/60 p-4" aria-hidden>
            <p className="font-medium">Which query is safe from SQL injection?</p>
            <ul className="mt-3 space-y-2 text-[14.5px]">
              <li className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-mute ring-1 ring-line-soft"><X className="size-4 text-fail" /> Building the query with string concatenation</li>
              <motion.li className="flex items-center gap-2.5 rounded-lg px-3 py-2 ring-1" initial={{ backgroundColor: 'rgb(52 211 153 / 0)', boxShadow: 'inset 0 0 0 0 rgb(52 211 153 / 0)' }} whileInView={{ backgroundColor: 'rgb(52 211 153 / 0.1)', boxShadow: 'inset 0 0 0 1px rgb(52 211 153 / 0.5)' }} viewport={{ once: true, amount: 1 }} transition={{ duration: 0.5, delay: 0.7 }}><Check className="size-4 text-pass" /> A parameterized query with $1 placeholders</motion.li>
              <li className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-mute ring-1 ring-line-soft"><X className="size-4 text-fail" /> Escaping quotes by hand</li>
            </ul>
          </div>
        </Reveal>
        <Reveal className="bento-tile bento-map" delay={0.12}>
          <h3 className="text-xl">A mission map for each course</h3>
          <p className="mt-2 text-mute">Lessons laid out as a path, so you always see what is done and what comes next.</p>
          <motion.ol className="mission" aria-hidden initial="hide" whileInView="show" viewport={{ once: true, amount: 0.8 }} transition={{ staggerChildren: 0.1 }}>
            {['done', 'done', 'done', 'now', 'next', 'next'].map((state, i) => (
              <motion.li key={i} variants={{ hide: { opacity: 0, scale: 0.8 }, show: { opacity: 1, scale: 1 } }} transition={{ duration: 0.5, ease: EASE }} className={cx('mission-node', `is-${state}`)}>
                {state === 'done' ? <Check className="size-4" /> : state === 'next' ? <Lock className="size-3.5" /> : i + 1}
              </motion.li>
            ))}
          </motion.ol>
        </Reveal>
      </div>
    </section>
  )
}

/** Every track as a line of large type; the offensive one is set in red. */
function Tracks({ categories }) {
  const total = categories.data?.reduce((n, c) => n + c.courseCount, 0)
  const max = Math.max(1, ...(categories.data ?? []).map((c) => c.courseCount))
  return (
    <section className="mx-auto max-w-[84rem] px-5 py-24 sm:px-8 lg:px-12 lg:py-32" aria-labelledby="tracks">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <Reveal>
          <h2 id="tracks" className="display text-[clamp(2.2rem,5vw,4.25rem)]"><Words text="Pick a track." /></h2>
          <p className="mt-4 max-w-md text-lg text-mute">{categories.data ? `${categories.data.length} tracks and ${total} courses` : 'Tracks'}, from networking basics to malware analysis. All of them free.</p>
        </Reveal>
        <Link to="/courses" className="group inline-flex items-center gap-2 font-medium text-accent-hi hover:text-paper">View all courses <ArrowRight className="transition-transform group-hover:translate-x-1" size={17} aria-hidden /></Link>
      </div>
      {categories.error && <Button className="mt-10" variant="secondary" onClick={categories.reload}>Retry loading tracks</Button>}
      {!categories.error && !categories.data && <div className="mt-10 space-y-3">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-16" />)}</div>}
      <ul className="track-index mt-12">
        {(categories.data ?? []).map((c, i) => {
          const Icon = iconFor(c.icon)
          return (
            <motion.li key={c.id} data-side={sideOf(c.slug)} initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.6 }} transition={{ duration: 0.7, ease: EASE, delay: (i % 4) * 0.05 }}>
              <Link to={`/courses?category=${c.slug}`} className="track-line group">
                <Icon className="track-icon" strokeWidth={1.5} aria-hidden />
                <span className="track-name">{c.name}</span>
                <span className="track-desc">{c.description}</span>
                <span className="track-count">
                  {c.courseCount} {c.courseCount === 1 ? 'course' : 'courses'}
                  <span className="track-meter" aria-hidden><motion.span initial={{ scaleX: 0 }} whileInView={{ scaleX: c.courseCount / max }} viewport={{ once: true }} transition={{ duration: 1.1, ease: EASE, delay: 0.25 }} /></span>
                </span>
                <ArrowUpRight className="track-arrow" size={22} aria-hidden />
              </Link>
            </motion.li>
          )
        })}
      </ul>
    </section>
  )
}

/** The scoreboard and the certificate check side by side. */
function Proof() {
  const leaders = useApi('/leaderboard', { params: { limit: 5 } })
  const navigate = useNavigate()
  const [code, setCode] = useState('')
  const top = leaders.data?.[0]?.xp || 1
  return (
    <section className="mx-auto grid max-w-[84rem] grid-cols-[minmax(0,1fr)] gap-5 px-5 pb-24 sm:px-8 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:px-12 lg:pb-32">
      <Reveal className="panel p-5 sm:p-8" aria-labelledby="leaders">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 id="leaders" className="text-2xl sm:text-3xl">Top learners</h2>
          <Link to="/leaderboard" className="text-sm font-medium text-accent-hi hover:text-paper">Full leaderboard</Link>
        </div>
        {leaders.error && <Button className="mt-6" variant="secondary" onClick={leaders.reload}>Retry loading leaderboard</Button>}
        {!leaders.error && !leaders.data && <div className="mt-6 space-y-3">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-12" />)}</div>}
        <ol className="mt-6">
          {(leaders.data ?? []).map((u, i) => (
            <li key={u.id} className="score-row">
              <span className={cx('w-6 font-display text-lg font-semibold tabular-nums', i === 0 ? 'text-accent' : 'text-faint')}>{u.rank}</span>
              <Avatar user={u} size="size-10" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{u.fullName}</span>
                <span className="score-bar" aria-hidden><motion.span initial={{ scaleX: 0 }} whileInView={{ scaleX: u.xp / top }} viewport={{ once: true }} transition={{ duration: 1.1, ease: EASE, delay: 0.1 + i * 0.08 }} /></span>
              </span>
              {u.streak > 0 && <span className="hidden items-center gap-1 text-sm text-mute sm:flex" title={`${u.streak}-day streak`}><Flame className="size-4 text-accent" aria-hidden />{u.streak}</span>}
              <span className="shrink-0 text-right font-display font-semibold tabular-nums sm:w-24"><CountUp value={u.xp} /> <span className="text-sm font-normal text-mute">XP</span></span>
            </li>
          ))}
        </ol>
      </Reveal>
      <Reveal className="panel flex flex-col p-5 sm:p-8" delay={0.08}>
        <ShieldCheck className="size-9 text-accent" strokeWidth={1.4} aria-hidden />
        <h2 id="check" className="mt-5 text-2xl sm:text-3xl">Check a certificate</h2>
        <p className="mt-3 text-mute">Every certificate carries a code. Enter it to see who earned it, for which course and when.</p>
        <form
          className="mt-auto flex gap-1.5 rounded-full bg-deep/80 p-1.5 ring-1 ring-line transition-shadow focus-within:ring-accent max-lg:mt-8 lg:mt-10"
          aria-labelledby="check"
          onSubmit={(e) => {
            e.preventDefault()
            if (code.trim()) navigate(`/verify/${encodeURIComponent(code.trim().toUpperCase())}`)
          }}
        >
          <label htmlFor="cert-code" className="sr-only">Certificate code</label>
          <input id="cert-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="CH-1A2B-3C4D" className="min-w-0 flex-1 rounded-full bg-transparent px-4 font-mono uppercase outline-none placeholder:text-faint" />
          <Button type="submit">Verify</Button>
        </form>
      </Reveal>
    </section>
  )
}

function StartNow() {
  const { user } = useAuth()
  const ref = useRef(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end end'] })
  const spread = useTransform(scrollYProgress, [0, 1], [0.6, 1])
  return (
    <section ref={ref} className="final" aria-labelledby="start">
      <motion.div className="final-bg" style={{ scale: spread }} aria-hidden>
        <div className="hero-glow is-attack" />
        <div className="hero-glow is-defend" />
        <div className="hero-seam"><span /></div>
      </motion.div>
      <div className="relative z-10 px-5 text-center">
        <h2 id="start" className="display final-title">
          <span data-side="attack"><Words text="Pick a side." /></span>
          <span data-side="defend"><Words text="Learn both." delay={0.25} /></span>
        </h2>
        <Reveal className="hero-foot" delay={0.3}>
          <p className="hero-lede">Your first lesson takes about ten minutes. Start with the attack; the defence comes right after.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button size="lg" to={user ? '/dashboard' : '/register'}>{user ? 'Open your dashboard' : 'Create a free account'}</Button>
            <Button size="lg" variant="secondary" to="/courses" icon={BookOpen}>Browse courses</Button>
          </div>
        </Reveal>
      </div>
    </section>
  )
}

export default function Landing() {
  useDocumentTitle()
  const categories = useApi('/categories')

  return (
    <div className="overflow-x-clip">
      <ScrollMeter />
      <Hero />
      <Story categories={categories} />
      <Bento />
      <Tracks categories={categories} />
      <Proof />
      <StartNow />
    </div>
  )
}
