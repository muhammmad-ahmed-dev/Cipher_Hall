/*
 * Draws the background film with WebGL. Decoded video frames go straight from the decoder into
 * textures on the graphics card, and blending, sharpening and dimming happen in a single pass.
 */

const VERTEX = `attribute vec2 corner; void main() { gl_Position = vec4(corner, 0.0, 1.0); }`

const FRAGMENT = `
precision highp float;
uniform vec2 canvas;      // canvas size
uniform vec4 box;         // where the film sits: left, top, width, height
uniform sampler2D frameA, frameB, sheetA, sheetB;
uniform float blend, sharp, dim, detail, feather;
uniform vec2 texel;       // one film pixel
uniform vec2 cellA, cellB;
uniform float cellBlend;
const vec2 GRID = vec2(7.0, 4.0);

vec3 film(vec2 p) { return mix(texture2D(frameA, p).rgb, texture2D(frameB, p).rgb, blend); }
vec3 small(sampler2D sheet, vec2 cell, vec2 p) { return texture2D(sheet, (cell + clamp(p, 0.004, 0.996)) / GRID).rgb; }

void main() {
  vec2 p = (vec2(gl_FragCoord.x, canvas.y - gl_FragCoord.y) - box.xy) / box.zw;
  vec3 color = vec3(0.0);
  if (p.x >= 0.0 && p.x <= 1.0 && p.y >= 0.0 && p.y <= 1.0) {
    if (sharp < 1.0) color = mix(small(sheetA, cellA, p), small(sheetB, cellB, p), cellBlend);
    if (sharp > 0.0) {
      vec3 full = film(p);
      if (detail > 0.0) {
        vec3 around = film(p + vec2(texel.x, 0.0)) + film(p - vec2(texel.x, 0.0)) + film(p + vec2(0.0, texel.y)) + film(p - vec2(0.0, texel.y));
        full = clamp(full + (full - around * 0.25) * detail, 0.0, 1.0);
      }
      color = mix(color, full, sharp);
    }
    color *= 1.0 - feather * (1.0 - smoothstep(0.0, 0.14, p.x));
  }
  gl_FragColor = vec4(color * (1.0 - dim), 1.0);
}`

const UNIFORMS = ['canvas', 'box', 'frameA', 'frameB', 'sheetA', 'sheetB', 'blend', 'sharp', 'dim', 'detail', 'feather', 'texel', 'cellA', 'cellB', 'cellBlend']

/** Returns null when WebGL is not available. */
export function openScreen(canvas) {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' })
  if (!gl || gl.isContextLost()) return null
  const program = gl.createProgram()
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const corner = gl.getAttribLocation(program, 'corner')
  gl.enableVertexAttribArray(corner)
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0)
  const at = Object.fromEntries(UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)]))
  ;['frameA', 'frameB', 'sheetA', 'sheetB'].forEach((name, unit) => gl.uniform1i(at[name], unit))

  const makeTexture = () => {
    const texture = gl.createTexture()
    gl.activeTexture(gl.TEXTURE4)
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    return texture
  }
  const fill = (texture, picture) => {
    gl.activeTexture(gl.TEXTURE4)
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture)
  }
  const bind = (unit, texture) => {
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, texture)
  }
  const blank = makeTexture()
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]))

  const frames = new Map() // film frame → texture
  const spare = [] // textures to use again, which saves allocating them
  const sheets = []
  return {
    has: (i) => frames.has(i),
    hasSheet: (s) => Boolean(sheets[s]),
    /** Copies a decoded frame or picture to the graphics card. The caller may close it afterwards. */
    put(i, picture) {
      const texture = frames.get(i) ?? spare.pop() ?? makeTexture()
      fill(texture, picture)
      frames.set(i, texture)
    },
    putSheet(s, picture) {
      sheets[s] = makeTexture()
      fill(sheets[s], picture)
    },
    /** Frees every frame outside a range, except the ones on screen. */
    trim(from, to, keep) {
      for (const [i, texture] of frames) {
        if ((i < from || i > to) && !keep(i)) {
          frames.delete(i)
          spare.push(texture)
        }
      }
    },
    clear() {
      spare.push(...frames.values())
      frames.clear()
    },
    draw({ box, pair, near, sharp, dim, detail, feather, film }) {
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.uniform2f(at.canvas, canvas.width, canvas.height)
      gl.uniform4f(at.box, ...box)
      gl.uniform2f(at.texel, 1 / film[0], 1 / film[1])
      gl.uniform1f(at.sharp, pair ? sharp : 0)
      gl.uniform1f(at.dim, dim)
      gl.uniform1f(at.detail, detail)
      gl.uniform1f(at.feather, feather)
      gl.uniform1f(at.blend, pair?.t ?? 0)
      bind(0, frames.get(pair?.lo) ?? blank)
      bind(1, frames.get(pair?.hi) ?? blank)
      bind(2, sheets[near?.a.sheet] ?? blank)
      bind(3, sheets[near?.b.sheet] ?? blank)
      gl.uniform2f(at.cellA, near?.a.col ?? 0, near?.a.row ?? 0)
      gl.uniform2f(at.cellB, near?.b.col ?? 0, near?.b.row ?? 0)
      gl.uniform1f(at.cellBlend, near?.t ?? 0)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
    close() {
      for (const texture of [...frames.values(), ...spare, ...sheets.filter(Boolean), blank]) gl.deleteTexture(texture)
      gl.deleteProgram(program)
      frames.clear()
    },
  }
}
