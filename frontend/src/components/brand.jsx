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
import { Link } from 'react-router-dom'

export function LogoMark({ className = 'size-8' }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <path d="M16 2 29 7v8c0 7-6 12-13 15C9 27 3 22 3 15V7Z" fill="color-mix(in oklab, var(--accent) 12%, #05040d)" stroke="var(--accent)" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M16 5.2 26.2 9v6.2c0 5.4-4.5 9.3-10.2 11.8" stroke="var(--accent-hi)" strokeWidth="0.7" strokeLinejoin="round" fill="none" opacity="0.65" />
      <path d="m10 11 5 5-5 5m7-1h5" stroke="#fff" strokeWidth="2.2" fill="none" />
    </svg>
  )
}

export function Logo({ to = '/' }) {
  return (
    <Link to={to} className="group flex shrink-0 items-center gap-2.5 rounded-md" aria-label="CipherHall home">
      <span className="transition-[filter,transform] duration-500 group-hover:scale-105 group-hover:drop-shadow-[0_0_10px_var(--accent)]"><LogoMark /></span>
      <span className="font-display text-[1.15rem] font-semibold tracking-[-0.01em] text-paper sm:text-[1.22rem]">Cipher<span className="font-normal text-accent-hi">Hall</span></span>
    </Link>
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
