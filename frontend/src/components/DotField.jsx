import { useEffect, useRef } from 'react'
import { DUST_SHARE, SPIN, buildShape } from '../lib/dotShapes'
import { onDotScene } from '../lib/dotScene'

/*
 * One full-screen WebGL canvas behind every page: thousands of glowing dots that form a 3D object
 * (a shield, a padlock, a globe...). When the scene changes the dots scatter and fly into the new
 * shape. The cursor pushes dots aside. Plain WebGL 1, no library, so it adds a few kilobytes only.
 */

const VERT = `
attribute vec3 aFrom;
attribute vec3 aTo;
attribute vec4 aRand;
uniform float uMix, uTime, uAspect, uScale, uPx, uScatter, uFocal, uMouseOn, uSeam;
uniform vec2 uOffset, uMouse;
uniform mat3 uRot;
varying float vAlpha;
varying float vTone;
varying float vSide;

mat3 tilt(float x, float z) {
  float cx = cos(x), sx = sin(x), cz = cos(z), sz = sin(z);
  return mat3(cz, sz, 0.0, -sz, cz, 0.0, 0.0, 0.0, 1.0) * mat3(1.0, 0.0, 0.0, 0.0, cx, sx, 0.0, -sx, cx);
}

void main() {
  float ph = aRand.z * 6.2831;
  float kind = aRand.w;
  float glow = 1.0;
  vec3 v;
  if (kind > 1.5) {
    // Energy streams: dots race around the object on three tilted orbits, bright heads with fading tails.
    float k = floor(fract(aRand.x * 7.31) * 3.0);
    float R = 1.14 + k * 0.13;
    float speed = k == 1.0 ? -0.32 : (k == 2.0 ? 0.24 : 0.4);
    float a = aRand.x * 6.2831 + uTime * speed;
    float burst = sin(clamp(uMix, 0.0, 1.0) * 3.14159);
    R *= 1.0 + 0.55 * burst;
    vec3 p = vec3(cos(a) * R, sin(a * 3.0 + uTime + k) * 0.035 + (aRand.z - 0.5) * 0.045, sin(a) * R);
    mat3 t = k == 0.0 ? tilt(1.25, 0.35) : (k == 1.0 ? tilt(-1.05, -0.7) : tilt(0.35, 1.2));
    v = uRot * (t * p) * uScale;
    v.xy += uOffset;
    float head = fract((uTime * 0.16 * sign(speed) - a / 6.2831) * 2.0);
    glow = 0.1 + 1.25 * exp(-head * 7.0);
  } else {
    float m = clamp((uMix - aRand.x * 0.4) / 0.6, 0.0, 1.0);
    m = m * m * (3.0 - 2.0 * m);
    vec3 p = mix(aFrom, aTo, m);
    p += vec3(sin(ph * 3.0 + uTime * 0.7), cos(ph * 5.0 + uTime * 0.6), sin(ph * 7.0 - uTime * 0.5)) * sin(m * 3.14159) * uScatter;
    p += 0.01 * vec3(sin(uTime * 1.3 + ph * 4.0), cos(uTime * 1.1 + ph * 3.0), sin(uTime * 0.9 + ph * 5.0));
    if (kind > 0.5) {
      v = p + vec3(sin(uTime * 0.05 + ph) * 0.25, cos(uTime * 0.04 + ph * 2.0) * 0.18, 0.0);
    } else {
      v = uRot * p * uScale;
      v.xy += uOffset;
    }
  }
  float dust = kind > 0.5 && kind < 1.5 ? 1.0 : 0.0;
  // Split mode: left of the object's centre line is the red team, right is the blue team, and the
  // dots along the line itself flicker like a front line.
  float sx = (v.x - uOffset.x) / max(uScale, 0.05);
  vSide = smoothstep(-0.035, 0.035, sx);
  float seam = uSeam * (1.0 - dust) * exp(-sx * sx / 0.0025) * (0.55 + 0.45 * sin(uTime * 9.0 + ph * 23.0));
  float w = 4.0 - v.z;
  vec2 ndc = vec2(v.x * uFocal / uAspect, v.y * uFocal) / w;
  vec2 d = ndc - uMouse;
  d.x *= uAspect;
  float dist = length(d);
  float push = uMouseOn * (1.0 - dust) * 0.11 * exp(-dist * dist / 0.022);
  ndc += (d / max(dist, 0.0001)) * push * vec2(1.0 / uAspect, 1.0);
  gl_Position = vec4(ndc, 0.0, 1.0);
  float depth = clamp((5.2 - w) / 2.4, 0.0, 1.0);
  // A large object spreads the same dots over more screen, so its dots grow and brighten a little.
  float big = sqrt(clamp(uScale / 0.7, 1.0, 2.2));
  gl_PointSize = big * uPx * aRand.y * (2.6 + 4.0 * depth) * (1.0 - dust * 0.35) * (kind > 1.5 ? 0.6 + 0.5 * glow : 1.0);
  vAlpha = big * (0.75 + 1.35 * depth) * (0.75 + 0.25 * sin(uTime * 2.0 + ph * 9.0)) * (1.0 - dust * 0.55) * glow + push * 5.0 + seam * 1.6;
  vTone = kind > 1.5 ? 0.05 + 0.9 * step(0.6, aRand.z) : aRand.z;
}`

