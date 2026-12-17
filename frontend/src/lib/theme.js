import { useSyncExternalStore } from 'react'

/*
 * Light is the default theme; night mode is a choice kept in localStorage. The attribute on
 * <html> is set before the first paint by a small script in index.html, and kept here after.
 */
const KEY = 'cipherhall-theme'
const listeners = new Set()

const read = () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light')

function apply(theme) {
  const root = document.documentElement
  if (theme === 'dark') root.dataset.theme = 'dark'
  else delete root.dataset.theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0b0b0d' : '#f7f7f5')
  try {
    localStorage.setItem(KEY, theme)
  } catch {
    // Private windows may refuse storage; the theme still applies for this visit.
  }
  listeners.forEach((fn) => fn())
}

/** Switches theme, cross-fading the page where the browser supports view transitions. */
export function setTheme(theme) {
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (document.startViewTransition && !calm) document.startViewTransition(() => apply(theme))
  else apply(theme)
}

export function useTheme() {
  const theme = useSyncExternalStore(
    (fn) => {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    read,
    () => 'light',
  )
  return [theme, setTheme]
}
