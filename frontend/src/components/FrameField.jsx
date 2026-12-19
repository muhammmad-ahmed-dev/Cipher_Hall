import { useEffect, useRef } from 'react'
import { FRAME_SETS, PREVIEWS, SHEETS, around, nextWanted, positionOf, previewCell } from '../lib/frames'

/** What the film is doing right now, for anything that wants to show it (the landing page's readout). */
const listeners = new Set()
let status = { loaded: 0, total: PREVIEWS, frame: 0 }
export function watchFilm(fn) {
  listeners.add(fn)
  fn(status)
  return () => listeners.delete(fn)
}
const report = (next) => {
  status = { ...status, ...next }
  listeners.forEach((fn) => fn(status))
}

/** Fades out the still from index.html once the film has something to show in its place. */
function endBoot() {
  const boot = document.getElementById('boot')
  if (!boot || boot.className) return
  boot.className = 'is-done'
  boot.style.opacity = 0
  setTimeout(() => boot.remove(), 700)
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

/** Decoded full-size frames are large, so only those this close to the scroll position are kept. */
const KEEP = 12
/** On a slow connection, only frames this close are downloaded at full size. */
const SLOW_REACH = 10
/** Canvas pixels per pixel of film. A device that cannot keep up moves down the list. */
const QUALITY = [1.1, 0.8, 0.6]

/**
 * The film behind every page. One canvas lives in the page frame, so the film loads once per
 * visit. Small pictures of the whole film arrive first and always play, whatever the connection;
 * full-size frames are fetched around the scroll position and fade in over them. Decoding happens
 * off the main thread. The drawn position eases towards the scroll, and the loop stops once there.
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
    const stop = new AbortController()
    const sheets = []
    const files = new Map() // frame → its compressed file
    const bitmaps = new Map() // frame → decoded picture, near the scroll position only
    const busy = new Set()
    let decoding = 0
    let fetching = 0
    let wait = /2g|3g/.test(navigator.connection?.effectiveType ?? '') ? 2000 : 0
    let vw = 0
    let vh = 0
    let maxScroll = 0
    let y = 0
    let raf = 0
    let alive = true
    let shown = null
    let target = 0
    let sharp = 0 // how far the full-size frames have faded in
    let pair = null // the full-size frames on screen
    let before = 0
    let late = 0
    let busyScrolling = false
    let samples = 0
    let quality = 0

    const goal = () => {
      const l = look(pathRef.current, y, vw, vh)
      return { pos: still ? positionOf(pathRef.current, 0, 1) : positionOf(pathRef.current, y, maxScroll), ...l }
    }

    const paint = (ease) => {
      const { width: w, height: h } = canvas
      // A still is one whole frame: its neighbour is never downloaded to blend with.
      const at = still ? Math.round(shown.pos * last) : shown.pos * last
      const [cw, ch] = set.cell
      const scale = Math.max(w / cw, (h / ch) * shown.zoom)
      const dw = cw * scale
      const dh = ch * scale
      const box = [(w - dw) / 2 + shown.dx * w, (h - dh) / 2 + shown.dy * h, dw, dh]

      const lo = Math.floor(at)
      const t = at - lo
      const hi = t > 0.04 ? lo + 1 : lo
      const ready = bitmaps.has(lo) && bitmaps.has(hi)
      if (ready) pair = { lo, hi, t }
      else if (pair && !(bitmaps.has(pair.lo) && bitmaps.has(pair.hi))) {
        pair = null
        sharp = 0
      }
      sharp += ((ready ? 1 : 0) - sharp) * ease
      if (sharp > 0.985 && ready) sharp = 1
      if (sharp < 0.015 && !ready) sharp = 0

      ctx.globalAlpha = 1
      ctx.fillStyle = '#000'
      ctx.fillRect(0, 0, w, h)
      if (sharp < 1) {
        const near = around(at / set.step, PREVIEWS, (k) => Boolean(sheets[previewCell(k).sheet]))
        const draw = (k, alpha) => {
          const c = previewCell(k)
          ctx.globalAlpha = alpha
          ctx.drawImage(sheets[c.sheet], c.col * cw, c.row * ch, cw, ch, ...box)
        }
        if (near) {
          draw(near.lo, 1)
          endBoot()
          if (near.t > 0.02) draw(near.hi, near.t)
        }
      }
      if (pair && sharp > 0) {
        ctx.globalAlpha = sharp
        ctx.drawImage(bitmaps.get(pair.lo), ...box)
        endBoot()
        // Blend into the next frame, so slow scrolling glides instead of stepping.
        if (pair.hi !== pair.lo) {
          ctx.globalAlpha = sharp * pair.t
          ctx.drawImage(bitmaps.get(pair.hi), ...box)
        }
      }
      ctx.globalAlpha = shown.dim
      ctx.fillRect(0, 0, w, h)
      const frame = Math.round(shown.pos * (FRAME_SETS.wide.count - 1))
      if (frame !== status.frame) report({ frame, hidden: y > vh })
      return ready ? sharp < 1 : sharp > 0
    }

    const tick = (now) => {
      raf = 0
      // Easing goes by time, not by frame, so a dropped frame does not slow the film down.
      const dt = before ? Math.min(64, now - before) : 16
      if (before) watchPace(now - before)
      before = now
      const ease = 1 - Math.exp(-dt / 110)
      const to = goal()
      target = to.pos * last
      if (!shown || still) shown = to
      let moving = false
      for (const k of ['pos', 'dim', 'dx', 'dy', 'zoom']) {
        const gap = to[k] - shown[k]
        if (Math.abs(gap) > 0.0006) {
          shown[k] += gap * ease
          moving = true
        } else shown[k] = to[k]
      }
      busyScrolling = Math.abs(to.pos - shown.pos) * last > 0.5
      const fading = paint(still ? 1 : ease)
      pump()
      if (moving || fading) kick()
      else {
        before = 0
        pump()
      }
    }
    const kick = () => {
      if (alive && !raf) raf = requestAnimationFrame(tick)
    }
    kickRef.current = kick

    /** Lowers the canvas resolution when most frames are late, not for a single hitch. */
    const watchPace = (ms) => {
      samples += 1
      if (ms > 24) late += 1
      if (samples < 120) return
      if (late > 72 && quality < QUALITY.length - 1) {
        quality += 1
        measure()
      }
      samples = 0
      late = 0
    }

    const measure = () => {
      vw = canvas.clientWidth
      vh = canvas.clientHeight
      // The film covers the window, so more pixels than it has would add work and no detail.
      const cover = Math.max(vw / set.size[0], vh / set.size[1])
      const dpr = Math.min(window.devicePixelRatio || 1, QUALITY[quality] / cover)
      const w = Math.round(vw * dpr)
      const h = Math.round(vh * dpr)
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }
      y = window.scrollY
      maxScroll = document.documentElement.scrollHeight - window.innerHeight
      kick()
    }

    const get = async (url, priority) => {
      const res = await fetch(url, { signal: stop.signal, priority })
      if (!res.ok) throw new Error(`${url} answered ${res.status}`)
      return res.blob()
    }

    /** Keeps downloads and decoded pictures centred on where the reader is. */
    const pump = () => {
      if (!alive) return
      const near = (i) => Math.abs(i - target) <= KEEP
      for (const [i, bmp] of bitmaps) {
        if (Math.abs(i - target) > KEEP + 6 && i !== pair?.lo && i !== pair?.hi) {
          bmp.close()
          bitmaps.delete(i)
        }
      }
      const reach = still ? 0 : KEEP
      while (decoding < 2) {
        const i = nextWanted(target, set.count, reach, (n) => files.has(n) && !bitmaps.has(n) && !busy.has(n))
        if (i < 0) break
        busy.add(i)
        decoding += 1
        createImageBitmap(files.get(i))
          .then((bmp) => {
            if (!alive || !near(i)) return bmp.close()
            bitmaps.set(i, bmp)
            if (Math.abs(i - (shown?.pos ?? 0) * last) < 2) kick()
          })
          .catch(() => files.delete(i))
          .finally(() => {
            busy.delete(i)
            decoding -= 1
            pump()
          })
      }
      // Until the small pictures are in, they get the connection to themselves.
      if (!still && sheets.filter(Boolean).length < SHEETS) return
      // While the page is moving, or on a slow connection, only what is close by is worth fetching.
      const slow = wait > 900 || busyScrolling
      while (fetching < (slow ? 2 : 4)) {
        const i = nextWanted(target, set.count, still ? 0 : slow ? SLOW_REACH : set.count, (n) => !files.has(n) && !busy.has(n))
        if (i < 0) break
        busy.add(i)
        fetching += 1
        const t0 = performance.now()
        get(`${set.dir}/${String(i).padStart(3, '0')}.webp`, 'low')
          .then((file) => {
            files.set(i, file)
            const took = performance.now() - t0
            wait = wait ? wait + (took - wait) * 0.2 : took
            busy.delete(i)
          })
          // A dropped connection: leave this frame for a few seconds, then try again.
          .catch(() => alive && setTimeout(() => (busy.delete(i), pump()), 4000))
          .finally(() => {
            fetching -= 1
            pump()
          })
      }
    }

    const loadSheet = (s) =>
      get(`${set.preview}${s}.webp`, s ? 'auto' : 'high')
        .then((file) => createImageBitmap(file))
        .then((bmp) => {
          if (!alive) return bmp.close()
          sheets[s] = bmp
          report({ loaded: status.loaded + PREVIEWS / SHEETS })
          kick()
        })
        .catch(() => alive && new Promise((r) => setTimeout(r, 3000)).then(() => alive && loadSheet(s)))

    // Behind a page with text the opening still is as quiet as the film will be.
    if (pathRef.current !== '/') document.getElementById('boot')?.style.setProperty('opacity', '0.35')
    report({ loaded: 0, total: PREVIEWS })
    measure()
    if (still) report({ loaded: PREVIEWS })
    else loadSheet(0).then(() => Promise.all([loadSheet(1), loadSheet(2)]))

    // Pages grow when their data arrives, which changes how far there is to scroll.
    const grow = new ResizeObserver(measure)
    grow.observe(document.body)
    window.addEventListener('resize', measure)
    // Read here, before anything has changed the page in this frame, so it costs no layout.
    const scrolled = () => {
      y = window.scrollY
      kick()
    }
    window.addEventListener('scroll', scrolled, { passive: true })
    return () => {
      alive = false
      stop.abort()
      cancelAnimationFrame(raf)
      grow.disconnect()
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', scrolled)
      for (const bmp of [...sheets, ...bitmaps.values()]) bmp?.close()
    }
  }, [])

  return (
    <div className="ambient" aria-hidden>
      <canvas ref={canvasRef} />
    </div>
  )
}