const FRAG = `
precision mediump float;
uniform vec3 uColA, uColB, uColC, uColD;
uniform float uOpacity;
varying float vAlpha;
varying float vTone;
varying float vSide;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  if (r > 1.0) discard;
  // A bright centre with a soft halo, so dense parts of a shape glow.
  float core = exp(-r * r * 9.0) + 0.35 * exp(-r * r * 2.5) * (1.0 - r);
  vec3 col = vTone > 0.84 ? mix(uColB, uColD, vSide) : mix(uColA, uColC, vSide);
  col = mix(col, vec3(1.0), (vTone < 0.1 ? 0.75 : 0.0) + exp(-r * r * 14.0) * 0.45);
  float a = clamp(core * vAlpha * uOpacity, 0.0, 1.0);
  gl_FragColor = vec4(col * a, a);
}`

const TONES = {
  defend: { a: [0.2, 0.78, 1], b: [0.78, 0.93, 1] },
  attack: { a: [1, 0.26, 0.36], b: [1, 0.74, 0.78] },
}
/** Colours for the left and right halves of the object: 'split' is red team on the left, blue team on the right. */
const halves = (tone) => (tone === 'split' ? [TONES.attack, TONES.defend] : [TONES[tone] ?? TONES.defend, TONES[tone] ?? TONES.defend])
const MORPH = 1.9
const FOV = (34 * Math.PI) / 180
const FOCAL = 1 / Math.tan(FOV / 2)

function compile(gl, type, src) {
  const s = gl.createShader(type)
  gl.shaderSource(s, src)
  gl.compileShader(s)
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader')
  return s
}

