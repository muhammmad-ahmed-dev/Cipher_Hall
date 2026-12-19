import { motionValue } from 'framer-motion'
import { useLayoutEffect, useState } from 'react'

/*
 * Scroll progress for many elements from one listener. Positions are measured when the page
 * changes size and then remembered, so scrolling itself never asks the browser to lay out the
 * page. That is what keeps it smooth on slow computers and phones.
 */

/** Page position at which an edge of the element meets a line of the window, e.g. ['start', 0.62]. */
export function meetAt([edge, line], top, height, vh) {
  return top + (edge === 'end' ? height : 0) - line * vh
}

/** 0 before the first meeting point, 1 after the second. */
export function progressAt(y, from, to) {
  if (to <= from) return y >= to ? 1 : 0
  return Math.min(1, Math.max(0, (y - from) / (to - from)))
}

const tracked = new Set()
let y = 0
let watching = null

const update = (t) => t.value.set(progressAt(y, t.from, t.to))
const measure = () => {
  y = window.scrollY
  const vh = window.innerHeight
  for (const t of tracked) {
    const box = t.ref.current?.getBoundingClientRect()
    if (!box) continue
    t.from = meetAt(t.offset[0], box.top + y, box.height, vh)
    t.to = meetAt(t.offset[1], box.top + y, box.height, vh)
  }
  tracked.forEach(update)
}
const onScroll = () => {
  y = window.scrollY
  tracked.forEach(update)
}

function track(t) {
  tracked.add(t)
  if (!watching) {
    watching = new ResizeObserver(measure)
    watching.observe(document.body)
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', measure)
  }
  measure()
  return () => {
    tracked.delete(t)
    if (tracked.size) return
    watching.disconnect()
    watching = null
    window.removeEventListener('scroll', onScroll)
    window.removeEventListener('resize', measure)
  }
}

/**
 * A motion value from 0 to 1 while `ref` travels between two meeting points. Each point is
 * [edge of the element, line in the window], where line 0 is the top and 1 the bottom. The element
 * itself must not be moved by the animation; animate a child.
 */
export function useProgress(ref, offset) {
  const [value] = useState(() => motionValue(0))
  const key = JSON.stringify(offset)
  useLayoutEffect(() => track({ ref, value, offset: JSON.parse(key), from: 0, to: 1 }), [ref, value, key])
  return value
}
