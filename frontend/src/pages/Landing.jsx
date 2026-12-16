import { AnimatePresence, motion, useReducedMotion, useScroll, useSpring } from 'framer-motion'
import { ArrowRight, ArrowUpRight, Award, BookOpen, Bot, Crosshair, Flame, Layers, ShieldCheck } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { LogoMark, iconFor } from '../components/brand'
import { SecurityCore } from '../components/SecurityCore'
import { Avatar, Button, EASE, Reveal, Skeleton, cx } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { formatNumber } from '../lib/format'
import { useApi, useDocumentTitle } from '../lib/hooks'
import { sideOf } from '../lib/side'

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

/** The headline is the control: each line lights the core in its own colour. */
function Hero() {
  const { user } = useAuth()
  const { side, pick, hold } = useSides('defend', 7000)
  const root = useRef(null)
  const reduce = useReducedMotion()

  const onMove = (e) => {
    if (reduce || e.pointerType !== 'mouse') return
    const r = root.current.getBoundingClientRect()
    root.current.style.setProperty('--px', (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(3))
    root.current.style.setProperty('--py', (((e.clientY - r.top) / r.height) * 2 - 1).toFixed(3))
  }

  const line = (s) => ({
    className: cx('hero-line', s === side ? 'is-lit' : 'is-dim'),
    'data-side': s,
    onPointerEnter: (e) => e.pointerType === 'mouse' && pick(s),
    onClick: () => pick(s),
  })

  return (
    <section ref={root} className="hero" data-side={side} onPointerMove={onMove}>
      <img src="/art/valley-defend.webp" alt="" className={cx('hero-sky', side === 'defend' ? 'opacity-100' : 'opacity-0')} fetchPriority="high" />
      <img src="/art/valley-attack.webp" alt="" className={cx('hero-sky', side === 'attack' ? 'opacity-100' : 'opacity-0')} />
      <SecurityCore side={side} />
      <div className="mx-auto w-full max-w-[84rem] px-5 pt-14 pb-16 sm:px-8 lg:px-12 lg:pt-6">
        <motion.div className="max-w-[46rem]" initial="hide" animate="show" transition={{ staggerChildren: 0.09, delayChildren: 0.1 }}>
          {[
            <p key="tag" className="tag-pill"><span className="signal-dot" />Cybersecurity training</p>,
            <h1 key="title" className="mt-7 text-[clamp(2.45rem,5.35vw,5.1rem)]">
              <span {...line('attack')}>Think like a hacker.</span>{' '}
              <span {...line('defend')}>Defend like a pro.</span>
            </h1>,
            <p key="text" className="mt-7 max-w-[34rem] text-lg leading-relaxed text-mute">Learn how attacks work and how to stop them. Practice with guided lessons, get help from an AI tutor, and earn verifiable certificates.</p>,
            <div key="actions" className="mt-9 flex flex-wrap gap-3">
              <Button size="lg" to={user ? '/dashboard' : '/register'}>{user ? 'Dashboard' : 'Start learning free'} <ArrowRight size={18} aria-hidden /></Button>
              <Button size="lg" variant="secondary" to="/courses" icon={BookOpen}>Browse courses</Button>
            </div>,
          ].map((item) => (
            <motion.div key={item.key} variants={{ hide: { opacity: 0, y: 26 }, show: { opacity: 1, y: 0 } }} transition={{ duration: 0.9, ease: EASE }}>{item}</motion.div>
          ))}
        </motion.div>
      </div>
      <div className="hero-switch" role="group" aria-label="Show the core as" {...hold}>
        {SIDES.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" aria-pressed={side === id} onClick={() => pick(id)} className={cx('relative flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-colors', side === id ? 'text-paper' : 'text-mute hover:text-paper')}>
            {side === id && <motion.span layoutId="hero-side" className="absolute inset-0 -z-10 rounded-full bg-accent/20 ring-1 ring-accent/50 ring-inset" transition={{ type: 'spring', stiffness: 420, damping: 36 }} />}
            <Icon className={cx('size-4', side === id && 'text-accent')} aria-hidden />{label}
          </button>
        ))}
      </div>
    </section>
  )
}

