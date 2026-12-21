import { todayKey, type Progress } from '../progress/store'
import { T } from '../texts'

/** Daily average accuracy (all games), as a small line chart. */
export function AccuracyChart({ p }: { p: Progress }) {
  const byDay = new Map<string, number[]>()
  for (const a of p.accuracy) byDay.set(a.date, [...(byDay.get(a.date) ?? []), a.value])
  const days = [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b)).slice(-14)
  if (days.length < 2) return <p className="small">{T.parents.noData}</p>

  const W = 320
  const H = 140
  const pad = 24
  const pts = days.map(([d, v], i) => ({
    d,
    avg: v.reduce((s, x) => s + x, 0) / v.length,
    x: pad + (i / (days.length - 1)) * (W - pad * 2),
  }))
  const y = (v: number) => H - pad - (v / 100) * (H - pad * 2)
  const path = pts.map((q, i) => `${i ? 'L' : 'M'}${q.x.toFixed(1)},${y(q.avg).toFixed(1)}`).join(' ')
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={T.parents.chart} style={{ direction: 'ltr' }}>
      {[0, 50, 100].map((v) => (
        <g key={v}>
          <line x1={pad} x2={W - pad} y1={y(v)} y2={y(v)} stroke="#e9ecef" />
          <text x={4} y={y(v) + 4} fontSize="10" fill="#868e96">
            {v}
          </text>
        </g>
      ))}
      <path d={path} stroke="#ff6b9d" strokeWidth="3" fill="none" strokeLinejoin="round" />
      {pts.map((q) => (
        <g key={q.d}>
          <circle cx={q.x} cy={y(q.avg)} r="4" fill="#ff6b9d" />
          <text x={q.x} y={H - 6} fontSize="9" textAnchor="middle" fill="#868e96">
            {q.d.slice(8)}/{Number(q.d.slice(5, 7))}
          </text>
        </g>
      ))}
    </svg>
  )
}

/** The last 4 weeks; green = she practised. */
export function PracticeCalendar({ p }: { p: Progress }) {
  const set = new Set(p.days)
  const today = new Date()
  const cells = Array.from({ length: 28 }, (_, i) => {
    const d = new Date(today)
    d.setDate(d.getDate() - (27 - i))
    return todayKey(d)
  })
  return (
    <div className="calendar">
      {cells.map((k) => (
        <span key={k} title={k} className={`${set.has(k) ? 'cal--on' : ''} ${k === todayKey() ? 'cal--today' : ''}`} />
      ))}
    </div>
  )
}
