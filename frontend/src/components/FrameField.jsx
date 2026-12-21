import { useEffect, useRef, useState } from 'react'
import { decoderFor, pictureFilm, videoFilm } from '../lib/film'
import { FILM, FRAME_SETS, PREVIEWS, around, bracket, filmFrame, positionOf, previewCell } from '../lib/frames'
import { openScreen } from '../lib/screen'

/** What the film is doing right now, for anything that wants to show it (the landing page's readout). */
const listeners = new Set()
let status = { loaded: 0, total: 1, frame: 0, ready: false }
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

/** Canvas pixels per pixel of film. A device that cannot keep up moves down the list. */
const QUALITY = [1, 0.8, 0.66]
/** How far from the exact frame a decoded one may be and still be used. A little over a group of frames. */
const REACH = 10

/**
 * The film behind every page. One canvas lives in the page frame, so the film loads once per
 * visit. Full-size frames are decoded around the scroll position, off the main thread. Small
 * pictures of the whole film stand in wherever a full-size frame has not arrived yet. The drawn
 * position eases towards the scroll, and the loop stops once there. With reduced motion or data
 * saving on, a single still is shown.
 */
export function FrameField({ path }) {
  const canvasRef = useRef(null)
  const pathRef = useRef(path)
  const kickRef = useRef(() => {})
  // Counts up when the browser gives back a graphics context it had taken away.
  const [session, setSession] = useState(0)

  useEffect(() => {
    pathRef.current = path
    kickRef.current()
  }, [path])

  useEffect(() => {
    const canvas = canvasRef.current
    const screen = openScreen(canvas)
    // Without WebGL the still from index.html stays.
    if (!screen) return undefined
    const set = window.innerWidth / window.innerHeight < 0.95 ? FRAME_SETS.tall : FRAME_SETS.wide
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.connection?.saveData === true
    const stop = new AbortController()
    let film = null
    let vw = 0
    let vh = 0
    let maxScroll = 0
    let y = 0
    let raf = 0
    let alive = true
    let shown = null
    let sharp = 0 // how far the full-size frames have faded in
    let pair = null // the full-size frames on screen
    let before = 0
    let speed = 0 // film frames a second
    let samples = 0
    let late = 0
    let quality = 0
    let raises = 2 // how often the resolution may still go back up

    /** Which of the film's own frames belongs to a position. */
    const frameAt = (pos) => (film.count === FILM.COUNT ? filmFrame(pos) : pos * (film.count - 1))

    const goal = () => {
      const l = look(pathRef.current, y, vw, vh)
      return { pos: still ? positionOf(pathRef.current, 0, 1) : positionOf(pathRef.current, y, maxScroll), ...l }
    }

    const paint = (ease) => {
      const { width: w, height: h } = canvas
      const [cw, ch] = set.cell
      const scale = Math.max(w / cw, (h / ch) * shown.zoom)
      const dw = cw * scale
      const dh = ch * scale
      const box = [(w - dw) / 2 + shown.dx * w, (h - dh) / 2 + shown.dy * h, dw, dh]

      let ready = false
      if (film) {
        const { has } = screen
        // A still is one whole frame: its neighbour is never downloaded to blend with.
        const at = still ? Math.round(frameAt(shown.pos)) : frameAt(shown.pos)
        const found = bracket(at, REACH, has)
        if (found) pair = found
        else if (pair && !(has(pair.lo) && has(pair.hi))) pair = null
        ready = Boolean(pair) && Math.abs(pair.lo - at) <= REACH + 1
        if (!pair) sharp = 0
      }
      sharp += ((ready ? 1 : 0) - sharp) * ease
      if (sharp > 0.985 && ready) sharp = 1
      if (sharp < 0.015 && !ready) sharp = 0

      let near = null
      if (sharp < 1) {
        const n = around((shown.pos * (set.count - 1)) / set.step, PREVIEWS, (k) => screen.hasSheet(previewCell(k).sheet))
        if (n) near = { a: previewCell(n.lo), b: previewCell(n.hi), t: n.t }
      }
      screen.draw({ box, pair, near, sharp, dim: shown.dim, film: film?.count === FILM.COUNT ? set.film : set.size, detail: quality > 1 ? 0 : 0.45, feather: Math.min(1, shown.dx * 8) })
      if (near || (pair && sharp > 0)) endBoot()
      const frame = Math.round(filmFrame(shown.pos))
      if (frame !== status.frame) report({ frame, hidden: y > vh })
      return ready ? sharp < 1 : sharp > 0
    }

    const tick = (now) => {
      raf = 0
      // Easing goes by time, not by frame, so a dropped frame does not slow the film down.
      const dt = before ? Math.min(64, now - before) : 16
      if (before) watchPace(now - before)
      before = now
      const ease = 1 - Math.exp(-dt / 75)
      const to = goal()
      if (!shown || still) shown = to
      let moving = false
      for (const k of ['pos', 'dim', 'dx', 'dy', 'zoom']) {
        const gap = to[k] - shown[k]
        if (Math.abs(gap) > 0.0006) {
          let step = gap * ease
          // The film never plays faster than it can be decoded. After a big move it catches up.
          if (k === 'pos' && film) {
            const most = ((film.topSpeed / FILM.COUNT) * dt) / 1000
            step = Math.max(-most, Math.min(most, step))
            speed += ((Math.abs(step) * FILM.COUNT * 1000) / dt - speed) * 0.3
          }
          shown[k] += step
          moving = true
        } else {
          shown[k] = to[k]
          if (k === 'pos') speed = 0
        }
      }
      if (film) film.focus(frameAt(shown.pos), Math.sign(to.pos - shown.pos), speed)
      const fading = paint(still ? 1 : ease)
      if (moving || fading) kick()
      else before = 0
    }
    const kick = () => {
      if (alive && !raf) raf = requestAnimationFrame(tick)
    }
    kickRef.current = kick

    /**
     * Lowers the canvas resolution when most frames are late, and raises it again once they are not.
     * A long stop says that something else was busy, not that drawing the film is too much work.
     */
    const watchPace = (ms) => {
      if (ms > 100) return
      samples += 1
      if (ms > 24) late += 1
      if (samples < 120) return
      if (late > 72 && quality < QUALITY.length - 1) {
        quality += 1
        measure()
      } else if (late < 4 && quality > 0 && raises > 0) {
        quality -= 1
        raises -= 1
        measure()
      }
      samples = 0
      late = 0
    }

    const measure = () => {
      vw = canvas.clientWidth
      vh = canvas.clientHeight
      // The film covers the window, so more pixels than it has would add work and no detail.
      const cover = Math.max(vw / set.film[0], vh / set.film[1])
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

    let filmStop = null
    const closeFilm = () => {
      filmStop?.abort()
      film?.close()
    }
    const open = (make, config) => {
      closeFilm()
      filmStop = new AbortController()
      pair = null
      film = make({
        set,
        config,
        screen,
        signal: filmStop.signal,
        only: still,
        keep: (i) => i === pair?.lo || i === pair?.hi,
        onFrame: (i) => shown && Math.abs(i - frameAt(shown.pos)) < REACH && kick(),
        onFile: (loaded, total) => {
          report({ loaded, total, ready: true })
          if (film?.slow) loadSheets()
          kick()
        },
        // The decoder gave up, for example after the computer slept: carry on with the pictures.
        onFail: () => alive && open(pictureFilm),
      })
      kick()
    }

    const loadSheet = (s) =>
      fetch(`${set.preview}${s}.webp`, { signal: stop.signal, priority: s ? 'auto' : 'high' })
        .then((res) => (res.ok ? res.blob() : Promise.reject(new Error(`Preview ${s} answered ${res.status}`))))
        .then((file) => createImageBitmap(file))
        .then((picture) => {
          if (alive) screen.putSheet(s, picture)
          picture.close()
          if (!alive) return
          report({ ready: true })
          kick()
        })
        .catch(() => alive && new Promise((r) => setTimeout(r, 3000)).then(() => alive && loadSheet(s)))
    // The first sheet covers the film coarsely. The other two are only worth it on a slow connection.
    let sheetsAsked = false
    const loadSheets = () => {
      if (sheetsAsked) return
      sheetsAsked = true
      loadSheet(1)
      loadSheet(2)
    }

    // Behind a page with text the opening still is as quiet as the film will be.
    if (pathRef.current !== '/') document.getElementById('boot')?.style.setProperty('opacity', '0.35')
    measure()
    if (still) open(pictureFilm)
    else {
      loadSheet(0)
      decoderFor(set).then((config) => alive && open(config ? videoFilm : pictureFilm, config))
    }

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
    document.addEventListener('visibilitychange', kick)
    const lose = (event) => {
      event.preventDefault()
      alive = false
    }
    const regain = () => setSession((n) => n + 1)
    canvas.addEventListener('webglcontextlost', lose)
    canvas.addEventListener('webglcontextrestored', regain)
    return () => {
      alive = false
      canvas.removeEventListener('webglcontextlost', lose)
      canvas.removeEventListener('webglcontextrestored', regain)
      stop.abort()
      cancelAnimationFrame(raf)
      grow.disconnect()
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', scrolled)
      closeFilm()
      document.removeEventListener('visibilitychange', kick)
      screen.close()
    }
  }, [session])

  return (
    <div className="ambient" aria-hidden>
      <canvas ref={canvasRef} />
    </div>
  )
}
