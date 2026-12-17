/**
 * Point clouds for the 3D dot field. Every shape fills the same number of points so any shape can
 * morph into any other. Shapes fit inside a unit sphere and face the camera (+z) at rest.
 * A fixed share of the points is "dust": the same positions in every shape, so it never morphs.
 */

export const DUST_SHARE = 0.16

/** Small seeded random generator, so a shape looks the same on every visit. */
function rng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const TAU = Math.PI * 2

/** Writes points into `out` from index `start`; `fill(r, put)` calls put(x, y, z) until the share is used. */
function writer(out, start, count) {
  let i = start
  const end = start + count
  const put = (x, y, z) => {
    if (i >= end) return false
    out[i * 3] = x
    out[i * 3 + 1] = y
    out[i * 3 + 2] = z
    i += 1
    return true
  }
  return { put, left: () => end - i }
}

/** Splits `count` points between parts by weight and lets each part place its share. */
function parts(out, start, count, list) {
  const total = list.reduce((n, p) => n + p[0], 0)
  let at = start
  list.forEach(([weight, fill], k) => {
    const n = k === list.length - 1 ? start + count - at : Math.round((count * weight) / total)
    const w = writer(out, at, n)
    let guard = 0
    while (w.left() > 0 && guard < n * 40) {
      fill(w.put)
      guard += 1
    }
    // Anything a part could not place sits at the origin rather than staying unset.
    while (w.left() > 0) w.put(0, 0, 0)
    at += n
  })
}

/* ---------------------------------------------------------------- shield with keyhole */

const shieldHalfWidth = (y) => {
  if (y > 0.86 || y < -1) return 0
  if (y >= 0.05) return 0.78
  return 0.78 * Math.pow((y + 1) / 1.05, 0.62)
}
const shieldTop = (x) => 0.86 - 0.1 * x * x
const inKeyhole = (x, y) => {
  if (Math.hypot(x, y - 0.24) < 0.17) return true
  if (y < 0.24 && y > -0.34) return Math.abs(x) < 0.06 + (0.24 - y) * 0.09
  return false
}
const inShield = (x, y) => y < shieldTop(x) && Math.abs(x) < shieldHalfWidth(y) && !inKeyhole(x, y)
const shieldFront = (x, y) => {
  const w = shieldHalfWidth(y) || 0.01
  return 0.1 + 0.26 * Math.sqrt(Math.max(0, 1 - (x / w) ** 2))
}

function shield(out, start, count, r) {
  const area = () => {
    for (;;) {
      const x = (r() * 2 - 1) * 0.8
      const y = r() * 1.9 - 1.02
      if (inShield(x, y)) return [x, y]
    }
  }
  parts(out, start, count, [
    // The face is drawn in scan rows, like a hologram, rather than as random noise.
    [0.34, (put) => {
      const [x, y0] = area()
      const y = Math.round(y0 / 0.045) * 0.045
      if (inShield(x, y)) put(x, y, shieldFront(x, y))
    }],
    [0.1, (put) => { const [x, y] = area(); put(x, y, -0.1) }],
    // Two rings orbit the shield, which makes its depth readable as it turns.
    [0.12, (put) => {
      const t = r() * TAU
      const ring = r() < 0.55
      const R = ring ? 1.12 : 1.02
      const x = Math.cos(t) * R
      const z = Math.sin(t) * R
      const tilt = ring ? 0.32 : -0.5
      put(x, z * Math.sin(tilt) - 0.1 + (r() - 0.5) * 0.012, z * Math.cos(tilt))
    }],
    // Outer rim and the keyhole edge are traced densely so the silhouette reads crisply.
    [0.22, (put) => {
      const y = r() * 1.88 - 1.0
      const s = r() < 0.5 ? -1 : 1
      const x = s * shieldHalfWidth(y)
      if (y > shieldTop(x)) return
      put(x, y, -0.1 + r() * 0.2)
    }],
    [0.06, (put) => { const x = (r() * 2 - 1) * 0.78; put(x, shieldTop(x), -0.1 + r() * 0.2) }],
    [0.08, (put) => {
      const t = r() * TAU
      const x = Math.cos(t) * 0.17
      const y = 0.24 + Math.sin(t) * 0.17
      if (!(y < 0.24 && Math.abs(x) < 0.06)) put(x, y, 0.05 + r() * 0.2)
      else {
        const yy = 0.24 - r() * 0.58
        const xx = (r() < 0.5 ? -1 : 1) * (0.06 + (0.24 - yy) * 0.09)
        put(xx, yy, 0.05 + r() * 0.2)
      }
    }],
    // An inner ridge a little inside the rim, like an embossed border.
    [0.06, (put) => {
      const y = r() * 1.62 - 0.84
      const x = (r() < 0.5 ? -1 : 1) * shieldHalfWidth(y) * 0.84
      if (y < shieldTop(x) - 0.12) put(x, y, shieldFront(x, y) * 0.75 + 0.03)
    }],
  ])
}

