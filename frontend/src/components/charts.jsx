import { motion } from 'framer-motion'
import { Table2 } from 'lucide-react'
import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, LabelList, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { EASE, cx } from './ui'

/**
 * Chart palette for the panel surface in both themes, checked for colour-vision deficiencies, contrast
 * and chroma. Red is left out on purpose: here it always means "attack" or "wrong".
 * Slots are assigned in this fixed order and follow the entity, never its rank.
 */
export const SERIES = ['#12a4d9', '#cf8124', '#9a7bf5', '#35b58c']
const SURFACE = 'var(--color-panel)'
const GRID = 'var(--color-line-soft)'
const AXIS = 'var(--color-faint)'
const TICK = { fill: AXIS, fontSize: 12 }

export function Legend({ items }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-mute">
      {items.map((it) => (
        <li key={it.label} className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm" style={{ background: it.color }} aria-hidden />
          {it.label}
        </li>
      ))}
    </ul>
  )
}

/** Card around a chart: title, optional legend, and a table view of the same data. */
export function ChartFrame({ title, subtitle, legend, table, children, className }) {
  const [showTable, setShowTable] = useState(false)
  return (
    <section className={cx('panel p-5', className)} aria-label={title}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-lg">{title}</h3>
          {subtitle && <p className="mt-0.5 text-sm text-mute">{subtitle}</p>}
        </div>
        {table && (
          <button onClick={() => setShowTable((s) => !s)} className="flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-sm text-mute hover:bg-raised hover:text-paper" aria-pressed={showTable}>
            <Table2 className="size-4" aria-hidden />{showTable ? 'Chart' : 'Table'}
          </button>
        )}
      </div>
      {legend && <div className="mt-3">{legend}</div>}
      <div className="mt-4">
        {showTable && table ? (
          <div className="max-h-72 overflow-auto">
            <table className="data-table w-full text-sm">
              <thead>
                <tr>{table.columns.map((c) => <th key={c} className="border-b border-line px-2 py-1.5 text-left font-medium text-mute">{c}</th>)}</tr>
              </thead>
              <tbody>
                {table.rows.map((r, i) => (
                  <tr key={i}>{r.map((v, j) => <td key={j} className="border-b border-line-soft px-2 py-1.5 tabular-nums">{v}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          children
        )}
      </div>
    </section>
  )
}

/** Tooltip in the app's text inks; the series colour only appears as a swatch beside the value. */
function ChartTooltip({ active, payload, label, labelFormatter, valueFormatter }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-xl border border-line bg-raised/95 px-3.5 py-2.5 text-sm shadow-xl shadow-black/40">
      <p className="mb-1 text-mute">{labelFormatter ? labelFormatter(label, payload) : label}</p>
      {payload.map((p) => (
        <p key={p.dataKey} className="flex items-center gap-2 text-paper">
          <span className="size-2.5 rounded-sm" style={{ background: p.color ?? p.fill }} aria-hidden />
          {p.name}: <span className="font-medium tabular-nums">{valueFormatter ? valueFormatter(p.value, p) : p.value}</span>
        </p>
      ))}
    </div>
  )
}

/** One or more lines over time, sharing one y-axis. */
export function TrendChart({ data, xKey, series, height = 220, yDomain, yTicks, reference, xFormatter, labelFormatter, valueFormatter }) {
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -18 }}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey={xKey} tick={TICK} tickLine={false} axisLine={{ stroke: 'var(--color-line)' }} tickFormatter={xFormatter} minTickGap={24} />
          <YAxis tick={TICK} tickLine={false} axisLine={false} domain={yDomain} ticks={yTicks} allowDecimals={false} />
          {reference && (
            <ReferenceLine y={reference.y} stroke={AXIS} strokeDasharray="4 4" label={{ value: reference.label, position: 'insideTopRight', fill: AXIS, fontSize: 12 }} />
          )}
          <Tooltip content={<ChartTooltip labelFormatter={labelFormatter} valueFormatter={valueFormatter} />} cursor={{ stroke: AXIS, strokeWidth: 1 }} />
          {series.map((s, i) => (
            <Line
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.label}
              stroke={s.color ?? SERIES[i]}
              strokeWidth={2}
              dot={s.dots ? { r: 4, strokeWidth: 2, stroke: SURFACE, fill: s.color ?? SERIES[i] } : false}
              activeDot={{ r: 5, strokeWidth: 2, stroke: SURFACE }}
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

/** Vertical bars grouped by category, one bar per series. */
export function GroupedBars({ data, xKey, series, height = 260, yDomain, yTicks, valueFormatter }) {
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 22, right: 8, bottom: 0, left: -18 }} barGap={2} barCategoryGap="28%">
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey={xKey} tick={TICK} tickLine={false} axisLine={{ stroke: 'var(--color-line)' }} />
          <YAxis tick={TICK} tickLine={false} axisLine={false} domain={yDomain} ticks={yTicks} tickFormatter={valueFormatter} width={56} />
          <Tooltip content={<ChartTooltip valueFormatter={valueFormatter} />} cursor={{ fill: 'rgba(112,191,255,0.07)' }} />
          {series.map((s, i) => (
            <Bar key={s.key} dataKey={s.key} name={s.label} fill={SERIES[i]} radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false}>
              <LabelList dataKey={s.key} position="top" fill="var(--color-paper)" fontSize={12} formatter={valueFormatter} />
            </Bar>
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

/** Horizontal bars as plain HTML: label, bar, direct value label. Good for ranked lists. */
export function BarList({ rows, max, format = (v) => v, color = SERIES[0], marker }) {
  const top = max ?? Math.max(1, ...rows.map((r) => r.value))
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.label} title={r.title}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate text-paper/90">{r.label}</span>
            <span className="shrink-0 tabular-nums text-mute">{r.note && <span className="mr-2">{r.note}</span>}{format(r.value)}</span>
          </div>
          <div className="relative mt-1.5 h-2 rounded-full bg-deep">
            <motion.div className="h-full rounded-full" initial={{ width: 0 }} animate={{ width: `${Math.max(2, (r.value / top) * 100)}%` }} transition={{ duration: 0.8, ease: EASE }} style={{ background: r.color ?? color }} />
            {marker != null && <span className="absolute -top-1 -bottom-1 w-px bg-mute" style={{ left: `${(marker / top) * 100}%` }} aria-hidden />}
          </div>
        </li>
      ))}
    </ul>
  )
}

/** Calendar strip of daily activity: one hue, more lessons = stronger fill. */
export function ActivityStrip({ days }) {
  const level = (n) => (n === 0 ? 0 : n === 1 ? 1 : n <= 3 ? 2 : 3)
  const fills = ['var(--color-deep)', 'color-mix(in oklab, var(--accent) 28%, var(--color-deep))', 'color-mix(in oklab, var(--accent) 58%, var(--color-deep))', 'var(--accent)']
  return (
    <div>
      <div className="grid grid-cols-[repeat(15,minmax(0,1fr))] gap-1.5 md:grid-cols-[repeat(30,minmax(0,1fr))]">
        {days.map((d) => {
          const label = `${new Date(d.date).toLocaleDateString('en', { month: 'short', day: 'numeric' })}: ${d.lessons} ${d.lessons === 1 ? 'lesson' : 'lessons'}`
          return <div key={d.date} title={label} aria-label={label} role="img" className="aspect-square rounded-[4px] ring-1 ring-line-soft" style={{ background: fills[level(d.lessons)] }} />
        })}
      </div>
      <div className="mt-3 flex items-center justify-end gap-1.5 text-xs text-mute">
        Less
        {fills.map((f, i) => <span key={i} className="size-3 rounded-[3px] ring-1 ring-line-soft" style={{ background: f }} aria-hidden />)}
        More
      </div>
    </div>
  )
}
