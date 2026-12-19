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
      <path d="M16 2 29 7v8c0 7-6 12-13 15C9 27 3 22 3 15V7Z" fill="color-mix(in oklab, var(--accent) 12%, #000)" stroke="var(--accent)" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M16 5.2 26.2 9v6.2c0 5.4-4.5 9.3-10.2 11.8" stroke="var(--accent-hi)" strokeWidth="0.7" strokeLinejoin="round" fill="none" opacity="0.65" />
      <path d="m10 11 5 5-5 5m7-1h5" stroke="#fff" strokeWidth="2.2" fill="none" />
    </svg>
  )
}

export function Logo({ to = '/' }) {
  return (
    <Link to={to} className="flex h-10 w-fit shrink-0 items-center gap-2.5 bg-accent px-3 text-on-accent transition-colors hover:bg-white" aria-label="CipherHall home">
      <svg viewBox="0 0 20 16" className="h-4" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden><path d="m2 2 6 6-6 6m8 0h9" /></svg>
      <span className="font-display text-[1.05rem] font-bold tracking-tight uppercase">CipherHall</span>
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
