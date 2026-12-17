import { motion } from 'framer-motion'
import { Bot, Send, X } from 'lucide-react'
import { Fragment, useEffect, useRef, useState } from 'react'
import { api, errorMessage } from '../lib/api'
import { cx } from './ui'

/**
 * Renders the tutor's light markdown (**bold**, `code`, "- " lists, paragraphs) as React elements.
 * Never uses innerHTML, so model output cannot inject markup.
 */
function TutorText({ text }) {
  const inline = (line) =>
    line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, i) =>
      part.startsWith('**') && part.endsWith('**') ? (
        <strong key={i} className="font-semibold text-paper">{part.slice(2, -2)}</strong>
      ) : part.startsWith('`') && part.endsWith('`') ? (
        <code key={i} className="rounded bg-deep px-1 font-mono text-[0.9em] text-accent-hi">{part.slice(1, -1)}</code>
      ) : (
        <Fragment key={i}>{part}</Fragment>
      ),
    )
  const blocks = []
  for (const raw of text.split('\n')) {
    const line = raw.trimEnd()
    const item = line.match(/^\s*(?:[-*]|\d+\.)\s+(.*)/)
    if (item) {
      const last = blocks.at(-1)
      if (last?.type === 'list') last.items.push(item[1])
      else blocks.push({ type: 'list', items: [item[1]] })
    } else if (line.trim()) {
      blocks.push({ type: 'p', text: line.replace(/^#+\s*/, '') })
    }
  }
  return (
    <div className="space-y-2">
      {blocks.map((b, i) =>
        b.type === 'list' ? (
          <ul key={i} className="list-disc space-y-1 pl-5 marker:text-accent-hi">{b.items.map((it, j) => <li key={j}>{inline(it)}</li>)}</ul>
        ) : (
          <p key={i}>{inline(b.text)}</p>
        ),
      )}
    </div>
  )
}

export function TutorDrawer({ lesson, open, onClose }) {
  const [messages, setMessages] = useState(null)
  const [question, setQuestion] = useState('')
  const [asking, setAsking] = useState(false)
  const endRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => {
    setMessages(null)
  }, [lesson.id])

  useEffect(() => {
    if (!open || messages) return
    api.get(`/ai/tutor/${lesson.id}/history`).then((r) => setMessages(r.data)).catch(() => setMessages([]))
  }, [open, messages, lesson.id])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, asking])

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 50)
  }, [open])

  const ask = async (q) => {
    const text = q.trim()
    if (!text || asking) return
    setQuestion('')
    setMessages((m) => [...(m ?? []), { id: `local-${Date.now()}`, role: 'user', content: text }])
    setAsking(true)
    try {
      const { data } = await api.post(`/ai/tutor/${lesson.id}`, { question: text })
      setMessages((m) => [...m, { id: `local-a-${Date.now()}`, role: 'assistant', content: data.answer, source: data.source, sources: data.sources, latencyMs: data.latencyMs }])
    } catch (err) {
      setMessages((m) => [...m, { id: `local-e-${Date.now()}`, role: 'assistant', content: errorMessage(err, 'The tutor could not answer. Try again.'), error: true }])
    } finally {
      setAsking(false)
    }
  }

  const suggestions = [
    `Summarise "${lesson.title.replace(/^Lesson \d+:\s*/, '')}" in three points`,
    ...(lesson.sections.slice(0, 2).map((s) => `Explain "${s.title}" with an example`)),
  ]

  return (
    <aside
      aria-label="AI tutor"
      aria-hidden={!open}
      inert={!open}
      className={cx(
        'fixed top-16 right-0 bottom-0 z-30 flex w-full max-w-md flex-col border-l border-line bg-ink/95 shadow-2xl shadow-black/50 backdrop-blur-xl transition-transform duration-500 ease-[var(--ease-out-quint)]',
        open ? 'translate-x-0' : 'translate-x-full',
      )}
    >
      <div className="flex items-center justify-between border-b border-line-soft px-5 py-4">
        <div>
          <h2 className="flex items-center gap-2.5 text-lg"><span className="icon-disc size-8"><Bot className="size-4" aria-hidden /></span>Lesson tutor</h2>
          <p className="text-sm text-mute">Answers come from this lesson&rsquo;s content.</p>
        </div>
        <button onClick={onClose} className="rounded-md p-1.5 text-mute hover:bg-raised hover:text-paper" aria-label="Close the tutor">
          <X className="size-5" />
        </button>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5" aria-live="polite">
        {messages === null && <p className="text-sm text-mute">Loading your conversation…</p>}
        {messages?.length === 0 && (
          <div>
            <p className="text-[15px] text-mute">Ask anything about this lesson. For example:</p>
            <div className="mt-3 flex flex-col items-start gap-2">
              {suggestions.map((s) => (
                <button key={s} onClick={() => ask(s)} className="rounded-[var(--radius-control)] border border-line px-3 py-2 text-left text-sm text-paper/90 hover:border-accent hover:text-accent-hi">
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        {messages?.map((m) =>
          m.role === 'user' ? (
            <motion.div key={m.id} initial={{ opacity: 0, y: 8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.25 }} className="ml-10 rounded-[var(--radius-panel)] rounded-br-sm border border-accent/25 bg-accent/12 px-4 py-2.5 text-[15px]">{m.content}</motion.div>
          ) : (
            <motion.div key={m.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className={cx('mr-4 text-[15px] leading-relaxed', m.error ? 'text-fail' : 'text-paper/90')}>
              <TutorText text={m.content} />
              {!m.error && (m.source || m.sources?.length > 0) && (
                <p className="mt-2 text-xs text-faint">
                  {m.source === 'llm' ? 'Answered by Claude' : 'Answered from the lesson text (offline mode)'}
                  {m.sources?.length > 0 && `, using: ${m.sources.join(', ')}`}
                  {m.latencyMs != null && `, ${(m.latencyMs / 1000).toFixed(1)} s`}
                </p>
              )}
            </motion.div>
          ),
        )}
        {asking && (
          <p className="flex items-center gap-2.5 text-sm text-mute">
            <span className="flex gap-1" aria-hidden>
              {[0, 1, 2].map((i) => (
                <motion.span key={i} className="size-1.5 rounded-full bg-accent-hi" animate={{ opacity: [0.25, 1, 0.25] }} transition={{ duration: 1, repeat: Infinity, delay: i * 0.18 }} />
              ))}
            </span>
            Reading the lesson
          </p>
        )}
        <div ref={endRef} />
      </div>

      <form
        className="flex gap-2 border-t border-line-soft p-4"
        onSubmit={(e) => {
          e.preventDefault()
          ask(question)
        }}
      >
        <label htmlFor="tutor-q" className="sr-only">Your question</label>
        <textarea
          id="tutor-q"
          ref={inputRef}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              ask(question)
            }
          }}
          rows={2}
          maxLength={1000}
          placeholder="Ask about this lesson"
          className="field resize-none"
        />
        <button type="submit" disabled={!question.trim() || asking} className="flex size-11 shrink-0 items-center justify-center self-end rounded-full bg-accent text-on-accent transition-[background-color,box-shadow] hover:bg-accent-hi hover:shadow-[0_0_24px_-4px_var(--accent)] disabled:opacity-40" aria-label="Send question">
          <Send className="size-4" />
        </button>
      </form>
    </aside>
  )
}
