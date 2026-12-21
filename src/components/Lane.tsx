// The singing "path": note bars slide across the screen and Tsipi flies at the
// height of her voice. In Hebrew we read right-to-left, so the music arrives
// from the left and moves to the right, past the "now" line.

import type { SongNote } from '../music/songs'
import { solfegeName } from '../music/notes'

const W = 400
const H = 280
const NOW_X = 290
const PX_PER_SEC = 95
const PAD = 26

export interface TrailPoint {
  t: number
  midi: number | null
}

interface Props {
  now: number
  low: number
  high: number
  notes?: SongNote[]
  /** Note indexes she already sang well. */
  hits?: Set<number>
  /** For the siren: a smooth target line instead of bars. */
  curve?: (t: number) => number | null
  trail: TrailPoint[]
  sung: number | null
  showNames?: boolean
}

export function Lane({ now, low, high, notes = [], hits, curve, trail, sung, showNames }: Props) {
  const span = Math.max(6, high - low + 2)
  const top = high + 1
  const y = (midi: number) => PAD + ((top - midi) / span) * (H - PAD * 2)
  const x = (t: number) => NOW_X - (t - now) * PX_PER_SEC
  const tMin = now - (W - NOW_X) / PX_PER_SEC
  const tMax = now + NOW_X / PX_PER_SEC

  const visible = notes
    .map((n, i) => ({ n, i }))
    .filter(({ n }) => n.t < tMax && n.t + n.d > tMin)

  let curvePath = ''
  if (curve) {
    for (let t = tMin; t <= tMax; t += 0.05) {
      const m = curve(t)
      if (m === null) continue
      curvePath += `${curvePath ? 'L' : 'M'}${x(t).toFixed(1)},${y(m).toFixed(1)} `
    }
  }

  let trailPath = ''
  let pen = false
  for (const p of trail) {
    if (p.t < tMin || p.midi === null) {
      pen = false
      continue
    }
    trailPath += `${pen ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p.midi).toFixed(1)} `
    pen = true
  }

  const birdY = sung === null ? H - 30 : Math.max(18, Math.min(H - 18, y(sung)))

  return (
    <svg className="lane" viewBox={`0 0 ${W} ${H}`} aria-hidden>
      {/* soft lines for each do-re-mi step */}
      {Array.from({ length: span }, (_, k) => top - k).map((m) => (
        <line key={m} x1="0" x2={W} y1={y(m)} y2={y(m)} stroke={m % 12 === 0 ? '#a5d8ff' : '#ffffff'} strokeWidth={m % 12 === 0 ? 2 : 1} />
      ))}
      <line x1={NOW_X} x2={NOW_X} y1="0" y2={H} stroke="#ff6b9d" strokeWidth="3" strokeDasharray="6 6" opacity="0.6" />

      {curvePath && <path d={curvePath} stroke="#b197fc" strokeWidth="14" fill="none" strokeLinecap="round" opacity="0.55" />}

      {visible.map(({ n, i }) => {
        const hit = hits?.has(i)
        const active = n.t <= now && now <= n.t + n.d
        const x1 = x(n.t + n.d)
        const w = Math.max(6, n.d * PX_PER_SEC - 4)
        return (
          <g key={i}>
            <rect
              x={x1}
              y={y(n.midi) - 9}
              width={w}
              height={18}
              rx={9}
              fill={hit ? '#ffd43b' : active ? '#ff8cc6' : '#ffffff'}
              stroke={hit ? '#f08c00' : '#ff6b9d'}
              strokeWidth="2"
            />
            {hit && (
              <text x={x1 + w / 2} y={y(n.midi) - 14} textAnchor="middle" fontSize="16">
                ⭐
              </text>
            )}
            {showNames && !hit && w > 26 && (
              <text x={x1 + w / 2} y={y(n.midi) + 5} textAnchor="middle" fontSize="11" fill="#c2255c">
                {solfegeName(n.midi)}
              </text>
            )}
          </g>
        )
      })}

      {trailPath && <path d={trailPath} stroke="#ff922b" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />}

      {/* Tsipi */}
      <g transform={`translate(${NOW_X - 22} ${birdY - 22})`} opacity={sung === null ? 0.5 : 1}>
        <circle cx="22" cy="22" r="18" fill="#ffd43b" />
        <ellipse cx="22" cy="28" rx="10" ry="8" fill="#fff3bf" />
        <circle cx="16" cy="18" r="4.5" fill="#fff" />
        <circle cx="28" cy="18" r="4.5" fill="#fff" />
        <circle cx="16.5" cy="19" r="2.4" fill="#3d2c1e" />
        <circle cx="27.5" cy="19" r="2.4" fill="#3d2c1e" />
        <path d="M17 24 l5 5 l5 -5 z" fill="#ff922b" />
        <ellipse cx="5" cy="24" rx="6" ry="9" fill="#ffb703" className={sung === null ? '' : 'lane-wing'} />
        <ellipse cx="39" cy="24" rx="6" ry="9" fill="#ffb703" className={sung === null ? '' : 'lane-wing'} />
      </g>
    </svg>
  )
}

/** Moves her pitch by whole octaves so it lands closest to the target (karaoke is octave-free). */
export function foldOctave(sung: number, target: number): number {
  let m = sung
  while (m - target > 6) m -= 12
  while (target - m > 6) m += 12
  return m
}
