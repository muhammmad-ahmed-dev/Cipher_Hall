/**
 * What the 3D dot field shows right now. Pages and landing sections call setDotScene; the one
 * <DotField> canvas listens and morphs to it. Kept outside React so scrolling never re-renders.
 *
 *   shape    one of the names in dotShapes.js
 *   x, y     where the object's centre sits, from -1 (left/bottom) to 1 (right/top) of the screen
 *   scale    size of the object (1 = about 40% of the screen height)
 *   opacity  0 to 1; pages with a lot of text keep the field quiet
 *   anchor   optional element: the object sits inside it and scrolls with it (x/y/scale are then ignored,
 *            except scale, which multiplies the fitted size)
 *   tone     'defend' (cyan) or 'attack' (crimson); defaults to the side of the page
 */
export const DEFAULT_SCENE = { shape: 'shield', x: 0.42, y: 0, scale: 1, opacity: 1, anchor: null, tone: undefined }

let scene = DEFAULT_SCENE
const listeners = new Set()

export function setDotScene(next) {
  const merged = { ...DEFAULT_SCENE, ...next }
  if (Object.keys(merged).every((k) => merged[k] === scene[k])) return
  scene = merged
  listeners.forEach((fn) => fn(scene))
}

export function onDotScene(fn) {
  listeners.add(fn)
  fn(scene)
  return () => listeners.delete(fn)
}
