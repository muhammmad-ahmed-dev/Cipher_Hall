/*
 * The site's background is a film of still frames that the scroll plays. These helpers decide
 * which frame belongs to a page and a scroll position; components/FrameField.jsx draws it.
 * Positions are 0 to 1 through the whole film, so the wide and tall frame sets share them.
 */

export const FRAME_SETS = {
  wide: { dir: '/seq/d', count: 168 },
  tall: { dir: '/seq/m', count: 84 },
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

/** Loading order: the opening frame, then every 16th, 8th, 4th… so scrolling works long before all are in. */
export function loadOrder(count, first = 0) {
  const order = [first]
  const seen = new Set(order)
  for (let step = 16; step >= 1; step /= 2) {
    for (let i = 0; i < count; i += step) {
      if (!seen.has(i)) {
        seen.add(i)
        order.push(i)
      }
    }
  }
  return order
}
