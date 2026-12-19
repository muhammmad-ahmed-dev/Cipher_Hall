import { useEffect, useRef } from 'react'
import { FRAME_SETS, loadOrder, positionOf } from '../lib/frames'

/** What the film is doing right now, for anything that wants to show it (the landing page's readout). */
const listeners = new Set()
let status = { loaded: 0, total: FRAME_SETS.wide.count, frame: 0 }
export function watchFilm(fn) {
  listeners.add(fn)
  fn(status)
  return () => listeners.delete(fn)
}
const report = (next) => {
  status = { ...status, ...next }
  listeners.forEach((fn) => fn(status))
}

const clamp = (n) => Math.min(1, Math.max(0, n))

/** How dark the film is behind a page: vivid on the landing hero, quiet wherever people read or work. */
function look(path, y, vw, vh) {
  if (path.startsWith('/learn/')) return { dim: 0.93, dx: 0, dy: 0, zoom: 1 }
  if (path !== '/') return { dim: 0.8, dx: 0, dy: 0, zoom: 1 }
  const past = clamp(y / (vh * 0.85))
  // In the hero the skull stands beside the headline on wide screens and above it on narrow ones.
  const beside = vw >= 1024
  return { dim: 0.04 + past * 0.42, dx: beside ? 0.215 * (1 - past) : 0, dy: beside ? 0 : -0.1 * (1 - past), zoom: beside ? 1 : 0.8 + 0.2 * past }
}

/**
 * The film behind every page. One canvas lives in the page frame, so the frames load once per
 * visit. The drawn frame eases towards the scroll position, and the loop stops once it is there.
 * With reduced motion or data saving on, a single still is shown.
 */
export function FrameField({ path }) {
  const canvasRef = useRef(null)
  const pathRef = useRef(path)
  const kickRef = useRef(() => {})

  useEffect(() => {
    pathRef.current = path
    kickRef.current()
  }, [path])

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d', { alpha: false })
    const set = window.innerWidth / window.innerHeight < 0.95 ? FRAME_SETS.tall : FRAME_SETS.wide
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.connection?.saveData === true
    const last = set.count - 1
    const frames = new Array(set.count)
    let vw = 0
    let vh = 0
    let maxScroll = 0
    let raf = 0
    let alive = true
    let loaded = 0
    let shown = null
    let drawn = -1

    const goal = () => {
      const y = window.scrollY
      const l = look(pathRef.current, y, vw, vh)
      return { pos: still ? positionOf(pathRef.current, 0, 1) : positionOf(pathRef.current, y, maxScroll), ...l }
    }

    /** The closest frame that has arrived, so a fast scroll never shows a gap. */
    const nearest = (i) => {
      for (let d = 0; d <= last; d++) {
        if (frames[i - d]) return i - d
        if (frames[i + d]) return i + d
      }
      return -1
    }

    const paint = () => {
      const { width: w, height: h } = canvas
      ctx.globalAlpha = 1
      ctx.fillStyle = '#000'
      ctx.fillRect(0, 0, w, h)
      const at = shown.pos * last
      const i = Math.floor(at)
      drawn = nearest(i)
      const base = frames[drawn]
      if (!base) return
      const scale = Math.max(w / base.naturalWidth, (h / base.naturalHeight) * shown.zoom)
      const dw = base.naturalWidth * scale
      const dh = base.naturalHeight * scale
      const x = (w - dw) / 2 + shown.dx * w
      const y = (h - dh) / 2 + shown.dy * h
      ctx.drawImage(base, x, y, dw, dh)
      // Blend into the next frame, so slow scrolling glides instead of stepping.
      const next = frames[i + 1]
      if (next && at - i > 0.04) {
        ctx.globalAlpha = at - i
        ctx.drawImage(next, x, y, dw, dh)
      }
      ctx.globalAlpha = shown.dim
      ctx.fillRect(0, 0, w, h)
      const frame = Math.round(shown.pos * (FRAME_SETS.wide.count - 1))
      if (frame !== status.frame) report({ frame })
    }

    const tick = () => {
      raf = 0
      const to = goal()
      if (!shown || still) shown = to
      let moving = false
      for (const k of ['pos', 'dim', 'dx', 'dy', 'zoom']) {
        const gap = to[k] - shown[k]
        if (Math.abs(gap) > 0.0006) {
          shown[k] += gap * 0.14
          moving = true
        } else shown[k] = to[k]
      }
      paint()
      if (moving) kick()
    }
    const kick = () => {
      if (alive && !raf) raf = requestAnimationFrame(tick)
    }
    kickRef.current = kick

    const measure = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      vw = canvas.clientWidth
      vh = canvas.clientHeight
      const w = Math.round(vw * dpr)
      const h = Math.round(vh * dpr)
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }
      maxScroll = document.documentElement.scrollHeight - window.innerHeight
      kick()
    }

    measure()
    const queue = still ? [Math.round(goal().pos * last)] : loadOrder(set.count, Math.round(goal().pos * last))
    const total = queue.length
    report({ loaded: 0, total })
    const loadNext = () => {
      const i = queue.shift()
      if (i === undefined || !alive) return
      const img = new Image()
      img.src = `${set.dir}/${String(i).padStart(3, '0')}.webp`
      img
        .decode()
        .then(() => {
          if (!alive) return
          frames[i] = img
          loaded += 1
          report({ loaded, total })
          // Redraw only when this frame is a better match than the one on screen.
          const at = Math.floor((shown?.pos ?? 0) * last)
          if (drawn < 0 || Math.abs(i - at) < Math.abs(drawn - at) || i === at + 1) kick()
        })
        .catch(() => {})
        .finally(loadNext)
    }
    for (let n = 0; n < 4; n++) loadNext()

    // Pages grow when their data arrives, which changes how far there is to scroll.
    const grow = new ResizeObserver(measure)
    grow.observe(document.body)
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', kick, { passive: true })
    return () => {
      alive = false
      cancelAnimationFrame(raf)
      grow.disconnect()
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', kick)
    }
  }, [])

  return (
    <div className="ambient" aria-hidden>
      <canvas ref={canvasRef} />
    </div>
  )
}
