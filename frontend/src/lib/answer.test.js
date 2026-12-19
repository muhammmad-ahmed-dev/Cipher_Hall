import { describe, expect, it } from 'vitest'
import { parseAnswer } from './answer'

describe('tutor answers', () => {
  it('keeps nested and numbered lists in shape', () => {
    const [list] = parseAnswer('1. Types:\n   - Stored\n   - Reflected\n2. Impact')
    expect(list.items.map((i) => [i.mark, i.depth, i.text])).toEqual([['1.', 0, 'Types:'], ['▪', 1, 'Stored'], ['▪', 1, 'Reflected'], ['2.', 0, 'Impact']])
  })

  it('shows code exactly as written, even when the closing fence is missing', () => {
    expect(parseAnswer('Use:\n```js\n# not a heading\n  - x\n')).toEqual([{ type: 'p', text: 'Use:' }, { type: 'code', text: '# not a heading\n  - x\n' }])
  })
})
