import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll } from 'framer-motion'
import { ArrowRight, ArrowUpRight, BookOpen, Bot, Check, Crosshair, Flame, Lock, Search, ShieldCheck, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { LogoMark, iconFor } from '../components/brand'
import { Avatar, Button, EASE, Reveal, Skeleton, cx } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { setDotScene } from '../lib/dotScene'
import { formatNumber } from '../lib/format'
import { useApi, useDocumentTitle } from '../lib/hooks'
import { sideOf } from '../lib/side'

/*
 * The landing page is built around one idea: every topic has a red team (attack) and a blue team
 * (defence). The 3D dot object behind the page shows it literally: in split mode its left half is red,
 * its right half blue, with a flickering front line down the middle.
 *
 * Sections marked data-dots have a stage (an element marked data-stage) where the object sits and
 * scrolls with the page. The stage nearest the middle of the screen wins.
 */
const SCENES = {
  hero: { shape: 'shield', scale: 1.28, tone: 'split' },
  story: { shape: 'lock-open', scale: 1.05, tone: 'attack' },
  start: { shape: 'shield', scale: 1.25, tone: 'split' },
}
const live = { root: null, active: 'hero', extra: {} }

function showScene() {
  const id = live.active
  const anchor = live.root?.querySelector(`[data-dots="${id}"] [data-stage]`) ?? null
  // On a phone the closing object sits right behind the text, so it stays quieter there.
  const quiet = id === 'start' && window.innerWidth < 768 ? { opacity: 0.5 } : null
  setDotScene({ ...SCENES[id], anchor, ...quiet, ...live.extra[id] })
}

/** Lets a section change its object while it is on screen. */
function patchScene(id, extra) {
  live.extra[id] = extra
  if (live.active === id && live.root) showScene()
}

/** The stage nearest the middle of the screen decides which object the dots form, and where. */
function useDotSections(ref) {
  useEffect(() => {
    live.root = ref.current
    live.active = 'hero'
    showScene()
    let frame = 0
    const pick = () => {
      frame = 0
      const mid = window.innerHeight / 2
      let best = live.active
      let bestDist = Infinity
      ref.current?.querySelectorAll('[data-dots]').forEach((section) => {
        const r = (section.querySelector('[data-stage]') ?? section).getBoundingClientRect()
        const dist = r.top > mid ? r.top - mid : r.bottom < mid ? mid - r.bottom : 0
        if (dist < bestDist) {
          bestDist = dist
          best = section.dataset.dots
        }
      })
      if (best !== live.active) {
        live.active = best
        showScene()
      }
    }
    const onScroll = () => {
      frame ||= requestAnimationFrame(pick)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      live.root = null
    }
  }, [ref])
}

/** An empty place for the 3D object; the dot field draws into it. */
function Stage({ className = 'relative' }) {
  return <div data-stage className={className} aria-hidden />
}

/** Three real lesson topics, each shown from both sides. */
const SCENARIOS = [
  {
    id: 'sqli',
    name: 'SQL injection',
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
    name: 'Cross-site scripting',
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
    name: 'Password storage',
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
  { id: 'defend', label: 'Defend', icon: ShieldCheck },
  { id: 'attack', label: 'Attack', icon: Crosshair },
]

function CodeLine({ line }) {
  if (line.t === 'blank') return <span className="block h-[1.6em]" />
  const tone = { comment: 'text-faint', code: 'text-paper', payload: 'text-accent-hi', safe: 'text-accent-hi' }[line.t]
  return <span className={cx(line.inline ? 'inline' : 'block', 'break-all whitespace-pre-wrap', tone)}>{line.s}</span>
}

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
  useEffect(() => {
    if (touched || paused || reduce) return
    const t = setTimeout(() => {
      if (side !== first) cycle.current?.()
      setSide(side === 'attack' ? 'defend' : 'attack')
    }, every)
    return () => clearTimeout(t)
  }, [side, touched, paused, reduce, every, first])
  return {
    side,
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


/** One vulnerable snippet and its fix, face to face. The side being read opens, the other steps back. */
function TwoSides() {
  const [scenario, setScenario] = useState(0)
  const { side, pick, hold } = useSides('attack', 5200, () => setScenario((n) => (n + 1) % SCENARIOS.length))
  const s = SCENARIOS[scenario]

  return (
    <div {...hold}>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="isolate flex flex-wrap gap-1" role="tablist" aria-label="Topic">
          {SCENARIOS.map((sc, i) => (
            <button
              key={sc.id}
              role="tab"
              aria-selected={i === scenario}
              onClick={() => {
                pick()
                setScenario(i)
              }}
              className={cx('relative rounded-full px-4 py-2 text-[15px] transition-colors', i === scenario ? 'text-paper' : 'text-mute hover:text-paper')}
            >
              {i === scenario && <motion.span layoutId="topic" className="absolute inset-0 -z-10 rounded-full bg-raised ring-1 ring-line ring-inset" transition={{ type: 'spring', stiffness: 420, damping: 36 }} />}
              {sc.name}
            </button>
          ))}
        </div>
        <p className="text-sm text-faint">{s.lesson}</p>
      </div>

      <div className="duel" data-active={side}>
        {SIDES.map(({ id, label, icon: Icon }) => {
          const v = s[id]
          const open = side === id
          return (
            <article key={id} data-side={id} className={cx('duel-side', open && 'is-open')} onClick={() => pick(id)}>
              <button type="button" aria-pressed={open} className="duel-head">
                <Icon className="size-6 text-accent" strokeWidth={1.6} aria-hidden />
                <span className="font-display text-2xl font-medium sm:text-3xl">{label}</span>
              </button>
              <div className="duel-body">
                <div className="duel-inner">
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div key={s.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.3, ease: EASE }}>
                      <pre className="min-h-[10rem] rounded-xl border border-line-soft bg-deep/80 p-4 font-mono text-[12.5px] leading-[1.6] sm:p-5 sm:text-[13.5px]">
                        {v.code.map((l, i) => <CodeLine key={i} line={l} />)}
                      </pre>
                      <p className="mt-3 flex items-center gap-2.5 rounded-xl bg-accent/10 px-4 py-2.5 font-mono text-[12.5px] text-accent-hi ring-1 ring-accent/25 ring-inset">
                        <span className="size-1.5 shrink-0 rounded-full bg-accent" aria-hidden />
                        {v.out}
                      </p>
                      <div className="mt-5 flex gap-3.5">
                        <span className="icon-disc size-9 shrink-0"><Bot className="size-4" aria-hidden /></span>
                        <div>
                          <p className="text-sm text-mute">Lesson tutor</p>
                          <p className="mt-0.5 text-[15px] leading-relaxed text-paper/90">{v.tutor}</p>
                        </div>
                      </div>
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>
            </article>
          )
        })}
        <div className="duel-divider" aria-hidden><span><LogoMark className="size-6" /></span></div>
      </div>
    </div>
  )
}


const TEAMS = [
  { id: 'attack', label: 'Red team' },
  { id: 'split', label: 'Both' },
  { id: 'defend', label: 'Blue team' },
]

/** "Break it." sits over the red half of the shield, "Fix it." over the blue half. */
function Hero() {
  const { user } = useAuth()
  const [chosen, setChosen] = useState('split')
  const [hover, setHover] = useState(null)
  const tone = hover ?? chosen
  useEffect(() => {
    patchScene('hero', { tone })
  }, [tone])

  const line = (team) => ({
    className: cx('hero-line', tone !== 'split' && (tone === team ? 'is-lit' : 'is-dim')),
    'data-side': team,
    onPointerEnter: (e) => e.pointerType === 'mouse' && setHover(team),
    onPointerLeave: () => setHover(null),
  })

  return (
    <section className="hero" data-dots="hero" aria-labelledby="hero-title">
      <Stage className="hero-stage" />
      <motion.div className="hero-copy" initial="hide" animate="show" transition={{ staggerChildren: 0.12, delayChildren: 0.35 }}>
        <motion.h1 id="hero-title" className="display hero-title" variants={{ hide: { opacity: 0, scale: 1.06, filter: 'blur(12px)' }, show: { opacity: 1, scale: 1, filter: 'blur(0px)' } }} transition={{ duration: 1.1, ease: EASE }}>
          <span {...line('attack')}>Break it.</span>
          <span {...line('defend')}>Fix it.</span>
        </motion.h1>
        <motion.div className="hero-foot" variants={{ hide: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0 } }} transition={{ duration: 0.9, ease: EASE }}>
          <p className="hero-lede">Learn how real attacks work, then how to stop them. Guided lessons, an AI tutor in every one, and certificates anyone can verify.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button size="lg" to={user ? '/dashboard' : '/register'}>{user ? 'Open your dashboard' : 'Start learning free'}</Button>
            <Button size="lg" variant="secondary" to="/courses" icon={BookOpen}>Browse courses</Button>
          </div>
        </motion.div>
      </motion.div>
      <div className="hero-switch" role="group" aria-label="Colour the shield by team">
        {TEAMS.map(({ id, label }) => (
          <button key={id} type="button" aria-pressed={chosen === id} onClick={() => setChosen(id)} className={cx('relative rounded-full px-3.5 py-1.5 text-sm font-medium whitespace-nowrap transition-colors sm:px-4', chosen === id ? 'text-paper' : 'text-mute hover:text-paper')}>
            {chosen === id && <motion.span layoutId="hero-team" className={cx('absolute inset-0 -z-10 rounded-full ring-1 ring-inset', id === 'attack' ? 'bg-attack/20 ring-attack/50' : id === 'defend' ? 'bg-defend/20 ring-defend/50' : 'bg-white/10 ring-white/25')} transition={{ type: 'spring', stiffness: 420, damping: 36 }} />}
            {label}
          </button>
        ))}
      </div>
    </section>
  )
}

/** A lesson from start to finish. The object is pinned and changes with each step as the page scrolls. */
const BEATS = [
  { label: 'Attack', shape: 'lock-open', tone: 'attack', title: 'Watch the attack land.', text: 'Every lesson opens with the exploit: the payload, why it works and what the attacker walks away with.' },
  { label: 'Defence', shape: 'lock-closed', tone: 'defend', title: 'Then close the hole.', text: 'The fix comes right after, with code you can copy and a tutor that answers questions about that exact lesson.' },
  { label: 'Quiz', shape: 'chip', tone: 'defend', title: 'Prove you got it.', text: 'Quizzes are graded on the server, so a score cannot be edited in the browser, and every answer is explained.' },
  { label: 'Tracks', shape: 'globe', tone: 'defend', title: 'Go as deep as you like.', text: 'Twelve tracks, from networking basics to cloud, forensics and malware analysis. Every course is free.' },
  { label: 'Proof', shape: 'fingerprint', tone: 'defend', title: 'Leave with proof.', text: 'Finish a course and get a certificate with a code that anyone, an employer included, can check on this site.' },
]

function Story() {
  const ref = useRef(null)
  const reduce = useReducedMotion()
  const [beat, setBeat] = useState(0)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  useMotionValueEvent(scrollYProgress, 'change', (v) => setBeat(Math.min(BEATS.length - 1, Math.max(0, Math.floor(v * BEATS.length)))))
  useEffect(() => {
    const b = BEATS[reduce ? 1 : beat]
    patchScene('story', { shape: b.shape, tone: b.tone })
  }, [beat, reduce])

  const jump = (i) => {
    const el = ref.current
    if (!el) return
    const span = el.offsetHeight - window.innerHeight
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + (span * (i + 0.5)) / BEATS.length, behavior: 'smooth' })
  }

  // Under reduced motion the steps are simply listed, with no pinned scroll.
  if (reduce) {
    return (
      <section ref={ref} data-dots="story" className="mx-auto grid max-w-[84rem] items-center gap-10 px-5 py-24 sm:px-8 lg:grid-cols-2 lg:px-12" aria-labelledby="story-title">
        <div>
          <h2 id="story-title" className="display text-[clamp(2.2rem,5vw,4rem)]">How a lesson works</h2>
          <ol className="mt-10 space-y-8">
            {BEATS.map((b, i) => (
              <li key={b.label} className="flex gap-5">
                <span className="story-num">{i + 1}</span>
                <div><h3 className="text-xl">{b.title}</h3><p className="mt-1 text-mute">{b.text}</p></div>
              </li>
            ))}
          </ol>
        </div>
        <Stage className="h-80 lg:h-[34rem]" />
      </section>
    )
  }

  const b = BEATS[beat]
  return (
    <section ref={ref} data-dots="story" className="story" style={{ height: `${BEATS.length * 85 + 15}svh` }} aria-labelledby="story-title">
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
            <motion.div key={beat} data-side={b.tone} initial={{ opacity: 0, y: 24, filter: 'blur(8px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} exit={{ opacity: 0, y: -16, filter: 'blur(6px)' }} transition={{ duration: 0.45, ease: EASE }}>
              <p className="story-count" aria-hidden><span>{String(beat + 1).padStart(2, '0')}</span> / {String(BEATS.length).padStart(2, '0')}</p>
              <h3 className="display story-title">{b.title}</h3>
              <p className="mt-5 max-w-md text-lg text-mute">{b.text}</p>
            </motion.div>
          </AnimatePresence>
        </div>
        <Stage className="story-stage" />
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

function Bento() {
  return (
    <section className="mx-auto max-w-[84rem] px-5 py-24 sm:px-8 lg:px-12 lg:py-32" aria-labelledby="inside">
      <Reveal className="max-w-3xl">
        <h2 id="inside" className="display text-[clamp(2.2rem,5vw,4.25rem)]">Everything a course needs. Nothing to pay for.</h2>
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
          <div className="mt-5 space-y-3 text-[14.5px]" aria-hidden>
            <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-white/[0.07] px-4 py-2.5">Why does <code className="font-mono text-accent-hi">' OR '1'='1</code> return every row?</p>
            <div className="flex gap-2.5">
              <span className="icon-disc size-8 shrink-0"><Bot className="size-4" /></span>
              <p className="rounded-2xl rounded-tl-md border border-line px-4 py-2.5 text-paper/90">The quote ends the string early, and '1'='1' is true for every row, so the filter stops filtering.</p>
            </div>
          </div>
        </Reveal>
        <Reveal className="bento-tile bento-xp" delay={0.12}>
          <div className="flex items-center gap-5" aria-hidden>
            <svg viewBox="0 0 80 80" className="size-24 shrink-0 -rotate-90">
              <circle cx="40" cy="40" r="34" fill="none" stroke="var(--color-line)" strokeWidth="6" />
              <circle cx="40" cy="40" r="34" fill="none" stroke="var(--accent)" strokeWidth="6" strokeLinecap="round" strokeDasharray="213.6" strokeDashoffset="59.8" />
              <text x="40" y="47" textAnchor="middle" transform="rotate(90 40 40)" className="fill-paper font-display text-[22px] font-semibold">8</text>
            </svg>
            <div>
              <p className="font-display text-2xl font-semibold">Operator</p>
              <p className="text-sm text-mute">2,965 XP</p>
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
              <li className="flex items-center gap-2.5 rounded-lg bg-pass/10 px-3 py-2 ring-1 ring-pass/50"><Check className="size-4 text-pass" /> A parameterized query with $1 placeholders</li>
              <li className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-mute ring-1 ring-line-soft"><X className="size-4 text-fail" /> Escaping quotes by hand</li>
            </ul>
          </div>
        </Reveal>
        <Reveal className="bento-tile bento-map" delay={0.12}>
          <h3 className="text-xl">A mission map for each course</h3>
          <p className="mt-2 text-mute">Lessons laid out as a path, so you always see what is done and what comes next.</p>
          <ol className="mission" aria-hidden>
            {['done', 'done', 'done', 'now', 'next', 'next'].map((state, i) => (
              <li key={i} className={cx('mission-node', `is-${state}`)}>
                {state === 'done' ? <Check className="size-4" /> : state === 'next' ? <Lock className="size-3.5" /> : i + 1}
              </li>
            ))}
          </ol>
        </Reveal>
      </div>
    </section>
  )
}

/** Every track as a line of large type; the offensive one is set in red. */
function Tracks({ categories }) {
  const total = categories.data?.reduce((n, c) => n + c.courseCount, 0)
  return (
    <section className="mx-auto max-w-[84rem] px-5 py-24 sm:px-8 lg:px-12 lg:py-32" aria-labelledby="tracks">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <Reveal>
          <h2 id="tracks" className="display text-[clamp(2.2rem,5vw,4.25rem)]">Pick a track.</h2>
          <p className="mt-4 max-w-md text-lg text-mute">{categories.data ? `${categories.data.length} tracks and ${total} courses` : 'Tracks'}, from networking basics to malware analysis. All of them free.</p>
        </Reveal>
        <Link to="/courses" className="group inline-flex items-center gap-2 font-medium text-accent-hi hover:text-paper">View all courses <ArrowRight className="transition-transform group-hover:translate-x-1" size={17} aria-hidden /></Link>
      </div>
      {categories.error && <Button className="mt-10" variant="secondary" onClick={categories.reload}>Retry loading tracks</Button>}
      {!categories.error && !categories.data && <div className="mt-10 space-y-3">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-16" />)}</div>}
      <ul className="track-index mt-12">
        {(categories.data ?? []).map((c) => {
          const Icon = iconFor(c.icon)
          return (
            <li key={c.id} data-side={sideOf(c.slug)}>
              <Link to={`/courses?category=${c.slug}`} className="track-line group">
                <Icon className="track-icon" strokeWidth={1.5} aria-hidden />
                <span className="track-name">{c.name}</span>
                <span className="track-desc">{c.description}</span>
                <span className="track-count">{c.courseCount} {c.courseCount === 1 ? 'course' : 'courses'}</span>
                <ArrowUpRight className="track-arrow" size={22} aria-hidden />
              </Link>
            </li>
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
              <span className="shrink-0 text-right font-display font-semibold tabular-nums sm:w-24">{formatNumber(u.xp)} <span className="text-sm font-normal text-mute">XP</span></span>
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
  return (
    <section data-dots="start" className="final" aria-labelledby="start">
      <Stage className="final-stage" />
      <Reveal className="relative z-10 px-5 text-center">
        <h2 id="start" className="display final-title">
          <span data-side="attack">Pick a side.</span>
          <span data-side="defend">Learn both.</span>
        </h2>
        <div className="hero-foot">
          <p className="hero-lede">Your first lesson takes about ten minutes. Start with the attack; the defence comes right after.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button size="lg" to={user ? '/dashboard' : '/register'}>{user ? 'Open your dashboard' : 'Create a free account'}</Button>
            <Button size="lg" variant="secondary" to="/courses" icon={BookOpen}>Browse courses</Button>
          </div>
        </div>
      </Reveal>
    </section>
  )
}

export default function Landing() {
  useDocumentTitle()
  const categories = useApi('/categories')
  const root = useRef(null)
  useDotSections(root)

  return (
    <div ref={root} className="overflow-x-clip">
      <Hero />
      <Story />
      <section className="mx-auto max-w-[84rem] px-5 py-24 sm:px-8 lg:px-12 lg:py-32" aria-labelledby="sides">
        <Reveal className="mx-auto max-w-3xl text-center">
          <h2 id="sides" className="display text-[clamp(2.2rem,5vw,4.25rem)]">One bug. Both sides.</h2>
          <p className="mx-auto mt-5 max-w-xl text-lg text-mute">Pick a topic and switch sides. This is how every lesson reads: the vulnerable code and the attack, then the fix and why it holds.</p>
        </Reveal>
        <div className="mt-12"><TwoSides /></div>
      </section>
      <Bento />
      <Tracks categories={categories} />
      <Proof />
      <StartNow />
    </div>
  )
}