/** Live catalogue facts, set as one quiet strip under the hero. */
function Facts({ categories }) {
  const totalCourses = categories.data?.reduce((n, c) => n + c.courseCount, 0)
  return (
    <div className="relative border-b border-line-soft">
      <dl className="mx-auto grid max-w-[84rem] grid-cols-2 px-5 sm:px-8 lg:grid-cols-4 lg:px-12">
        {[
          [Layers, categories.data?.length ?? 12, 'Learning tracks'],
          [BookOpen, totalCourses || 'Free', 'Courses'],
          [Bot, 'AI tutor', 'In every lesson'],
          [Award, 'Certificates', 'Publicly verifiable'],
        ].map(([Icon, value, label], i) => (
          <div key={label} className={cx('flex flex-col gap-3 py-6 sm:flex-row sm:items-center sm:gap-4 lg:py-8', i % 2 === 1 && 'border-l border-line-soft pl-5 sm:pl-8', i === 2 && 'lg:border-l lg:pl-8', i > 1 && 'border-t border-line-soft lg:border-t-0')}>
            <span className="icon-disc size-11 shrink-0"><Icon className="size-5" strokeWidth={1.6} aria-hidden /></span>
            <div className="flex flex-col-reverse">
              <dt className="text-sm text-mute">{label}</dt>
              <dd className="font-display text-xl font-semibold">{value}</dd>
            </div>
          </div>
        ))}
      </dl>
    </div>
  )
}

