import { describe, expect, it } from 'vitest'
import { meetAt, progressAt } from './scroll'

describe('scroll progress', () => {
  it('runs while an element crosses the window', () => {
    // 400px tall, 2000px down the page, in an 800px window.
    const from = meetAt(['start', 1], 2000, 400, 800)
    const to = meetAt(['end', 0], 2000, 400, 800)
    expect([from, to]).toEqual([1200, 2400])
    expect(progressAt(1800, from, to)).toBe(0.5)
    expect(progressAt(0, from, to)).toBe(0)
    expect(progressAt(9000, from, to)).toBe(1)
  })

  it('never divides by zero when both points coincide', () => {
    expect(progressAt(99, 100, 100)).toBe(0)
    expect(progressAt(100, 100, 100)).toBe(1)
  })
})