/* ---------------------------------------------------------------- padlock, open or closed */

function padlock(open) {
  return (out, start, count, r) => {
    const W = 0.62
    const B = -0.95
    const T = 0.08
    const D = 0.26
    const R = 0.4
    const tube = 0.085
    const lift = open ? 0.32 : 0
    const swing = open ? -0.85 : 0
    const shackle = (x, y, z) => {
      // Open: the shackle lifts and turns about its left leg.
      const y2 = y + lift
      if (!swing) return [x, y2, z]
      const px = x + R
      return [px * Math.cos(swing) - z * Math.sin(swing) - R, y2, px * Math.sin(swing) + z * Math.cos(swing)]
    }
    parts(out, start, count, [
      [0.5, (put) => {
        // Surface of the body box, faces chosen by area.
        const face = r() * 3.4
        let x = (r() * 2 - 1) * W
        let y = B + r() * (T - B)
        let z = D
        if (face < 1.2) z = D
        else if (face < 1.9) z = -D
        else if (face < 2.4) { x = (r() < 0.5 ? -1 : 1) * W; z = (r() * 2 - 1) * D }
        else if (face < 2.9) { y = T; z = (r() * 2 - 1) * D }
        else { y = B; z = (r() * 2 - 1) * D }
        const kx = x
        const ky = y + 0.42
        if (z === D && (Math.hypot(kx, ky - 0.05) < 0.1 || (Math.abs(kx) < 0.04 && ky < 0.05 && ky > -0.2))) return
        put(x, y, z)
      }],
      [0.1, (put) => {
        // Keyhole ring on the front face.
        const t = r() * TAU
        put(Math.cos(t) * 0.1, -0.37 + Math.sin(t) * 0.1, D + 0.02)
      }],
      [0.4, (put) => {
        // Shackle: two legs and a half torus.
        const u = r() * TAU
        const legLen = 0.34
        const pick = r()
        let p
        if (pick < 0.58) {
          const a = r() * Math.PI
          const cx = Math.cos(a) * R
          const cy = T + legLen + Math.sin(a) * R
          p = [cx + Math.cos(u) * tube * Math.cos(a), cy + Math.cos(u) * tube * Math.sin(a), Math.sin(u) * tube]
        } else {
          const side = pick < 0.79 ? -1 : 1
          p = [side * R + Math.cos(u) * tube, T + r() * legLen, Math.sin(u) * tube]
        }
        put(...shackle(...p))
      }],
    ])
  }
}

/* ---------------------------------------------------------------- globe with network arcs */

function globe(out, start, count, r) {
  const R = 0.88
  const onSphere = () => {
    const u = r() * 2 - 1
    const t = r() * TAU
    const s = Math.sqrt(1 - u * u)
    return [s * Math.cos(t), u, s * Math.sin(t)]
  }
  const hubs = Array.from({ length: 18 }, onSphere)
  const links = Array.from({ length: 26 }, () => [hubs[Math.floor(r() * hubs.length)], hubs[Math.floor(r() * hubs.length)]])
  parts(out, start, count, [
    [0.38, (put) => { const p = onSphere(); put(p[0] * R, p[1] * R, p[2] * R) }],
    [0.2, (put) => {
      // Latitude and longitude lines.
      const t = r() * TAU
      if (r() < 0.5) {
        const lat = (Math.floor(r() * 7) - 3) * 0.38
        const c = Math.cos(lat) * R
        put(c * Math.cos(t), Math.sin(lat) * R, c * Math.sin(t))
      } else {
        const lon = Math.floor(r() * 8) * (Math.PI / 8)
        put(Math.cos(t) * Math.cos(lon) * R, Math.sin(t) * R, Math.cos(t) * Math.sin(lon) * R)
      }
    }],
    [0.3, (put) => {
      // Arcs that lift off the surface between two hubs, like traffic between cities.
      const [a, b] = links[Math.floor(r() * links.length)]
      const dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
      const ang = Math.acos(Math.max(-1, Math.min(1, dot)))
      if (ang < 0.2) return
      const t = r()
      const s = Math.sin(ang)
      const k1 = Math.sin((1 - t) * ang) / s
      const k2 = Math.sin(t * ang) / s
      const h = R * (1 + 0.28 * Math.sin(Math.PI * t) * (ang / Math.PI + 0.3))
      put((a[0] * k1 + b[0] * k2) * h, (a[1] * k1 + b[1] * k2) * h, (a[2] * k1 + b[2] * k2) * h)
    }],
    [0.06, (put) => {
      const [x, y, z] = hubs[Math.floor(r() * hubs.length)]
      const j = 0.035
      put(x * R + (r() - 0.5) * j, y * R + (r() - 0.5) * j, z * R + (r() - 0.5) * j)
    }],
    [0.06, (put) => {
      // A tilted orbit ring.
      const t = r() * TAU
      const x = Math.cos(t) * 1.18
      const z = Math.sin(t) * 1.18
      put(x, z * 0.34 + (r() - 0.5) * 0.01, z * 0.94)
    }],
  ])
}

