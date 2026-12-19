import { describe, expect, it } from 'vitest'
import { PREVIEWS, around, bounce, nextWanted, positionOf, previewCell } from './frames'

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

  it('gives every small picture its own place on a sheet', () => {
    const cells = Array.from({ length: PREVIEWS }, (_, k) => previewCell(k))
    expect(new Set(cells.map((c) => `${c.sheet}/${c.col}/${c.row}`)).size).toBe(PREVIEWS)
    expect(Math.max(...cells.map((c) => c.row))).toBe(3)
  })

  it('blends between whatever has arrived', () => {
    const firstSheet = (k) => k % 3 === 0
    expect(around(4, 84, firstSheet)).toEqual({ lo: 3, hi: 6, t: 1 / 3 })
    expect(around(83, 84, firstSheet)).toEqual({ lo: 81, hi: 81, t: 0 })
    expect(around(10, 84, () => false)).toBeNull()
  })

  it('asks for the closest missing frame first and stays within reach', () => {
    const have = new Set([50, 51])
    expect(nextWanted(50, 168, 10, (i) => !have.has(i))).toBe(49)
    expect(nextWanted(0, 168, 10, (i) => i > 20)).toBe(-1)
  })
})
