import {
  Brain,
  Bug,
  CircleCheck,
  Cloud,
  Code,
  Crosshair,
  Crown,
  Flame,
  Footprints,
  Globe,
  GraduationCap,
  KeyRound,
  Landmark,
  Layers,
  Library,
  MessageSquare,
  Radar,
  Search,
  ShieldCheck,
  Smartphone,
  Star,
  Target,
  Zap,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

const prefersReducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
import { Link } from 'react-router-dom'

/** Split shield: the attack half (coral) and the defend half (blue) meet at a keyhole. */
export function LogoMark({ className = 'size-8' }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <path d="M16 2.5 4.5 6.8v8.4c0 7.1 4.9 12.4 11.5 14.3V2.5Z" fill="var(--color-attack)" />
      <path d="M16 2.5 27.5 6.8v8.4c0 7.1-4.9 12.4-11.5 14.3V2.5Z" fill="var(--color-defend)" />
      <circle cx="16" cy="13.4" r="3" fill="var(--color-deep)" />
      <path d="M14.5 15.2h3l1 6.3h-5z" fill="var(--color-deep)" />
    </svg>
  )
}

export function Logo({ to = '/' }) {
  return (
    <Link to={to} className="group flex items-center gap-2.5 rounded-md" aria-label="CipherHall home">
      <span className="transition-transform duration-300 group-hover:rotate-[-8deg]"><LogoMark /></span>
      <span className="font-display text-[1.3rem] font-bold tracking-[-0.03em] text-paper">CipherHall</span>
    </Link>
  )
}

const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#$%&*+=<>/?'

/** Character offset of each word in the original space-separated text. */
function wordStarts(words) {
  let offset = 0
  return words.map((word) => {
    const start = offset
    offset += word.length + 1
    return start
  })
}

/**
 * Text that decrypts itself once: every character starts as cipher glyphs and resolves
 * to plaintext, roughly left to right. Screen readers get the plain text immediately,
 * and people who prefer reduced motion see the final text with no animation.
 */
export function CipherText({ text, className, duration = 1500, delay = 150 }) {
  const [reduce] = useState(prefersReducedMotion)
  const chars = useMemo(() => [...text], [text])
  const words = useMemo(() => text.split(' '), [text])
  const starts = useMemo(() => wordStarts(words), [words])
  const [frame, setFrame] = useState(() => (reduce ? null : chars.map(() => GLYPHS[0])))

  useEffect(() => {
    if (reduce) return
    const resolveAt = chars.map((_, i) => delay + (i / chars.length) * duration * 0.6 + Math.random() * duration * 0.4)
    const start = performance.now()
    let raf
    let last = 0
    const tick = (now) => {
      const t = now - start
      if (t >= delay + duration) return setFrame(null)
      if (now - last > 45) {
        last = now
        setFrame(chars.map((ch, i) => (ch === ' ' || t >= resolveAt[i] ? null : GLYPHS[(Math.random() * GLYPHS.length) | 0])))
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [chars, duration, delay, reduce])

  if (!frame) return <span className={className}>{text}</span>

  // While scrambling, each character keeps its final width (the real glyph is drawn transparent
  // underneath) so the headline never reflows.
  return (
    <span className={className}>
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {words.map((word, w) => {
          const start = starts[w]
          return (
            <span key={w}>
              <span className="inline-block whitespace-nowrap">
                {[...word].map((ch, i) => {
                  const glyph = frame[start + i]
                  return (
                    <span key={i} className="relative inline-block">
                      <span className={glyph ? 'text-transparent' : undefined}>{ch}</span>
                      {glyph && <span className="absolute inset-0 text-center text-attack">{glyph}</span>}
                    </span>
                  )
                })}
              </span>
              {w < words.length - 1 && ' '}
            </span>
          )
        })}
      </span>
    </span>
  )
}

const ICONS = {
  // categories
  brain: Brain,
  globe: Globe,
  crosshair: Crosshair,
  'key-round': KeyRound,
  cloud: Cloud,
  search: Search,
  bug: Bug,
  radar: Radar,
  smartphone: Smartphone,
  code: Code,
  landmark: Landmark,
  layers: Layers,
  // achievements
  footprints: Footprints,
  'check-circle': CircleCheck,
  target: Target,
  'graduation-cap': GraduationCap,
  library: Library,
  flame: Flame,
  zap: Zap,
  star: Star,
  crown: Crown,
  'message-square': MessageSquare,
}
/** Lucide icon for an icon name stored in the database. */
export const iconFor = (name) => ICONS[name] ?? ShieldCheck

/** Renders the Lucide icon for an icon name stored in the database. */
export function IconFor({ name, ...props }) {
  const Icon = ICONS[name] ?? ShieldCheck
  return <Icon {...props} />
}
