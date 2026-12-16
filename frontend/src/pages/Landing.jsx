import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Bot, Flame, ShieldCheck, Swords } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CipherText, iconFor } from '../components/brand'
import { Avatar, Button, EASE, cx } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { formatNumber } from '../lib/format'
import { useApi, useDocumentTitle } from '../lib/hooks'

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

function CodeLine({ line }) {
  if (line.t === 'blank') return <span className="block h-[1.6em]" />
  const tone = { comment: 'text-faint', code: 'text-paper', payload: 'text-attack-hi', safe: 'text-defend-hi' }[line.t]
  return <span className={cx(line.inline ? 'inline' : 'block', 'break-all whitespace-pre-wrap', tone)}>{line.s}</span>
}

/** Hero demo: one vulnerable snippet and its fix, flipped with a two-team switch. */
function AttackDefend() {
  const [scenario, setScenario] = useState(0)
  const [side, setSide] = useState('attack')
  const [touched, setTouched] = useState(false)
  const [paused, setPaused] = useState(false)
  const reduce = useReducedMotion()
  const s = SCENARIOS[scenario]
  const v = s[side]
  const attack = side === 'attack'

  // Until someone interacts, the demo flips sides by itself so the idea lands without a click.
  // It holds still while hovered or focused, and never moves on its own under reduced motion.
  useEffect(() => {
    if (touched || paused || reduce) return
    const t = setTimeout(() => {
      if (side === 'attack') setSide('defend')
      else {
        setSide('attack')
        setScenario((n) => (n + 1) % SCENARIOS.length)
      }
    }, 4200)
    return () => clearTimeout(t)
  }, [side, touched, paused, reduce])

  const pick = (fn) => {
    setTouched(true)
    fn()
  }

  return (
    <div
      className="relative"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div
        className="pointer-events-none absolute -inset-10 -z-10 opacity-70 blur-3xl transition-[background] duration-700"
        style={{ background: `radial-gradient(closest-side, color-mix(in oklab, var(--color-${side}) 22%, transparent), transparent)` }}
        aria-hidden
      />
      <div className="panel overflow-hidden">
        <motion.div className="h-[3px]" animate={{ backgroundColor: attack ? 'var(--color-attack)' : 'var(--color-defend)' }} transition={{ duration: 0.4 }} aria-hidden />
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-soft px-4 py-3 sm:px-5">
          <div className="flex gap-1" role="tablist" aria-label="Topic">
            {SCENARIOS.map((sc, i) => (
              <button
                key={sc.id}
                role="tab"
                aria-selected={i === scenario}
                onClick={() => pick(() => setScenario(i))}
                className={cx('rounded-lg px-2.5 py-1 text-sm transition-colors', i === scenario ? 'bg-raised text-paper' : 'text-faint hover:text-mute')}
              >
                {sc.name}
              </button>
            ))}
          </div>
          <div className="relative flex rounded-full border border-line-soft bg-deep p-0.5" role="radiogroup" aria-label="Side">
            {['attack', 'defend'].map((k) => (
              <button
                key={k}
                role="radio"
                aria-checked={side === k}
                onClick={() => pick(() => setSide(k))}
                className={cx('relative z-10 rounded-full px-3.5 py-1 text-sm font-semibold capitalize transition-colors', side === k ? 'text-deep' : 'text-mute hover:text-paper')}
              >
                {side === k && (
                  <motion.span layoutId="side-pill" className={cx('absolute inset-0 -z-10 rounded-full', k === 'attack' ? 'bg-attack' : 'bg-defend')} transition={{ type: 'spring', stiffness: 500, damping: 38 }} />
                )}
                {k}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <p className="text-sm text-mute">{s.lesson}</p>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`${s.id}-${side}`}
              initial={{ opacity: 0, x: attack ? -14 : 14, filter: 'blur(4px)' }}
              animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
              exit={{ opacity: 0, x: attack ? 14 : -14, filter: 'blur(4px)' }}
              transition={{ duration: 0.28, ease: EASE }}
            >
              <pre className="mt-3 min-h-[9.5rem] rounded-xl border border-line-soft bg-deep p-4 font-mono text-[12.5px] leading-[1.6] sm:text-[13px]">
                {v.code.map((l, i) => <CodeLine key={i} line={l} />)}
              </pre>
              <p className={cx('mt-3 flex items-center gap-2 rounded-lg border px-3 py-2 font-mono text-[12.5px]', attack ? 'border-attack/30 bg-attack/[0.08] text-attack-hi' : 'border-defend/30 bg-defend/[0.08] text-defend-hi')}>
                <span className={cx('size-1.5 shrink-0 rounded-full', attack ? 'bg-attack' : 'bg-defend')} aria-hidden />
                {v.out}
              </p>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      <div className="panel relative mt-3 ml-auto w-[92%] p-4 sm:-mr-6">
        <p className="flex items-center gap-2 text-sm text-mute"><Bot className="size-4 text-defend-hi" aria-hidden />Lesson tutor</p>
        <AnimatePresence mode="wait" initial={false}>
          <motion.p key={`${s.id}-${side}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.25, delay: 0.08 }} className="mt-1.5 text-[15px] leading-relaxed text-paper/90">
            {v.tutor}
          </motion.p>
        </AnimatePresence>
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

function HowItWorks() {
  return (
    <section className="relative border-y border-line-soft bg-deep/50" aria-labelledby="how">
      <div className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-10">
        <h2 id="how" className="max-w-xl text-[2.25rem] sm:text-5xl">From first lesson to proof of skill</h2>
        <ol className="relative mt-16 grid gap-12 md:grid-cols-4 md:gap-8">
          <motion.span
            className="absolute top-[1.15rem] right-[12%] left-[1.15rem] hidden h-[2px] origin-left bg-[linear-gradient(90deg,var(--color-attack),var(--color-defend))] md:block"
            initial={{ scaleX: 0 }}
            whileInView={{ scaleX: 1 }}
            viewport={{ once: true, amount: 0.6 }}
            transition={{ duration: 1.4, ease: EASE }}
            aria-hidden
          />
          {STEPS.map((s, i) => (
            <motion.li
              key={s.title}
              className="relative"
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.6 }}
              transition={{ duration: 0.5, ease: EASE, delay: 0.15 + i * 0.25 }}
            >
              <span className="relative flex size-9 items-center justify-center rounded-full border-2 border-line bg-ink font-display font-bold text-paper">{i + 1}</span>
              <h3 className="mt-5 text-xl">{s.title}</h3>
              <p className="mt-2 text-[15px] text-mute">{s.text}</p>
            </motion.li>
          ))}
        </ol>
      </div>
    </section>
  )
}

export default function Landing() {
  useDocumentTitle()
  const { user } = useAuth()
  const navigate = useNavigate()
  const categories = useApi('/categories')
  const leaders = useApi('/leaderboard', { params: { limit: 5 } })
  const [code, setCode] = useState('')
  const totalCourses = categories.data?.reduce((n, c) => n + c.courseCount, 0)

  return (
    <div>
      <section className="relative overflow-hidden">
        <div
          className="pointer-events-none absolute inset-0 opacity-40 [background-image:linear-gradient(var(--color-line-soft)_1px,transparent_1px),linear-gradient(90deg,var(--color-line-soft)_1px,transparent_1px)] [background-size:64px_64px] [mask-image:radial-gradient(ellipse_at_40%_30%,black,transparent_70%)]"
          aria-hidden
        />
        <div className="relative mx-auto grid grid-cols-[minmax(0,1fr)] max-w-7xl items-center gap-14 px-4 pt-16 pb-24 sm:px-6 md:pt-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-16 lg:px-10">
          <div>
            <motion.p
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: EASE }}
              className="inline-flex items-center gap-2 rounded-full border border-line-soft bg-panel/70 py-1 pr-3.5 pl-1 text-sm text-mute"
            >
              <span className="flex size-6 items-center justify-center rounded-full bg-[linear-gradient(135deg,var(--color-attack),var(--color-defend))]"><Swords className="size-3.5 text-deep" aria-hidden /></span>
              Every lesson teaches the attack and the defense
            </motion.p>
            <h1 className="mt-7 max-w-[14ch] text-[2.8rem] leading-[1.02] font-semibold tracking-[-0.045em] sm:text-6xl xl:text-[4.6rem]">
              <CipherText text="Think like an attacker. Defend like an engineer." />
            </h1>
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9, duration: 0.6 }} className="mt-7 max-w-lg text-lg text-mute">
              {totalCourses ? `${totalCourses} hands-on courses` : 'Hands-on courses'} across twelve tracks. Graded quizzes, a tutor that answers from the lesson you are reading, and a certificate anyone can verify.
            </motion.p>
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.05, duration: 0.5, ease: EASE }} className="mt-9 flex flex-wrap gap-3">
              {user ? <Button size="lg" to="/dashboard">Go to your dashboard</Button> : <Button size="lg" to="/register">Create a free account</Button>}
              <Button size="lg" variant="secondary" to="/courses">Browse courses</Button>
            </motion.div>
          </div>
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25, duration: 0.7, ease: EASE }}>
            <AttackDefend />
          </motion.div>
        </div>
        <div className="team-rule opacity-70" aria-hidden />
      </section>

      <section className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-10" aria-labelledby="tracks">
        <div className="mb-12 grid gap-6 lg:grid-cols-2 lg:items-end">
          <h2 id="tracks" className="text-[2.25rem] sm:text-5xl">Twelve tracks. Start with any of them.</h2>
          <p className="max-w-lg text-[17px] text-mute lg:justify-self-end">The recommender notices which topics your quiz scores are low in, and suggests what to study next.</p>
        </div>
        <ul className="grid border-t border-line-soft sm:grid-cols-2 lg:grid-cols-3">
          {(categories.data ?? Array.from({ length: 6 }, (_, i) => ({ id: i }))).map((c, i) => {
            const Icon = iconFor(c.icon)
            return (
              <li key={c.id} className="border-b border-line-soft sm:[&:nth-child(odd)]:border-r lg:[&:nth-child(odd)]:border-r-0 lg:[&:not(:nth-child(3n))]:border-r">
                {c.slug ? (
                  <Link to={`/courses?category=${c.slug}`} className="group relative flex h-full gap-4 overflow-hidden p-6 transition-colors hover:bg-panel/70">
                    <span className={cx('absolute top-0 left-0 h-[2px] w-0 transition-[width] duration-500 group-hover:w-full', i % 2 ? 'bg-defend' : 'bg-attack')} aria-hidden />
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-line-soft bg-raised/60 transition-colors group-hover:border-line">
                      <Icon className={cx('size-5', i % 2 ? 'text-defend-hi' : 'text-attack-hi')} aria-hidden />
                    </span>
                    <span className="min-w-0">
                      <span className="flex items-baseline justify-between gap-3">
                        <span className="font-display text-lg font-semibold">{c.name}</span>
                        <span className="shrink-0 text-sm text-faint tabular-nums">{c.courseCount} {c.courseCount === 1 ? 'course' : 'courses'}</span>
                      </span>
                      <span className="mt-1 line-clamp-2 block text-[15px] text-mute">{c.description}</span>
                    </span>
                  </Link>
                ) : (
                  <div className="h-28 animate-pulse bg-panel/30" />
                )}
              </li>
            )
          })}
        </ul>
      </section>

      <HowItWorks />

      <section className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)] gap-12 px-4 py-24 sm:px-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:px-10">
        <div>
          <div className="flex items-end justify-between gap-4">
            <h2 className="text-3xl sm:text-4xl">Top learners</h2>
            <Link to="/leaderboard" className="shrink-0 text-[15px] text-defend-hi hover:text-paper">Full leaderboard</Link>
          </div>
          <ol className="mt-7 space-y-2">
            {(leaders.data ?? []).map((u, i) => (
              <motion.li
                key={u.id}
                initial={{ opacity: 0, x: -10 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.06, duration: 0.4, ease: EASE }}
                className="panel-flat flex items-center gap-4 px-4 py-3"
              >
                <span className={cx('w-6 text-center font-display text-lg font-bold', i === 0 ? 'text-[#ffc65c]' : 'text-faint')}>{u.rank}</span>
                <Avatar user={u} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{u.fullName}</span>
                  <span className="text-sm text-mute">Level {u.level}, {u.title}</span>
                </span>
                {u.streak > 0 && (
                  <span className="hidden items-center gap-1 text-sm text-attack-hi sm:flex" title={`${u.streak}-day streak`}>
                    <Flame className="size-4" aria-hidden /> {u.streak}
                  </span>
                )}
                <span className="w-24 text-right font-display text-lg font-semibold tabular-nums">{formatNumber(u.xp)} <span className="text-sm font-normal text-mute">XP</span></span>
              </motion.li>
            ))}
          </ol>
        </div>
        <div className="panel self-start overflow-hidden">
          <div className="team-rule" aria-hidden />
          <div className="p-7">
            <ShieldCheck className="size-8 text-defend-hi" aria-hidden />
            <h2 className="mt-4 text-2xl">Check a certificate</h2>
            <p className="mt-2 text-mute">Enter the code printed on a CipherHall certificate to see who earned it and for which course.</p>
            <form
              className="mt-6 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                if (code.trim()) navigate(`/verify/${encodeURIComponent(code.trim().toUpperCase())}`)
              }}
            >
              <label htmlFor="cert-code" className="sr-only">Certificate code</label>
              <input id="cert-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="CH-1A2B-3C4D" className="field min-w-0 font-mono uppercase" />
              <Button type="submit">Verify</Button>
            </form>
          </div>
        </div>
      </section>
    </div>
  )
}
