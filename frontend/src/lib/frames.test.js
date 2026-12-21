import { describe, expect, it } from 'vitest'
import { FILM, PREVIEWS, around, bounce, bracket, filmFrame, positionOf, previewCell, segmentFrames } from './frames'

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

  it('blends across missing frames, but not with one from another scene', () => {
    const have = new Set([40, 41, 48])
    const has = (i) => have.has(i)
    expect(bracket(40.25, 10, has)).toEqual({ lo: 40, hi: 41, t: 0.25 })
    expect(bracket(40, 10, has)).toEqual({ lo: 40, hi: 40, t: 0 })
    expect(bracket(45, 10, has)).toEqual({ lo: 41, hi: 48, t: 4 / 7 })
    expect(bracket(55, 10, has)).toEqual({ lo: 48, hi: 48, t: 0 })
    expect(bracket(70, 10, has)).toBeNull()
  })

  it('maps positions onto the whole film without jumping back', () => {
    expect(filmFrame(0)).toBe(0)
    expect(filmFrame(1)).toBe(FILM.COUNT - 1)
    let last = -1
    for (let p = 0; p <= 1; p += 0.001) {
      expect(filmFrame(p)).toBeGreaterThan(last)
      last = filmFrame(p)
    }
  })

  it('cuts a downloaded file back into its frames', () => {
    const file = new Uint8Array(FILM.SEGMENT * 4 + 120)
    const sizes = new DataView(file.buffer)
    for (let i = 0; i < FILM.SEGMENT; i++) sizes.setUint32(i * 4, i, true)
    file[FILM.SEGMENT * 4 + 3] = 77 // the first byte of frame 3, after frames of 0, 1 and 2 bytes
    const frames = segmentFrames(file.buffer)
    expect(frames.map((f) => f.length)).toEqual(Array.from({ length: FILM.SEGMENT }, (_, i) => i))
    expect(frames[3][0]).toBe(77)
  })

  it('refuses a web page sent in place of a missing file', () => {
    expect(() => segmentFrames(new TextEncoder().encode('<!doctype html>'.repeat(40)).buffer)).toThrow('not a film segment')
    expect(() => segmentFrames(new ArrayBuffer(8))).toThrow('not a film segment')
  })
})
