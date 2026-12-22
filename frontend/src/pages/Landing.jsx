import { AnimatePresence, animate, motion, useInView, useReducedMotion, useTransform } from 'framer-motion'
import Lenis from 'lenis'
import { ArrowUpRight, Award, BookOpen, Bot, Crosshair, Flame, Globe, ListChecks, Minus, Plus, Scan, ShieldCheck, TriangleAlert } from 'lucide-react'
import { Fragment, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { iconFor } from '../components/brand'
import { CourseThumb } from '../components/CourseCard'
import { watchFilm } from '../components/FrameField'
import { useProgress } from '../lib/scroll'
import { Up } from '../components/marks'
import { Avatar, Skeleton, cx } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { homeOf } from '../lib/roles'
import { formatNumber } from '../lib/format'
import { useApi, useDocumentTitle } from '../lib/hooks'

/*
 * The landing page is a set of framed black sections over the scroll film, which plays once from
 * the skull to the crowd between the top of the page and the bottom. Lenis smooths the scroll on
 * this page only.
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
function CountUp({ value }) {
  const ref = useRef(null)
  const seen = useInView(ref, { once: true, amount: 0.6 })
  const reduce = useReducedMotion()
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!seen || reduce) return undefined
    const run = animate(0, value, { duration: 1.6, ease: EASE, onUpdate: (v) => setN(Math.round(v)) })
    return () => run.stop()
  }, [seen, value, reduce])
  return <span ref={ref}>{formatNumber(reduce ? value : n)}</span>
}

/** One word of the statement, brightening as the scroll passes its place in the sentence. */
function ScrollWord({ progress, range, children }) {
  const opacity = useTransform(progress, range, [0.18, 1])
  return <motion.span style={{ opacity }}>{children}</motion.span>
}

/** Brings a section up to full size as it scrolls in, tied to the scroll rather than a timer. */
function ScrollIn({ className, children }) {
  const ref = useRef(null)
  const reduce = useReducedMotion()
  const scrollYProgress = useProgress(ref, [['start', 1], ['start', 0.62]])
  const y = useTransform(scrollYProgress, [0, 1], [110, 0])
  const scale = useTransform(scrollYProgress, [0, 1], [0.93, 1])
  const opacity = useTransform(scrollYProgress, [0, 0.7], [0.15, 1])
  return (
    <div ref={ref}>
      <motion.div className={className} style={reduce ? undefined : { y, scale, opacity }}>{children}</motion.div>
    </div>
  )
}

/** Two rows of topics in outline type that slide against each other with the scroll. */
function Band() {
  const ref = useRef(null)
  const reduce = useReducedMotion()
  const scrollYProgress = useProgress(ref, [['start', 1], ['end', 0]])
  const left = useTransform(scrollYProgress, [0, 1], ['0%', '-38%'])
  const right = useTransform(scrollYProgress, [0, 1], ['-38%', '0%'])
  const row = (words, x, solid) => (
    <motion.p className={cx('lp-band-row', solid && 'is-solid')} style={reduce ? undefined : { x }}>
      {[0, 1].map((k) => <Fragment key={k}>{words.map((w) => <span key={w}>{w}<i>+</i></span>)}</Fragment>)}
    </motion.p>
  )
  return (
    <div ref={ref} className="lp-band" aria-hidden>
      {row(['SQL injection', 'Phishing', 'Cryptography', 'Malware', 'Cloud'], left, true)}
      {row(['Forensics', 'Zero trust', 'Pentesting', 'Networks', 'Incident response'], right)}
    </div>
  )
}

/** An open stretch of the film, held on screen while one statement fills in word by word. */
function Scene({ text, right }) {
  const ref = useRef(null)
  const reduce = useReducedMotion()
  const scrollYProgress = useProgress(ref, [['start', 0.35], ['end', 1]])
  const x = useTransform(scrollYProgress, [0, 1], [right ? 70 : -70, 0])
  const words = text.split(' ')
  return (
    <section ref={ref} className="lp-scene">
      <div className="lp-wrap">
        <motion.p style={reduce ? undefined : { x }} className={cx('lp-statement', right && 'lg:ml-auto')}>
          {reduce ? text : words.map((w, i) => (
            <Fragment key={i}>
              <ScrollWord progress={scrollYProgress} range={[(i / words.length) * 0.8, ((i + 1) / words.length) * 0.8]}>{w}</ScrollWord>{' '}
            </Fragment>
          ))}
        </motion.p>
      </div>
    </section>
  )
}

/** Section title, uncovered by a red bar the first time it is seen. */
function Title({ n, id, children }) {
  const ref = useRef(null)
  const seen = useInView(ref, { once: true, amount: 0.8 })
  return <h2 ref={ref} id={id} className="lp-title"><span>/{n}</span><em className={cx('uncover', seen && 'is-in')}>{children}</em></h2>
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

/** The live lesson: real vulnerable code, the payload typed in, what it does, then the fix. */
function LiveLesson() {
  const [scenario, setScenario] = useState(0)
  const { side, running, pick, hold } = useSides('attack', 6200, () => setScenario((n) => (n + 1) % SCENARIOS.length))
  const s = SCENARIOS[scenario]
  const v = s[side]
  const input = v.code.find((l) => l.t === 'payload' || l.t === 'safe')
  const typed = 0.5 + input.s.length * 0.024
  const ResultIcon = side === 'attack' ? TriangleAlert : ShieldCheck

  return (
    <div className="demo" data-side={side} {...hold}>
      <div className="demo-window">
        <div className="demo-tabs" role="tablist" aria-label="Topic">
          {SCENARIOS.map((sc, i) => (
            <button key={sc.id} type="button" role="tab" aria-selected={i === scenario} onClick={() => { pick(); setScenario(i) }} className={cx('demo-tab', i === scenario && 'is-on')}>{sc.short}</button>
          ))}
        </div>

        <div className="demo-toolbar">
          <div className="demo-toggle" role="group" aria-label="Side">
            {SIDES.map(({ id, label, icon: Icon }) => (
              <button key={id} type="button" data-side={id} aria-pressed={side === id} onClick={() => pick(id)} className={cx('demo-side', side === id && 'is-on')}>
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
              <p><span className="text-accent-hi">Tutor: </span>{v.tutor}</p>
            </motion.div>
          </motion.div>
        </AnimatePresence>

        <span className="demo-timer" aria-hidden>{running && <span key={`${scenario}-${side}`} style={{ animationDuration: '6.2s' }} />}</span>
      </div>
    </div>
  )
}

/* ---- hero -------------------------------------------------------------------------------- */

const pad = (n) => String(n).padStart(3, '0')

/** Readouts around the skull. Every figure is real: frames loaded, the frame on screen, the scroll. */
function Hud() {
  const load = useRef(null)
  const frame = useRef(null)
  const pct = useRef(null)
  useEffect(() => watchFilm((f) => {
    // Past the hero nobody sees the readout, and changing its text would cost layout work.
    if (!load.current || window.innerWidth < 1024 || f.hidden) return
    const done = Math.round((f.loaded / f.total) * 100)
    load.current.textContent = done >= 100 ? '100% ready' : `${done}%`
    frame.current.textContent = pad(f.frame + 1)
    pct.current.textContent = `${Math.round((f.frame / 383) * 100)}%`
  }), [])
  return (
    <div className="lp-hud" aria-hidden>
      <p className="top-8 left-8">&gt; Loading frames<br /><span ref={load} className="text-accent-hi">0%</span></p>
      <Globe className="top-8 right-8 size-9" strokeWidth={1} />
      <p className="top-[26%] left-8 text-xl font-semibold text-accent-hi">/01</p>
      <span className="lp-barcode bottom-12 left-8" />
      <div className="lp-coord right-8 bottom-28">
        Frame: <span ref={frame}>001</span><br />Total: 384<br />Scroll: <span ref={pct}>0%</span>
      </div>
      <p className="right-8 bottom-10">//scroll to play</p>
    </div>
  )
}

function Hero() {
  const { user } = useAuth()
  const ref = useRef(null)
  const reduce = useReducedMotion()
  const scrollYProgress = useProgress(ref, [['start', 0], ['end', 0]])
  const y = useTransform(scrollYProgress, [0, 1], [0, -140])
  const opacity = useTransform(scrollYProgress, [0, 0.7], [1, 0])
  const fade = (delay) => ({ initial: { opacity: 0, y: 18 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.8, ease: EASE, delay } })
  return (
    <section ref={ref} className="lp-hero" aria-labelledby="hero-title">
      <div className="lp-rail" aria-hidden><span className="text-accent-hi">Learn both sides of security</span><span>2026</span></div>
      <div className="lp-hero-copy">
        <motion.div style={reduce ? undefined : { y, opacity }}>
        <h1 id="hero-title" className="lp-h1">
          <span data-text="See the attack."><em className="uncover is-in">See the attack.</em></span>{' '}
          <span data-text="Write the fix."><em className="uncover is-in [animation-delay:0.18s] after:[animation-delay:0.18s]">Write the fix.</em></span>
        </h1>
        <motion.p className="lp-sub" {...fade(0.15)}>Security isn&apos;t a theory.<br />It&apos;s <b>hands-on</b>.</motion.p>
        <motion.p className="lp-lede mt-5 max-w-[34rem]!" {...fade(0.22)}>
          Every lesson runs a real attack, explains why it works, then walks you through the fix, with an AI tutor beside you the whole way. All of it is free.
        </motion.p>
        <motion.div className="mt-9 flex flex-wrap gap-4" {...fade(0.3)}>
          <Link to={user ? homeOf(user) : '/register'} className="lp-btn">{user ? 'Open dashboard' : 'Start learning'}<ArrowUpRight className="size-5" aria-hidden /></Link>
          <a href="#lesson" className="lp-btn is-ghost">Watch a lesson<Scan className="size-5" aria-hidden /></a>
        </motion.div>
        </motion.div>
      </div>
      <Hud />
    </section>
  )
}

/* ---- sections ------------------------------------------------------------------------------ */

const INCLUDED = [
  { icon: BookOpen, title: 'Short lessons', text: 'The attack, why it works, then the fix. Your place is saved.' },
  { icon: Bot, title: 'AI tutor', text: 'Ask about the code in front of you, in every lesson.' },
  { icon: ListChecks, title: 'Fair quizzes', text: 'Graded on the server. Every answer is explained.' },
  { icon: Award, title: 'Certificates', text: 'Each one has a code that anyone can check.' },
  { icon: Flame, title: 'XP and streaks', text: 'Level up, keep a streak and climb the leaderboard.' },
]

function Included() {
  return (
    <section className="lp-sec" aria-labelledby="inside">
      <div className="lp-wrap">
        <ScrollIn className="frame lp-pad">
          <Title n="02" id="inside">Inside every course</Title>
          <ul className="lp-five">
            {INCLUDED.map(({ icon: Icon, title, text }) => (
              <li key={title}><Icon strokeWidth={1} aria-hidden /><h3>{title}</h3><p>{text}</p></li>
            ))}
          </ul>
        </ScrollIn>
      </div>
    </section>
  )
}

function Lesson() {
  return (
    <section id="lesson" className="lp-sec" aria-labelledby="lesson-title">
      <div className="lp-wrap">
        <ScrollIn className="frame lp-pad lp-split">
          <div>
            <Title n="03" id="lesson-title">One bug, both sides</Title>
            <p className="lp-lede mt-5">This is how a lesson works. Pick a topic, watch the payload land, then switch to the defence and see the same input do nothing.</p>
            <p className="mt-5 text-sm text-faint">The code comes from the SQL injection, XSS and authentication courses.</p>
          </div>
          <LiveLesson />
        </ScrollIn>
      </div>
    </section>
  )
}

/**
 * On wide screens the section is held while the scroll carries the cards sideways. On phones and
 * under reduced motion it is a plain row to swipe.
 */
function Courses({ courses }) {
  const section = useRef(null)
  const track = useRef(null)
  const reduce = useReducedMotion()
  const [travel, setTravel] = useState(0)
  const top = [...(courses.data?.items ?? [])].sort((a, b) => b.enrollmentCount - a.enrollmentCount).slice(0, 8)
  const count = top.length
  useEffect(() => {
    const measure = () => {
      const el = track.current
      setTravel(!reduce && window.innerWidth >= 1024 && window.innerHeight >= 600 ? Math.max(0, el.scrollWidth - el.parentElement.clientWidth) : 0)
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [count, reduce])
  const scrollYProgress = useProgress(section, [['start', 0], ['end', 1]])
  const x = useTransform(scrollYProgress, (p) => -p * travel)
  return (
    <section ref={section} className={cx('lp-gallery', travel > 0 && 'is-held')} style={travel > 0 ? { height: `calc(100svh + ${travel}px)` } : undefined} aria-labelledby="popular">
      <div className="lp-gallery-view">
        <span className="lp-plus left-3" aria-hidden /><span className="lp-plus right-3" aria-hidden />
        <div className="lp-wrap flex flex-wrap items-end justify-between gap-4">
          <Title n="04" id="popular">Popular courses</Title>
          <Link to="/courses" className="lp-link">All courses</Link>
        </div>
        {courses.error && <div className="lp-wrap"><button type="button" className="lp-btn is-ghost mt-8" onClick={courses.reload}>Retry loading courses</button></div>}
        <div className="lp-gallery-lane">
          <motion.ul ref={track} className="lp-courses" style={travel > 0 ? { x } : undefined}>
            {!courses.data && !courses.error && Array.from({ length: 4 }, (_, i) => <li key={i}><Skeleton className="h-80" /></li>)}
            {top.map((c) => (
              <li key={c.id}>
                <Link to={`/courses/${c.slug}`} className="lp-course group">
                  <CourseThumb course={c} className="aspect-[16/10.5]" />
                  <span className="lp-course-foot">
                    <span><b>{c.title}</b><small>{c.category?.name}, {c.lessonCount} lessons</small></span>
                    <ArrowUpRight className="size-6" aria-hidden />
                  </span>
                </Link>
              </li>
            ))}
          </motion.ul>
        </div>
        {travel > 0 && <div className="lp-wrap"><div className="lp-gallery-bar" aria-hidden><motion.span style={{ scaleX: scrollYProgress }} /></div></div>}
      </div>
    </section>
  )
}

const STEPS = [
  { title: 'Watch the attack land', text: 'The lesson opens with a real exploit: the vulnerable code, the payload and what an attacker walks away with.' },
  { title: 'Understand why it works', text: 'Plain-language explanations take the attack apart, so you can spot the same mistake in other code.' },
  { title: 'Write the fix', text: 'The defence comes right after, with code you can copy and the reason the fix holds.' },
  { title: 'Pass the quiz', text: 'Quizzes are graded on the server and explained answer by answer. Lessons and quizzes earn XP.' },
  { title: 'Earn the certificate', text: 'Finish every lesson and quiz to get a certificate with a code that anyone can check.' },
]

function Step({ step, i }) {
  const ref = useRef(null)
  const on = useInView(ref, { margin: '0px 0px -45% 0px' })
  const reduce = useReducedMotion()
  const scrollYProgress = useProgress(ref, [['start', 1], ['start', 0.7]])
  const x = useTransform(scrollYProgress, [0, 1], [120, 0])
  const opacity = useTransform(scrollYProgress, [0, 1], [0, 1])
  return (
    <li ref={ref} className={cx('lp-step', on && 'is-on')}>
      <motion.div className="lp-step-card" style={reduce ? undefined : { x, opacity }}>
        <h3><span>{i + 1}</span>{step.title}</h3>
        <p>{step.text}</p>
      </motion.div>
    </li>
  )
}

function HowItWorks() {
  const list = useRef(null)
  const scrollYProgress = useProgress(list, [['start', 0.6], ['end', 0.6]])
  return (
    <section className="lp-sec" aria-labelledby="how-title">
      <div className="lp-wrap lp-how">
        <Up className="lp-how-head frame lp-pad">
          <Title n="05" id="how-title">From attack to proof</Title>
          <p className="lp-lede mt-5">Every course takes the same five steps, from the first exploit to proof that you can stop it.</p>
        </Up>
        <ol ref={list} className="lp-steps">
          <span className="lp-line" aria-hidden><motion.span style={{ scaleY: scrollYProgress }} /></span>
          {STEPS.map((s, i) => <Step key={s.title} step={s} i={i} />)}
        </ol>
      </div>
    </section>
  )
}

function Tracks({ categories }) {
  return (
    <section className="lp-sec" aria-labelledby="tracks">
      <div className="lp-wrap">
        <ScrollIn className="frame lp-pad">
          <Title n="06" id="tracks">Learning tracks</Title>
          {categories.error && <button type="button" className="lp-btn is-ghost mt-8" onClick={categories.reload}>Retry loading tracks</button>}
          <ul className="lp-tracks">
            {!categories.data && !categories.error && Array.from({ length: 6 }, (_, i) => <li key={i}><Skeleton className="h-16" /></li>)}
            {(categories.data ?? []).map((c) => {
              const Icon = iconFor(c.icon)
              return (
                <li key={c.id}>
                  <Link to={`/courses?category=${c.slug}`} className="lp-track">
                    <Icon strokeWidth={1.6} aria-hidden /><b>{c.name}</b><span>{c.courseCount} {c.courseCount === 1 ? 'course' : 'courses'}</span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </ScrollIn>
      </div>
    </section>
  )
}

const uptime = (s) => (s >= 86400 ? `${Math.floor(s / 86400)}d ${Math.floor((s % 86400) / 3600)}h` : s >= 3600 ? `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m` : `${Math.max(1, Math.floor(s / 60))}m`)

/** Start, live platform status (from /health and the catalog) and the certificate check. */
function Cells({ categories, courses }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [code, setCode] = useState('')
  const health = useApi('/health')
  const h = health.data
  const items = courses.data?.items
  const rows = [
    ['Courses', courses.data && <CountUp value={courses.data.total} />],
    ['Lessons', items && <CountUp value={items.reduce((n, c) => n + c.lessonCount, 0)} />],
    ['Tracks', categories.data && <CountUp value={categories.data.length} />],
    ['Database reply', h && `${h.dbLatencyMs} ms`],
    ['Server uptime', h && uptime(h.uptimeSeconds)],
  ]
  return (
    <section className="lp-sec">
      <div className="lp-wrap">
        <ScrollIn className="frame lp-cells">
          <div className="lp-cell">
            <Title n="07">Your first lesson takes ten minutes</Title>
            <p className="lp-lede">Create a free account, pick a track and start with the attack. The fix comes right after.</p>
            <div><Link to={user ? homeOf(user) : '/register'} className="lp-btn">{user ? 'Open dashboard' : 'Create account'}<ArrowUpRight className="size-5" aria-hidden /></Link></div>
          </div>
          <div className="lp-cell">
            <Title n="08">Platform status</Title>
            <dl className="lp-status">
              {rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v || '...'}</dd></div>)}
            </dl>
            <p className="lp-state" role="status">{h ? 'All systems are up' : health.error ? 'The server cannot be reached right now' : 'Checking the server...'}</p>
          </div>
          <div className="lp-cell">
            <Title n="09">Check a certificate</Title>
            <p className="lp-lede">Enter the code on a CipherHall certificate to confirm the name, the course and the date.</p>
            <form className="lp-verify" onSubmit={(e) => { e.preventDefault(); if (code.trim()) navigate(`/verify/${encodeURIComponent(code.trim().toUpperCase())}`) }}>
              <label htmlFor="verify-code" className="sr-only">Certificate code</label>
              <input id="verify-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="CH-1A2B-3C4D" autoComplete="off" spellCheck="false" />
              <button type="submit" className="lp-btn">Check<ArrowUpRight className="size-5" aria-hidden /></button>
            </form>
            <div className="hazard" aria-hidden />
          </div>
        </ScrollIn>
      </div>
    </section>
  )
}

function Leaders() {
  const leaders = useApi('/leaderboard', { params: { limit: 5 } })
  const top = leaders.data?.[0]?.xp || 1
  return (
    <Up className="frame lp-pad">
      <Title n="10">Top learners</Title>
      {leaders.error && <button type="button" className="lp-btn is-ghost mt-6" onClick={leaders.reload}>Retry loading the leaderboard</button>}
      {!leaders.error && !leaders.data && <div className="mt-6 space-y-3">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-11" />)}</div>}
      <ol className="mt-5">
        {(leaders.data ?? []).map((u, i) => (
          <li key={u.id} className="lp-leader">
            <span className={cx('w-6 text-lg font-bold tabular-nums', i === 0 ? 'text-accent' : 'text-faint')}>{u.rank}</span>
            <Avatar user={u} size="size-9" />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{u.fullName}</span>
              <span className="lp-leader-bar" aria-hidden><motion.span initial={{ scaleX: 0 }} whileInView={{ scaleX: u.xp / top }} viewport={{ once: true }} transition={{ duration: 1.2, ease: EASE, delay: i * 0.08 }} /></span>
            </span>
            <span className="shrink-0 text-right font-semibold tabular-nums">{formatNumber(u.xp)} <span className="text-sm font-normal text-mute">XP</span></span>
          </li>
        ))}
      </ol>
      <Link to="/leaderboard" className="lp-link mt-5 inline-block">Full leaderboard</Link>
    </Up>
  )
}

const FAQ = [
  ['Is CipherHall really free?', 'Yes. Every course, quiz and certificate is free. You only need an account to save your progress, earn XP and receive certificates.'],
  ['Do I need any experience?', 'No. Start with the Foundations track: lessons explain each idea before they use it, and every course is marked Beginner, Intermediate or Advanced.'],
  ['Is it legal to learn attacks?', 'The lessons show how attacks work so that you can defend against them. Only ever test systems you own or have written permission to test.'],
  ['How does the AI tutor work?', 'Each lesson has a tutor panel. It answers from that lesson\'s content, so its answers stay on the topic you are studying.'],
  ['How are quizzes graded?', 'Your answers are sent to the server, which checks them and records the score, so a score cannot be changed in the browser. The correct answers and explanations open up once you pass.'],
]

function Faq() {
  const [open, setOpen] = useState(0)
  return (
    <Up className="frame lp-pad">
      <Title n="11">Questions</Title>
      <ul className="lp-faq mt-6">
        {FAQ.map(([q, a], i) => {
          const isOpen = open === i
          const Icon = isOpen ? Minus : Plus
          return (
            <li key={q}>
              <button type="button" aria-expanded={isOpen} aria-controls={`faq-${i}`} onClick={() => setOpen(isOpen ? -1 : i)} className="lp-faq-q">{q}<Icon className="size-5" aria-hidden /></button>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div id={`faq-${i}`} initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.4, ease: EASE }} className="overflow-hidden">
                    <p className="lp-faq-a">{a}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </li>
          )
        })}
      </ul>
    </Up>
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
      <Included />
      <Scene text="Behind every breach is a mistake someone could have fixed." />
      <Lesson />
      <Band />
      <Courses courses={courses} />
      <Scene right text="Think like the attacker. Build like the defender." />
      <HowItWorks />
      <Tracks categories={categories} />
      <Cells categories={categories} courses={courses} />
      <section className="lp-sec" aria-label="Leaderboard and questions"><div className="lp-wrap lp-pair"><Leaders /><Faq /></div></section>
      <Scene text="The network is waiting. Learn to protect it." />
    </div>
  )
}
