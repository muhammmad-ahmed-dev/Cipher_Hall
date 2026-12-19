/** Splits the tutor's light markdown into blocks: paragraphs, headings, nested lists and code. */
export function parseAnswer(text) {
  const blocks = []
  let code = null
  for (const raw of text.split('\n')) {
    if (/^\s*```/.test(raw)) {
      if (code) code = null
      else blocks.push((code = { type: 'code', text: '' }))
      continue
    }
    if (code) {
      code.text += (code.text ? '\n' : '') + raw
      continue
    }
    const line = raw.trimEnd()
    const item = line.match(/^(\s*)([-*•]|\d+[.)])\s+(.*)/)
    const heading = line.match(/^#+\s+(.*)/)
    if (item) {
      const entry = { depth: Math.min(2, Math.ceil(item[1].replace(/\t/g, '    ').length / 4)), mark: /\d/.test(item[2]) ? item[2] : '▪', text: item[3] }
      const last = blocks.at(-1)
      if (last?.type === 'list') last.items.push(entry)
      else blocks.push({ type: 'list', items: [entry] })
    } else if (heading) blocks.push({ type: 'heading', text: heading[1] })
    else if (line.trim()) blocks.push({ type: 'p', text: line.trim() })
  }
  return blocks
}
