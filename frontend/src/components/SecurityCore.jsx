import { useReducedMotion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { cx } from './ui'

const SIDES = ['defend', 'attack']

/** The rotating loops are for larger screens; phones, data savers and reduced motion get the still. */
function useLoops() {
  const reduce = useReducedMotion()
  const [wide, setWide] = useState(false)
  useEffect(() => {
    const q = window.matchMedia('(min-width: 768px)')
    const sync = () => setWide(q.matches && !navigator.connection?.saveData)
    sync()
    q.addEventListener('change', sync)
    return () => q.removeEventListener('change', sync)
  }, [])
  return wide && !reduce
}

/** Energy particles that rise from the platform. Takes its colour from --accent, pauses off screen. */
function Particles() {
  const ref = useRef(null)
  const reduce = useReducedMotion()
  useEffect(() => {
    const canvas = ref.current
    if (!canvas || reduce) return
    const ctx = canvas.getContext('2d')
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
    let w = 0
    let h = 0
    let raf = 0
    let visible = false
    let last = 0
    const spawn = (p, anywhere) => {
      const beam = Math.random() < 0.55
      p.x = beam ? 0.5 + (Math.random() - 0.5) * 0.42 : Math.random()
      p.y = anywhere ? Math.random() : beam ? 0.8 : 1.02
      p.v = (beam ? 0.05 : 0.016) * (0.5 + Math.random())
      p.s = (beam ? 0.7 : 0.5) + Math.random() * 1.3
      p.a = 0.25 + Math.random() * 0.65
      p.w = Math.random() * 6.28
      return p
    }
    const dots = Array.from({ length: 80 }, () => spawn({}, true))
    const size = () => {
      w = canvas.clientWidth
      h = canvas.clientHeight
      canvas.width = w * dpr
      canvas.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    const frame = (t) => {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(0.05, (t - last) / 1000)
      last = t
      ctx.clearRect(0, 0, w, h)
      ctx.fillStyle = getComputedStyle(canvas).color
      for (const p of dots) {
        p.y -= p.v * dt
        p.w += dt
        if (p.y < 0.03) spawn(p, false)
        const fade = Math.min(1, p.y * 4, (1.02 - p.y) * 8)
        ctx.globalAlpha = Math.max(0, p.a * fade * (0.7 + 0.3 * Math.sin(p.w * 2)))
        ctx.beginPath()
        ctx.arc((p.x + Math.sin(p.w) * 0.006) * w, p.y * h, p.s, 0, 6.28)
        ctx.fill()
      }
    }
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting === visible) return
      visible = e.isIntersecting
      if (visible) {
        last = performance.now()
        raf = requestAnimationFrame(frame)
      } else cancelAnimationFrame(raf)
    })
    const ro = new ResizeObserver(size)
    size()
    io.observe(canvas)
    ro.observe(canvas)
    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
      ro.disconnect()
    }
  }, [reduce])
  return <canvas ref={ref} className="absolute inset-0 size-full text-accent-hi" />
}

/**
 * The CipherHall shield over its platform, in blue (defend) or crimson (attack).
 * Both renders share one timeline, so a switch is a pure change of light.
 */
export function SecurityCore({ side, className }) {
  const loops = useLoops()
  const reduce = useReducedMotion()
  const videos = useRef({})

  useEffect(() => {
    if (!loops) return
    const on = videos.current[side]
    const off = videos.current[side === 'attack' ? 'defend' : 'attack']
    if (!on) return
    if (off && off.currentTime && on.readyState > 0) on.currentTime = off.currentTime
    on.play().catch(() => {})
    const t = setTimeout(() => off?.pause(), 1300)
    return () => clearTimeout(t)
  }, [side, loops])

  return (
    <div className={cx('hero-core', className)} aria-hidden>
      {SIDES.map((s) => {
        const shown = s === side ? 'opacity-100' : 'opacity-0'
        return loops ? (
          <video
            key={`${s}-loop`}
            ref={(el) => {
              videos.current[s] = el
            }}
            className={shown}
            src={`/art/core-${s}.mp4`}
            poster={`/art/core-${s}.webp`}
            muted
            loop
            playsInline
            autoPlay={s === 'defend'}
            preload={s === 'defend' ? 'auto' : 'metadata'}
          />
        ) : (
          <img key={s} src={`/art/core-${s}.webp`} alt="" className={shown} width="1000" height="1000" />
        )
      })}
      <Particles />
      <svg viewBox="0 0 1000 1000" className="absolute inset-0 size-full overflow-visible">
        {[
          { rx: 520, ry: 120, r: -13, cy: 400 },
          { rx: 470, ry: 150, r: 11, cy: 455 },
        ].map((o, i) => {
          const path = `M${500 - o.rx} ${o.cy}a${o.rx} ${o.ry} 0 1 0 ${o.rx * 2} 0a${o.rx} ${o.ry} 0 1 0 ${-o.rx * 2} 0`
          return (
            <g key={o.r} transform={`rotate(${o.r} 500 ${o.cy})`}>
              <path d={path} className="orbit" opacity="0.45" />
              <path d={path} pathLength="100" className="orbit-run" style={{ animationDelay: `${-i * 4}s`, animationDuration: `${9 + i * 4}s` }} />
              {[0, 0.46].map((at) => (
                <g key={at}>
                  <circle r="13" fill="var(--accent)" opacity="0.28" />
                  <circle r="4.5" fill="#fff" />
                  {reduce ? null : <animateMotion dur={`${26 + i * 9}s`} begin={`${-at * (26 + i * 9)}s`} repeatCount="indefinite" path={path} />}
                </g>
              ))}
            </g>
          )
        })}
      </svg>
    </div>
  )
}