/** Every track as one lit row; the offensive one wears crimson. */
function Tracks({ categories }) {
  return (
    <section className="mx-auto grid max-w-[84rem] gap-x-16 gap-y-10 px-5 py-24 sm:px-8 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:px-12 lg:py-32" aria-labelledby="tracks">
      <div className="self-start lg:sticky lg:top-28">
        <Reveal>
          <h2 id="tracks" className="silver text-[2.6rem] sm:text-6xl">Explore learning tracks</h2>
          <Link to="/courses" className="group mt-5 inline-flex items-center gap-2 text-accent-hi hover:text-paper">View all courses <ArrowRight className="transition-transform group-hover:translate-x-1" size={17} aria-hidden /></Link>
        </Reveal>
        <div className="hall-art" aria-hidden />
      </div>
      <div>
        {categories.error && <Button variant="secondary" onClick={categories.reload}>Retry loading tracks</Button>}
        {!categories.error && !categories.data && <div className="space-y-3">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-20" />)}</div>}
        <ul>
          {(categories.data ?? []).map((c, i) => {
            const Icon = iconFor(c.icon)
            return (
              <Reveal as="li" key={c.id} y={18} delay={(i % 4) * 0.05} data-side={sideOf(c.slug)}>
                <Link to={`/courses?category=${c.slug}`} className="track-row lit group">
                  <span className="icon-disc size-12 shrink-0"><Icon className="size-5" strokeWidth={1.6} aria-hidden /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-[1.15rem] leading-snug font-medium text-paper">{c.name}</span>
                    <span className="mt-0.5 block text-[15px] text-mute">{c.description}</span>
                  </span>
                  <span className="hidden shrink-0 text-sm text-mute tabular-nums sm:block">{c.courseCount} {c.courseCount === 1 ? 'course' : 'courses'}</span>
                  <ArrowUpRight size={19} className="shrink-0 text-faint transition-[translate,color] duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent" aria-hidden />
                </Link>
              </Reveal>
            )
          })}
        </ul>
      </div>
    </section>
  )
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

const STEPS = [
  { title: 'Enroll in a course', text: 'Pick a track, from networking basics to exploit development. Every course is free.' },
  { title: 'Study both sides', text: 'Each lesson shows how the attack works and how to stop it. Ask the tutor when you get stuck.' },
  { title: 'Pass the quiz', text: 'Answers are graded on the server, and every question explains the right answer.' },
  { title: 'Earn a certificate', text: 'It carries a code that anyone, including an employer, can check on this site.' },
]

/** The four steps light up in turn as the reader scrolls past them. */
function HowItWorks() {
  const ref = useRef(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.8', 'end 0.55'] })
  const fill = useSpring(scrollYProgress, { stiffness: 90, damping: 24 })
  return (
    <section className="mx-auto max-w-[84rem] px-5 py-24 sm:px-8 lg:px-12 lg:py-32" aria-labelledby="how">
      <Reveal><h2 id="how" className="silver max-w-2xl text-[2.6rem] sm:text-6xl">From first lesson to proof of skill</h2></Reveal>
      <div ref={ref} className="relative mt-16">
        <span className="absolute top-2 bottom-2 left-6 w-px bg-line-soft md:top-6 md:right-0 md:bottom-auto md:left-0 md:h-px md:w-auto" aria-hidden />
        <motion.span className="absolute top-2 bottom-2 left-6 w-px origin-top bg-[linear-gradient(var(--accent-deep),var(--accent))] shadow-[0_0_14px_var(--accent)] md:hidden" style={{ scaleY: fill }} aria-hidden />
        <motion.span className="absolute top-6 right-0 left-0 hidden h-px origin-left bg-[linear-gradient(90deg,var(--accent-deep),var(--accent))] shadow-[0_0_14px_var(--accent)] md:block" style={{ scaleX: fill }} aria-hidden />
        <ol className="grid gap-12 pl-[4.5rem] md:grid-cols-4 md:gap-8 md:pl-0">
          {STEPS.map((s, i) => (
            <Reveal as="li" key={s.title} className="relative" delay={i * 0.12}>
              <span className="absolute top-0 -left-[4.5rem] flex size-12 items-center justify-center rounded-full bg-ink font-display text-lg font-medium text-accent-hi shadow-[0_0_30px_-8px_var(--accent)] ring-1 ring-accent/45 md:static">{i + 1}</span>
              <h3 className="text-xl md:mt-7">{s.title}</h3>
              <p className="mt-2 max-w-xs text-[15px] text-mute">{s.text}</p>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  )
}

function TopLearners() {
  const leaders = useApi('/leaderboard', { params: { limit: 5 } })
  return (
    <section className="mx-auto grid max-w-[84rem] gap-x-16 gap-y-10 px-5 pb-28 sm:px-8 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:px-12">
      <Reveal className="self-start">
        <h2 className="silver text-[2.6rem] sm:text-6xl">Top learners</h2>
        <Link to="/leaderboard" className="group mt-5 inline-flex items-center gap-2 text-accent-hi hover:text-paper">Full leaderboard <ArrowRight className="transition-transform group-hover:translate-x-1" size={17} aria-hidden /></Link>
      </Reveal>
      <div>
        {leaders.error && <Button variant="secondary" onClick={leaders.reload}>Retry loading leaderboard</Button>}
        <ol>
          {(leaders.data ?? []).map((u, i) => (
            <Reveal as="li" key={u.id} y={14} delay={i * 0.06} className="flex items-center gap-4 border-t border-line-soft py-4 last:border-b sm:gap-5">
              <span className={cx('w-8 font-display text-2xl font-medium', i === 0 ? 'text-accent' : 'text-faint')}>{u.rank}</span>
              <Avatar user={u} size="size-11" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{u.fullName}</span>
                <span className="text-sm text-mute">Level {u.level}, {u.title}</span>
              </span>
              {u.streak > 0 && (
                <span className="hidden items-center gap-1 text-sm text-accent-hi sm:flex" title={`${u.streak}-day streak`}>
                  <Flame className="size-4" aria-hidden /> {u.streak}
                </span>
              )}
              <span className="text-right font-display text-lg font-medium whitespace-nowrap sm:w-28">{formatNumber(u.xp)} <span className="text-sm font-normal text-mute">XP</span></span>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  )
}

function CheckCertificate() {
  const navigate = useNavigate()
  const [code, setCode] = useState('')
  return (
    <section className="horizon-cta" aria-labelledby="check">
      <Reveal className="mx-auto flex max-w-2xl flex-col items-center px-5 text-center sm:px-6">
        <ShieldCheck className="size-9 text-accent" strokeWidth={1.4} aria-hidden />
        <h2 id="check" className="silver mt-5 text-[2.6rem] sm:text-6xl">Check a certificate</h2>
        <p className="mt-5 max-w-lg text-lg text-mute">Enter the code printed on a CipherHall certificate to see who earned it and for which course.</p>
        <form
          className="mt-9 flex w-full max-w-lg gap-1.5 rounded-full bg-deep/80 p-1.5 ring-1 ring-line transition-shadow focus-within:shadow-[0_0_50px_-12px_var(--accent)] focus-within:ring-accent"
          onSubmit={(e) => {
            e.preventDefault()
            if (code.trim()) navigate(`/verify/${encodeURIComponent(code.trim().toUpperCase())}`)
          }}
        >
          <label htmlFor="cert-code" className="sr-only">Certificate code</label>
          <input id="cert-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="CH-1A2B-3C4D" className="min-w-0 flex-1 rounded-full bg-transparent px-5 font-mono uppercase outline-none placeholder:text-faint" />
          <Button type="submit">Verify</Button>
        </form>
      </Reveal>
    </section>
  )
}

export default function Landing() {
  useDocumentTitle()
  const categories = useApi('/categories')

  return (
    <div className="overflow-x-clip">
      <Hero />
      <Facts categories={categories} />
      <Tracks categories={categories} />
      <section className="relative border-y border-line-soft bg-deep/60 py-24 lg:py-32" aria-labelledby="sides">
        <div className="mx-auto max-w-[84rem] px-5 sm:px-8 lg:px-12">
          <Reveal className="mb-12 flex flex-wrap items-end justify-between gap-x-16 gap-y-5">
            <h2 id="sides" className="silver text-[2.6rem] sm:text-6xl">One problem.<br />Two perspectives.</h2>
            <p className="max-w-sm text-lg text-mute">Choose a topic, then switch between Attack and Defend to see what changes in the code.</p>
          </Reveal>
          <TwoSides />
        </div>
      </section>
      <HowItWorks />
      <TopLearners />
      <CheckCertificate />
    </div>
  )
}
