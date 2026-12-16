import { useEffect } from 'react'

/** Which identity a course track wears: crimson for offensive security, blue for everything else. */
export const sideOf = (categorySlug) => (categorySlug === 'offensive-security' ? 'attack' : 'defend')

/** Puts the whole interface in one identity while a page is open. */
export function useSide(side) {
  useEffect(() => {
    if (side !== 'attack') return
    const root = document.documentElement
    root.dataset.side = 'attack'
    return () => {
      delete root.dataset.side
    }
  }, [side])
}