export function DotField() {
  const ref = useRef(null)

  useEffect(() => {
    const canvas = ref.current
    const gl = canvas?.getContext('webgl', { antialias: false, alpha: true, premultipliedAlpha: true, depth: false, powerPreference: 'high-performance' })
    if (!gl) return undefined

    let program
    try {
      program = gl.createProgram()
      gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERT))
      gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAG))
      gl.linkProgram(program)
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'link')
    } catch (err) {
      console.warn('Dot field disabled:', err.message)
      return undefined
    }
    gl.useProgram(program)

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)')
    const area = window.innerWidth * window.innerHeight
    const weak = (navigator.hardwareConcurrency ?? 8) <= 4 || navigator.connection?.saveData
    const N = Math.round(Math.min(30000, Math.max(16000, area / 32)) * (weak ? 0.6 : 1))
    const dustFrom = N - Math.round(N * DUST_SHARE)

    // Per-dot constants: morph delay, size, phase/tone, dust flag.
    const rand = new Float32Array(N * 4)
    for (let i = 0; i < N; i += 1) {
      rand[i * 4] = Math.random()
      rand[i * 4 + 1] = Math.random() < 0.03 ? 1.9 : 0.6 + Math.random() * 0.7
      rand[i * 4 + 2] = Math.random()
      // 0 = part of the shape, 1 = background dust, 2 = energy stream around the shape.
      rand[i * 4 + 3] = i >= dustFrom ? 1 : i % 6 === 2 ? 2 : 0
    }

    const cache = new Map()
    const shape = (name) => {
      if (!cache.has(name)) cache.set(name, buildShape(name, N))
      return cache.get(name)
    }
    // On arrival the dots fly in from all around the screen and gather into the first object.
    const from = shape('cloud').slice()
    for (let i = 0; i < dustFrom; i += 1) {
      const a = Math.random() * Math.PI * 2
      const b = Math.acos(Math.random() * 2 - 1)
      const d = 3 + Math.random() * 3
      from[i * 3] = Math.sin(b) * Math.cos(a) * d
      from[i * 3 + 1] = Math.sin(b) * Math.sin(a) * d * 0.7
      from[i * 3 + 2] = Math.cos(b) * d * 0.4
    }
    const to = from.slice()

    const buffer = (data, name, size, usage) => {
      const b = gl.createBuffer()
      gl.bindBuffer(gl.ARRAY_BUFFER, b)
      gl.bufferData(gl.ARRAY_BUFFER, data, usage)
      const loc = gl.getAttribLocation(program, name)
      gl.enableVertexAttribArray(loc)
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0)
      return b
    }
    const fromBuf = buffer(from, 'aFrom', 3, gl.DYNAMIC_DRAW)
    const toBuf = buffer(to, 'aTo', 3, gl.DYNAMIC_DRAW)
    buffer(rand, 'aRand', 4, gl.STATIC_DRAW)

    const u = {}
    ;['uMix', 'uTime', 'uAspect', 'uScale', 'uPx', 'uScatter', 'uFocal', 'uMouseOn', 'uOffset', 'uMouse', 'uRot', 'uColA', 'uColB', 'uColC', 'uColD', 'uOpacity', 'uSeam'].forEach((n) => {
      u[n] = gl.getUniformLocation(program, n)
    })
    gl.uniform1f(u.uFocal, FOCAL)
    gl.uniform1f(u.uScatter, 0.32)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE)
    gl.clearColor(0, 0, 0, 0)

    // Live state, eased toward the target every frame.
    const target = { shape: null, x: 0.42, y: 0, scale: 1, opacity: 1, spin: 'sway', tone: 'defend', anchor: null }
    const cur = { x: 0.42, y: 0, scale: 0.6, opacity: 0, seam: 0, colA: [...TONES.defend.a], colB: [...TONES.defend.b], colC: [...TONES.defend.a], colD: [...TONES.defend.b] }
    const mouse = { x: 0, y: 0, on: 0, sx: 0, sy: 0, son: 0 }
    let morphStart = -10
    let anchoredAt = -10
    let spinVel = 0
    let lastScroll = window.scrollY
    let yaw = 0
    let start = performance.now() / 1000
    let last = start
    let raf = 0
    let w = 1
    let h = 1
    let px = 1

    const mixAt = (now) => Math.min(1, (now - morphStart) / MORPH)

    const retarget = (name, now) => {
      if (name === target.shape) return
      // Freeze where every dot is right now and fly from there, so a morph can interrupt another.
      const m = mixAt(now)
      for (let i = 0; i < N; i += 1) {
        let k = Math.min(1, Math.max(0, (m - rand[i * 4] * 0.4) / 0.6))
        k = k * k * (3 - 2 * k)
        for (let c = 0; c < 3; c += 1) from[i * 3 + c] += (to[i * 3 + c] - from[i * 3 + c]) * k
      }
      to.set(shape(name))
      gl.bindBuffer(gl.ARRAY_BUFFER, fromBuf)
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, from)
      gl.bindBuffer(gl.ARRAY_BUFFER, toBuf)
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, to)
      target.shape = name
      morphStart = reduce.matches ? -10 : now
    }

    const resize = () => {
      px = Math.min(window.devicePixelRatio || 1, fine.matches ? 1.75 : 1.5)
      w = window.innerWidth
      h = window.innerHeight
      canvas.width = Math.round(w * px)
      canvas.height = Math.round(h * px)
      gl.viewport(0, 0, canvas.width, canvas.height)
    }

    const draw = (now, dt) => {
      const still = reduce.matches
      const aspect = w / h
      const narrow = w < 900
      let tx = narrow ? 0 : target.x
      let ty = narrow ? target.y * 0.5 + 0.18 : target.y
      let ts = target.scale * (narrow ? Math.min(1, aspect * 1.25) : Math.min(1.12, Math.max(0.78, aspect * 0.62)))
      const anchor = target.anchor?.isConnected ? target.anchor : null
      if (anchor) {
        // Sit inside the stage element and move with it as the page scrolls.
        const r = anchor.getBoundingClientRect()
        tx = ((r.left + r.width / 2) / w) * 2 - 1
        ty = -(((r.top + r.height / 2) / h) * 2 - 1)
        ts = (0.74 * Math.min(r.height, r.width) * target.scale) / h / 0.79
      }
      // Fly slowly to a new place, then stick to a stage closely while it scrolls.
      const settled = anchor && now - anchoredAt > 1.1
      const k = still ? 1 : 1 - Math.exp(-dt * (settled ? 14 : 2.6))
      cur.x += (tx - cur.x) * k
      cur.y += (ty - cur.y) * k
      cur.scale += (ts - cur.scale) * k
      cur.opacity += (target.opacity - cur.opacity) * (still ? 1 : 1 - Math.exp(-dt * 1.8))
      const [left, right] = halves(target.tone)
      const kc = still ? 1 : 1 - Math.exp(-dt * 4)
      for (let c = 0; c < 3; c += 1) {
        cur.colA[c] += (left.a[c] - cur.colA[c]) * kc
        cur.colB[c] += (left.b[c] - cur.colB[c]) * kc
        cur.colC[c] += (right.a[c] - cur.colC[c]) * kc
        cur.colD[c] += (right.b[c] - cur.colD[c]) * kc
      }
      cur.seam += ((target.tone === 'split' ? 1 : 0) - cur.seam) * kc
      const km = 1 - Math.exp(-dt * 5)
      mouse.sx += (mouse.x - mouse.sx) * km
      mouse.sy += (mouse.y - mouse.sy) * km
      mouse.son += ((still ? 0 : mouse.on) - mouse.son) * km

      const t = still ? 0 : now - start
      // Scrolling gives the object a push; it slows down by itself.
      // Round objects spin with the scroll; flat ones (shield, lock, chip) only lean, never show their edge.
      spinVel *= Math.exp(-dt * 2.2)
      let lean = 0
      if (target.spin === 'full') yaw += dt * 0.24 + spinVel * dt
      else {
        lean = Math.max(-0.45, Math.min(0.45, spinVel * 0.3))
        const rest = Math.round(yaw / (Math.PI * 2)) * Math.PI * 2 + Math.sin(t * 0.35) * 0.42
        yaw += (rest - yaw) * (1 - Math.exp(-dt * 1.5))
      }
      const ry = yaw + lean + mouse.sx * 0.4
      const rx = -0.1 + Math.sin(t * 0.27) * 0.06 - mouse.sy * 0.22
      const cy = Math.cos(ry)
      const sy = Math.sin(ry)
      const cx = Math.cos(rx)
      const sx = Math.sin(rx)
      // Rx * Ry, column-major.
      gl.uniformMatrix3fv(u.uRot, false, [cy, sx * sy, -cx * sy, 0, cx, sx, sy, -sx * cy, cx * cy])

      gl.uniform2f(u.uOffset, (cur.x * 4 * aspect) / FOCAL, (cur.y * 4) / FOCAL)
      gl.uniform1f(u.uScale, cur.scale)
      // Without a stage, narrow screens put the object behind the text, so it stays quieter there.
      gl.uniform1f(u.uOpacity, cur.opacity * (narrow && !anchor ? 0.62 : 1))
      gl.uniform1f(u.uAspect, aspect)
      gl.uniform1f(u.uPx, px)
      gl.uniform1f(u.uTime, t)
      gl.uniform1f(u.uMix, mixAt(now))
      gl.uniform2f(u.uMouse, mouse.sx, mouse.sy)
      gl.uniform1f(u.uMouseOn, mouse.son)
      gl.uniform3fv(u.uColA, cur.colA)
      gl.uniform3fv(u.uColB, cur.colB)
      gl.uniform3fv(u.uColC, cur.colC)
      gl.uniform3fv(u.uColD, cur.colD)
      gl.uniform1f(u.uSeam, cur.seam)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.drawArrays(gl.POINTS, 0, N)
    }

    const frame = () => {
      const now = performance.now() / 1000
      const dt = Math.min(0.1, now - last)
      last = now
      draw(now, dt)
      raf = reduce.matches ? 0 : requestAnimationFrame(frame)
    }
    const wake = () => {
      if (raf || document.hidden) return
      last = performance.now() / 1000
      raf = requestAnimationFrame(frame)
    }

    let scene = null
    const toneOf = () => scene?.tone ?? (document.documentElement.dataset.side === 'attack' ? 'attack' : 'defend')
    // Offensive-security pages switch the whole interface to crimson; the dots follow.
    const sideWatch = new MutationObserver(() => {
      target.tone = toneOf()
      wake()
    })
    sideWatch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-side'] })

    const stopScene = onDotScene((s) => {
      scene = s
      if (s.anchor !== target.anchor) anchoredAt = performance.now() / 1000
      Object.assign(target, {
        anchor: s.anchor ?? null,
        x: s.x,
        y: s.y,
        scale: s.scale,
        opacity: s.opacity,
        spin: SPIN[s.shape] ?? 'sway',
        tone: toneOf(),
      })
      retarget(s.shape, performance.now() / 1000)
      wake()
    })

    const onMove = (e) => {
      if (e.pointerType !== 'mouse') return
      mouse.x = (e.clientX / w) * 2 - 1
      mouse.y = -((e.clientY / h) * 2 - 1)
      mouse.on = 1
    }
    const onScroll = () => {
      const y = window.scrollY
      if (!reduce.matches) spinVel = Math.max(-2.2, Math.min(2.2, spinVel + (y - lastScroll) * 0.003))
      lastScroll = y
      // Under reduced motion nothing animates, but the object still has to follow its stage.
      if (reduce.matches) wake()
    }
    const onLeave = () => {
      mouse.on = 0
    }
    const onVisible = () => {
      if (document.hidden) {
        cancelAnimationFrame(raf)
        raf = 0
      } else wake()
    }
    const onResize = () => {
      resize()
      wake()
    }
    const onLost = (e) => {
      e.preventDefault()
      cancelAnimationFrame(raf)
      raf = -1
    }

    resize()
    window.addEventListener('resize', onResize)
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('scroll', onScroll, { passive: true })
    document.documentElement.addEventListener('pointerleave', onLeave)
    document.addEventListener('visibilitychange', onVisible)
    canvas.addEventListener('webglcontextlost', onLost)
    reduce.addEventListener?.('change', wake)
    wake()

    return () => {
      stopScene()
      sideWatch.disconnect()
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('scroll', onScroll)
      document.documentElement.removeEventListener('pointerleave', onLeave)
      document.removeEventListener('visibilitychange', onVisible)
      canvas.removeEventListener('webglcontextlost', onLost)
      reduce.removeEventListener?.('change', wake)
    }
  }, [])

  return <canvas ref={ref} className="dot-field" aria-hidden />
}