/* ---------------------------------------------------------------- double helix of data */

function helix(out, start, count, r) {
  const turns = 2.2
  const H = 1.05
  const rad = 0.42
  parts(out, start, count, [
    [0.62, (put) => {
      const t = r()
      const a = t * turns * TAU + (r() < 0.5 ? 0 : Math.PI)
      const u = r() * TAU
      const th = 0.05
      put(Math.cos(a) * rad + Math.cos(u) * th, (t * 2 - 1) * H + Math.sin(u) * th, Math.sin(a) * rad + Math.sin(u) * th * 0.6)
    }],
    [0.3, (put) => {
      // Rungs between the two strands.
      const k = Math.floor(r() * 26)
      const t = (k + 0.5) / 26
      const a = t * turns * TAU
      const s = r() * 2 - 1
      put(Math.cos(a) * rad * s, (t * 2 - 1) * H, Math.sin(a) * rad * s)
    }],
    [0.08, (put) => {
      // Loose bits streaming around the helix.
      const t = r()
      const a = r() * TAU
      const d = 0.62 + r() * 0.35
      put(Math.cos(a) * d, (t * 2 - 1) * H * 1.1, Math.sin(a) * d)
    }],
  ])
}

/* ---------------------------------------------------------------- processor chip with traces */

function chip(out, start, count, r) {
  const S = 0.5
  const pins = 7
  const traces = Array.from({ length: 28 }, () => {
    const side = Math.floor(r() * 4)
    const k = Math.floor(r() * pins)
    const off = ((k + 0.5) / pins) * 2 - 1
    const len1 = 0.18 + r() * 0.2
    const len2 = (r() - 0.5) * 0.5
    const len3 = 0.1 + r() * 0.25
    return { side, off, len1, len2, len3 }
  })
  const rot = (side, a, b) => {
    // a = outward distance from the centre, b = along the edge.
    if (side === 0) return [b, a]
    if (side === 1) return [a, -b]
    if (side === 2) return [-b, -a]
    return [-a, b]
  }
  parts(out, start, count, [
    [0.3, (put) => put((r() * 2 - 1) * S, (r() * 2 - 1) * S, 0.06)],
    [0.08, (put) => {
      // Package edge.
      const e = r() * 2 - 1
      const [x, y] = rot(Math.floor(r() * 4), S, e * S)
      put(x, y, -0.06 + r() * 0.12)
    }],
    [0.14, (put) => {
      // Raised die with a bright outline.
      const d = 0.27
      if (r() < 0.5) put((r() * 2 - 1) * d, (r() * 2 - 1) * d, 0.12)
      else {
        const e = r() * 2 - 1
        const [x, y] = rot(Math.floor(r() * 4), d, e * d)
        put(x, y, 0.12 + r() * 0.03)
      }
    }],
    [0.16, (put) => {
      // Pins.
      const side = Math.floor(r() * 4)
      const k = Math.floor(r() * pins)
      const b = (((k + 0.5) / pins) * 2 - 1) * S * 0.9 + (r() - 0.5) * 0.05
      const [x, y] = rot(side, S + r() * 0.14, b)
      put(x, y, (r() - 0.5) * 0.04)
    }],
    [0.28, (put) => {
      // Circuit traces leaving the pins with right-angle turns, and a pad at the end.
      const t = traces[Math.floor(r() * traces.length)]
      const base = t.off * S * 0.9
      const total = t.len1 + Math.abs(t.len2) + t.len3
      const d = r() * total
      let a
      let b
      if (d < t.len1) { a = S + 0.14 + d; b = base }
      else if (d < t.len1 + Math.abs(t.len2)) { a = S + 0.14 + t.len1; b = base + Math.sign(t.len2) * (d - t.len1) }
      else { a = S + 0.14 + t.len1 + (d - t.len1 - Math.abs(t.len2)); b = base + t.len2 }
      const [x, y] = rot(t.side, a, b)
      put(x, y, 0)
    }],
    [0.04, (put) => {
      const t = traces[Math.floor(r() * traces.length)]
      const [x, y] = rot(t.side, S + 0.14 + t.len1 + t.len3, t.off * S * 0.9 + t.len2)
      const u = r() * TAU
      put(x + Math.cos(u) * 0.03, y + Math.sin(u) * 0.03, 0)
    }],
  ])
}

