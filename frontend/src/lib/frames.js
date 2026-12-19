/*
 * The site's background is a film of still frames that the scroll plays. These helpers decide
 * which frame belongs to a page and a scroll position; components/FrameField.jsx draws it.
 * Positions are 0 to 1 through the whole film, so the wide and tall frame sets share them.
 */

export const FRAME_SETS = {
  wide: { dir: '/seq/d', count: 168, preview: '/seq/p/d', step: 2, cell: [320, 180], size: [1280, 720] },
  tall: { dir: '/seq/m', count: 84, preview: '/seq/p/m', step: 1, cell: [192, 240], size: [576, 720] },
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

/** The closest frame to a position that is still needed, looking at most `reach` frames away. */
export function nextWanted(at, count, reach, wanted) {
  const mid = Math.round(at)
  for (let d = 0; d <= reach; d++) {
    if (mid + d < count && mid + d >= 0 && wanted(mid + d)) return mid + d
    if (d && mid - d >= 0 && mid - d < count && wanted(mid - d)) return mid - d
  }
  return -1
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

/** Pixels of scrolling that play the whole film on pages other than the landing page. */
const FILM_PX = 3600

/** The landing page plays the film once from top to bottom; other pages play on from their own scene. */
export function positionOf(path, y, maxScroll) {
  if (path === '/') return maxScroll > 0 ? Math.min(1, Math.max(0, y / maxScroll)) : 0
  return bounce(sceneOf(path) + y / FILM_PX)
}
