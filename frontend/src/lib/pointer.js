/**
 * Cursor-responsive light and magnetic buttons, from one passive listener for the whole app.
 * It only writes CSS variables (--mx/--my on surfaces, --tx/--ty on magnetic controls), so no
 * component re-renders. Off for touch screens and for people who prefer reduced motion.
 */
export function startPointerEffects() {
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
  let magnet = null
  let event = null
  let frame = 0

  const release = () => {
    magnet?.style.removeProperty('--tx')
    magnet?.style.removeProperty('--ty')
    magnet = null
  }

  const apply = () => {
    frame = 0
    if (!(event.target instanceof Element)) return
    const surface = event.target.closest('.panel, .lit')
    if (surface) {
      const r = surface.getBoundingClientRect()
      surface.style.setProperty('--mx', `${event.clientX - r.left}px`)
      surface.style.setProperty('--my', `${event.clientY - r.top}px`)
    }
    const next = reduce.matches ? null : event.target.closest('[data-magnetic]')
    if (next !== magnet) release()
    if (next) {
      magnet = next
      const r = next.getBoundingClientRect()
      const pull = (d, size) => `${Math.max(-6, Math.min(6, (d / size) * 12)).toFixed(1)}px`
      next.style.setProperty('--tx', pull(event.clientX - r.left - r.width / 2, r.width))
      next.style.setProperty('--ty', pull(event.clientY - r.top - r.height / 2, r.height))
    }
  }

  document.addEventListener('pointermove', (e) => {
    event = e
    frame ||= requestAnimationFrame(apply)
  }, { passive: true })
  document.documentElement.addEventListener('pointerleave', release)
}
