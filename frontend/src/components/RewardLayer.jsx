import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion, useTransform } from 'framer-motion'
import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { onReward } from '../lib/rewards'
import { iconFor } from './brand'
import { EASE } from './ui'

function CountUp({ to }) {
  const v = useMotionValue(0)
  const text = useTransform(v, (n) => `+${Math.round(n)}`)
  const reduce = useReducedMotion()
  useEffect(() => {
    const c = animate(v, to, reduce ? { duration: 0 } : { duration: 0.9, ease: EASE, delay: 0.15 })
    return () => c.stop()
  }, [to, v, reduce])
  return <motion.span>{text}</motion.span>
}

/** "+40 XP" chip that rises from the bottom, counts up, and leaves. */
function XpChip({ item }) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 30, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -16, scale: 0.95 }}
      transition={{ duration: 0.45, ease: EASE }}
      className="panel flex items-center gap-3 py-2.5 pr-5 pl-2.5"
    >
      <span className="flex h-9 min-w-9 items-center justify-center rounded-xl bg-defend px-2 font-display text-base font-bold text-deep tabular-nums">
        <CountUp to={item.xp} />
      </span>
      <span className="leading-tight">
        <span className="block font-display text-[15px] font-semibold">XP earned</span>
        {item.label && <span className="block text-sm text-mute">{item.label}</span>}
      </span>
    </motion.div>
  )
}

function AchievementCard({ a }) {
  const Icon = iconFor(a.icon)
  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: 60 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 40 }}
      transition={{ duration: 0.5, ease: EASE }}
      className="panel flex items-center gap-3.5 overflow-hidden py-3 pr-5 pl-3"
    >
      <motion.span
        initial={{ rotate: -30, scale: 0.4 }}
        animate={{ rotate: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 14, delay: 0.15 }}
        className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-[#ffc65c]/40 bg-[#ffc65c]/12"
      >
        <Icon className="size-5 text-[#ffc65c]" aria-hidden />
      </motion.span>
      <span className="leading-tight">
        <span className="block text-sm text-mute">Achievement unlocked</span>
        <span className="block font-display text-base font-semibold">{a.title}</span>
      </span>
    </motion.div>
  )
}

/** Full-screen level-up moment: the new level number lands inside two expanding team rings. */
function LevelUp({ level, rank, onDone }) {
  useEffect(() => {
    const t = setTimeout(onDone, 3800)
    const onKey = (e) => e.key === 'Escape' && onDone()
    document.addEventListener('keydown', onKey)
    return () => {
      clearTimeout(t)
      document.removeEventListener('keydown', onKey)
    }
  }, [onDone])
  return (
    <motion.div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-deep/80 backdrop-blur-md"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.35 } }}
      onClick={onDone}
      role="alertdialog"
      aria-label={`Level ${level} reached`}
    >
      <div className="relative flex flex-col items-center text-center">
        {[0, 1].map((i) => (
          <motion.span
            key={i}
            className="absolute top-[4.5rem] left-1/2 size-36 -translate-x-1/2 -translate-y-1/2 rounded-full border-2"
            style={{ borderColor: i ? 'var(--color-defend)' : 'var(--color-attack)' }}
            initial={{ scale: 0.6, opacity: 0.9 }}
            animate={{ scale: 3.2, opacity: 0 }}
            transition={{ duration: 1.6, ease: 'easeOut', delay: 0.25 + i * 0.25 }}
            aria-hidden
          />
        ))}
        <motion.div
          initial={{ scale: 0.3, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 220, damping: 15 }}
          className="relative flex size-36 items-center justify-center rounded-full"
          style={{ background: 'conic-gradient(from 200deg, var(--color-attack), var(--color-defend), var(--color-attack))' }}
        >
          <span className="flex size-[8.4rem] items-center justify-center rounded-full bg-deep font-display text-7xl font-bold tabular-nums">{level}</span>
        </motion.div>
        <motion.p initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35, duration: 0.5, ease: EASE }} className="mt-8 font-display text-4xl font-bold tracking-tight">
          Level {level} reached
        </motion.p>
        {rank && (
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }} className="mt-2 text-lg text-mute">
            Your rank is now <span className="text-paper">{rank}</span>
          </motion.p>
        )}
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.2 }} className="mt-8 text-sm text-faint">Click anywhere to continue</motion.p>
      </div>
    </motion.div>
  )
}

export function RewardLayer() {
  const { user } = useAuth()
  const [chips, setChips] = useState([])
  const [cards, setCards] = useState([])
  const [level, setLevel] = useState(null)
  const closeLevel = useCallback(() => setLevel(null), [])

  useEffect(
    () =>
      onReward((e) => {
        if (e.xp > 0) {
          setChips((c) => [...c, { id: e.id, xp: e.xp, label: e.label }])
          setTimeout(() => setChips((c) => c.filter((x) => x.id !== e.id)), 3200)
        }
        e.achievements.forEach((a, i) => {
          const id = `${e.id}-${a.code}`
          setTimeout(() => setCards((c) => [...c, { ...a, id }]), 500 + i * 350)
          setTimeout(() => setCards((c) => c.filter((x) => x.id !== id)), 6000 + i * 350)
        })
        if (e.level) setLevel(e.level)
      }),
    [],
  )

  return (
    <>
      <div className="pointer-events-none fixed bottom-24 left-1/2 z-[65] flex -translate-x-1/2 flex-col items-center gap-2" aria-live="polite">
        <AnimatePresence>{chips.map((c) => <XpChip key={c.id} item={c} />)}</AnimatePresence>
      </div>
      <div className="pointer-events-none fixed top-20 right-4 z-[65] flex w-72 flex-col gap-2" aria-live="polite">
        <AnimatePresence>{cards.map((a) => <AchievementCard key={a.id} a={a} />)}</AnimatePresence>
      </div>
      <AnimatePresence>{level && <LevelUp key={level} level={level} rank={user?.level === level ? user.rank : null} onDone={closeLevel} />}</AnimatePresence>
    </>
  )
}
