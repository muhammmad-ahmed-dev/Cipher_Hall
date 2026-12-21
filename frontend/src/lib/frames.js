/*
 * The site's background is a film of still frames that the scroll plays. These helpers decide
 * which frame belongs to a page and a scroll position; components/FrameField.jsx draws it.
 * Positions are 0 to 1 through the whole film, so the wide and tall frame sets share them.
 */

export const FRAME_SETS = {
  wide: { dir: '/seq/d', count: 168, preview: '/seq/p/d', step: 2, cell: [320, 180], segments: '/seq/film/d', codec: 'avc1.640028', film: [1920, 1080], size: [1280, 720] },
  tall: { dir: '/seq/m', count: 84, preview: '/seq/p/m', step: 1, cell: [192, 240], segments: '/seq/film/m', codec: 'avc1.64001f', film: [720, 900], size: [576, 720] },
}

/** The full film: every frame of both clips, in files of 16, with a self-contained frame every 8. */
export const FILM = { COUNT: 384, SEGMENT: 16, GOP: 8 }

/** Each file starts with the byte length of its frames, followed by the frames themselves. */
export function segmentFrames(buffer) {
  let offset = FILM.SEGMENT * 4
  const broken = () => new Error('This is not a film segment', { cause: 'content' })
  if (buffer.byteLength < offset) throw broken()
  const sizes = new DataView(buffer)
  const lengths = Array.from({ length: FILM.SEGMENT }, (_, i) => sizes.getUint32(i * 4, true))
  // A host may answer a missing file with the home page and status 200, so the sizes are checked.
  if (lengths.reduce((sum, n) => sum + n, offset) !== buffer.byteLength) throw broken()
  return lengths.map((length) => {
    offset += length
    return new Uint8Array(buffer, offset - length, length)
  })
}

/** Share of the film's positions that belong to the first clip. Both clips have 192 frames. */
const FIRST_CLIP = 96 / 168

/** The film frame, with a fraction, at a position from 0 to 1. */
export function filmFrame(pos) {
  const half = FILM.COUNT / 2
  return pos < FIRST_CLIP ? (pos / FIRST_CLIP) * half : Math.min(FILM.COUNT - 1, half + ((pos - FIRST_CLIP) / (1 - FIRST_CLIP)) * (half - 1))
}

/*
 * The whole film also exists as 84 small pictures on three sheets. Each sheet holds every third
 * picture, so the first one to arrive already covers the film from end to end.
 */
export const SHEETS = 3
const SHEET_COLS = 7
export const PREVIEWS = 84

/** Which sheet a small picture is on, and its column and row there. */
export function previewCell(k) {
  const c = Math.floor(k / SHEETS)
  return { sheet: k % SHEETS, col: c % SHEET_COLS, row: Math.floor(c / SHEET_COLS) }
}

/** The closest available pictures on either side of a position, and how far it is between them. */
export function around(at, count, has) {
  let lo = Math.min(count - 1, Math.floor(at))
  while (lo >= 0 && !has(lo)) lo--
  let hi = Math.max(0, Math.ceil(at))
  while (hi < count && !has(hi)) hi++
  if (lo < 0 && hi >= count) return null
  if (lo < 0) return { lo: hi, hi, t: 0 }
  if (hi >= count || hi === lo) return { lo, hi: lo, t: 0 }
  return { lo, hi, t: (at - lo) / (hi - lo) }
}

/**
 * The decoded frames on either side of a position, each at most `reach` away, and how far it is
 * between them. Blending across a gap keeps the film moving while the frames inside it are missing.
 */
export function bracket(at, reach, has) {
  let lo = Math.floor(at)
  while (lo >= at - reach && !has(lo)) lo--
  let hi = Math.ceil(at)
  while (hi <= at + reach && !has(hi)) hi++
  const below = lo >= at - reach
  const above = hi <= at + reach
  if (below && above) return { lo, hi, t: hi > lo ? (at - lo) / (hi - lo) : 0 }
  if (below) return { lo, hi: lo, t: 0 }
  return above ? { lo: hi, hi, t: 0 } : null
}

/** Where in the film each page opens. Moving between pages plays the film from one to the other. */
const SCENES = [
  ['/login', 0.36],
  ['/register', 0.36],
  ['/verify-email', 0.36],
  ['/forgot-password', 0.36],
  ['/courses', 0.74],
  ['/leaderboard', 0.9],
  ['/verify', 0.14],
  ['/certificates', 0.14],
  ['/dashboard', 0.46],
  ['/profile', 0.32],
  ['/studio', 0.82],
  ['/admin', 0.96],
  ['/learn', 0.52],
]
export const sceneOf = (path) => SCENES.find(([p]) => path === p || path.startsWith(`${p}/`))?.[1] ?? 0.2

/** Folds any number into 0 to 1, running back the way it came at either end. */
export const bounce = (t) => {
  const m = ((t % 2) + 2) % 2
  return m > 1 ? 2 - m : m
}

/**
 * Pixels of scrolling that play the whole film on pages other than the landing page. Close to the
 * landing page's own rate: any faster and quick scrolling asks for more frames than can be decoded.
 */
const FILM_PX = 9000

/** The landing page plays the film once from top to bottom; other pages play on from their own scene. */
export function positionOf(path, y, maxScroll) {
  if (path === '/') return maxScroll > 0 ? Math.min(1, Math.max(0, y / maxScroll)) : 0
  return bounce(sceneOf(path) + y / FILM_PX)
}