/* ---------------------------------------------------------------- fingerprint */

function fingerprint(out, start, count, r) {
  const ridges = 15
  const gaps = Array.from({ length: ridges }, () => [r() * TAU, 0.25 + r() * 0.5])
  parts(out, start, count, [
    [0.9, (put) => {
      const k = Math.floor(r() * ridges)
      const rad = 0.07 + k * 0.062
      const t = r() * TAU
      const [g, w] = gaps[k]
      const diff = Math.abs(((t - g + Math.PI) % TAU + TAU) % TAU - Math.PI)
      if (k > 3 && diff < w * 0.5) return
      // Lower ridges open out into the loose arches at the base of a fingertip.
      let x = Math.cos(t) * rad
      let y = Math.sin(t) * rad * 1.28 + 0.06
      if (y < -0.25) {
        const below = -0.25 - y
        y = -0.25 - below * 0.6
        x *= 1 + below * 0.9
      }
      put(x, y, 0.32 - (x * x + y * y) * 0.32 + (r() - 0.5) * 0.015)
    }],
    [0.1, (put) => {
      // A scan line across the print.
      const x = (r() * 2 - 1) * 1.0
      put(x, 0.02 + (r() - 0.5) * 0.012, 0.36)
    }],
  ])
}

/* ---------------------------------------------------------------- text and glyphs */

function glyph(text, { font = '700 200px "JetBrains Mono Variable", ui-monospace, monospace', width = 2.3 } = {}) {
  return (out, start, count, r) => {
    const c = document.createElement('canvas')
    c.width = 1000
    c.height = 300
    const g = c.getContext('2d', { willReadFrequently: true })
    g.fillStyle = '#fff'
    g.font = font
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(text, 500, 160)
    const data = g.getImageData(0, 0, c.width, c.height).data
    const pts = []
    let minX = Infinity
    let maxX = -Infinity
    for (let y = 0; y < c.height; y += 2) {
      for (let x = 0; x < c.width; x += 2) {
        if (data[(y * c.width + x) * 4 + 3] > 128) {
          pts.push(x, y)
          if (x < minX) minX = x
          if (x > maxX) maxX = x
        }
      }
    }
    const scale = width / Math.max(1, maxX - minX)
    const cx = (minX + maxX) / 2
    const w = writer(out, start, count)
    while (w.left() > 0) {
      if (!pts.length) {
        w.put(0, 0, 0)
        continue
      }
      const j = Math.floor(r() * (pts.length / 2)) * 2
      const x = (pts[j] - cx + r() * 2) * scale
      const y = (160 - pts[j + 1] + r() * 2) * scale
      w.put(x, y, (r() - 0.5) * 0.22)
    }
  }
}

/* ---------------------------------------------------------------- loose cloud */

function cloud(out, start, count, r) {
  // A slow spiral of points, like a galaxy seen at an angle.
  const w = writer(out, start, count)
  while (w.left() > 0) {
    const arm = Math.floor(r() * 3)
    const d = Math.pow(r(), 0.7) * 1.25
    const a = d * 3.2 + (arm * TAU) / 3 + (r() - 0.5) * 0.5
    w.put(Math.cos(a) * d, (r() - 0.5) * 0.12 * (1.3 - d * 0.5), Math.sin(a) * d)
  }
}

export const SHAPES = {
  shield,
  'lock-closed': padlock(false),
  'lock-open': padlock(true),
  globe,
  helix,
  chip,
  fingerprint,
  code: glyph('</>'),
  cloud,
}

/** How each shape turns at rest: flat shapes sway so they never show their thin edge. */
export const SPIN = {
  shield: 'sway',
  'lock-closed': 'sway',
  'lock-open': 'sway',
  globe: 'full',
  helix: 'full',
  chip: 'sway',
  fingerprint: 'sway',
  code: 'sway',
  cloud: 'full',
}

/** Builds one shape for `total` points; the dust share is identical in every shape. */
export function buildShape(name, total) {
  const out = new Float32Array(total * 3)
  const dust = Math.round(total * DUST_SHARE)
  const make = SHAPES[name] ?? SHAPES.shield
  make(out, 0, total - dust, rng(name.length * 7919 + 17))
  const r = rng(424242)
  for (let i = total - dust; i < total; i += 1) {
    out[i * 3] = (r() * 2 - 1) * 4.2
    out[i * 3 + 1] = (r() * 2 - 1) * 2.6
    out[i * 3 + 2] = -r() * 2.6 + 0.6
  }
  return out
}
