import { describe, expect, it } from 'vitest'
import { bounce, loadOrder, positionOf } from './frames'

describe('scroll film', () => {
  it('plays once over the landing page, starting on the first frame', () => {
    expect(positionOf('/', 0, 5000)).toBe(0)
    expect(positionOf('/', 2500, 5000)).toBe(0.5)
    expect(positionOf('/', 9000, 5000)).toBe(1)
    expect(positionOf('/', 0, 0)).toBe(0)
  })

  it('stays inside the film on very long pages', () => {
    for (let y = 0; y < 40000; y += 777) {
      const p = positionOf('/courses/some-course', y, 40000)
      expect(p).toBeGreaterThanOrEqual(0)
      expect(p).toBeLessThanOrEqual(1)
    }
    expect(bounce(1.25)).toBe(0.75)
  })

  it('loads every frame exactly once, opening frame first', () => {
    const order = loadOrder(168, 37)
    expect(order[0]).toBe(37)
    expect([...order].sort((a, b) => a - b)).toEqual(Array.from({ length: 168 }, (_, i) => i))
  })
})
