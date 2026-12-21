import { useMemo, useRef, useState } from 'react'
import type { Mic } from '../audio/engine'
import { usePitch } from '../audio/usePitch'
import { playNote, playSuccess } from '../audio/synth'
import { Bird, Bubble } from '../components/Bird'
import { Lane, type TrailPoint } from '../components/Lane'
import { MicGate } from '../components/MicGate'
import { BigButton, Confetti, LevelPicker, Screen, Stars, useSpeakOnce } from '../components/ui'
import type { Range } from '../music/exercises'
import { DEFAULT_RANGE } from '../music/notes'
import { gameDone, recordAccuracy, saveLevel, useProgress } from '../progress/store'
import { T } from '../texts'

export const SIREN_LEVELS = 3
const LEAD_IN = 2.5
const TOLERANCE = 1 // semitone: glides are hard

export function sirenStars(percent: number): number {
  return percent >= 65 ? 3 : percent >= 40 ? 2 : 1
}

/** The wavy line: starts low, rises, comes back down. */
export function sirenCurve(range: Range, level: number): { curve: (t: number) => number | null; end: number } {
  const big = level >= 2
  const low = big ? range.low + 1 : (range.low + range.high) / 2 - (range.high - range.low) * 0.25
  const high = big ? range.high - 1 : (range.low + range.high) / 2 + (range.high - range.low) * 0.25
  const period = level === 3 ? 5 : 8
  const waves = level === 3 ? 3 : 2
  const end = LEAD_IN + period * waves
  return {
    end,
    curve: (t) => {
      if (t < 0 || t > end) return null
      if (t < LEAD_IN) return low
      const phase = ((t - LEAD_IN) / period) * 2 * Math.PI
      return low + (high - low) * (0.5 - 0.5 * Math.cos(phase))
    },
  }
}

function Round({ mic, level, onFinish }: { mic: Mic; level: number; onFinish: (percent: number) => void }) {
  const progress = useProgress()
  const range = progress.range ?? DEFAULT_RANGE
  const { curve, end } = useMemo(() => sirenCurve(range, level), [range, level])
  const [now, setNow] = useState(-0.5)
  const s = useRef({ startedAt: performance.now() + 500, on: 0, total: 0, cued: false, done: false })
  const trail = useRef<TrailPoint[]>([])

  const frame = usePitch(mic, (f) => {
    const st = s.current
    if (st.done) return
    const t = (performance.now() - st.startedAt) / 1000
    if (!st.cued && t >= 0) {
      st.cued = true
      playNote(Math.round(curve(0)!), 1.2) // the starting note
    }
    const target = curve(t)
    if (t >= LEAD_IN && target !== null) {
      st.total += f.dt
      if (f.midi !== null && Math.abs(f.midi - target) <= TOLERANCE) st.on += f.dt
    }
    trail.current.push({ t, midi: f.midi })
    if (trail.current.length > 200) trail.current.shift()
    setNow(t)
    if (t > end + 0.5) {
      st.done = true
      onFinish(st.total ? Math.round((st.on / st.total) * 100) : 0)
    }
  })

  return (
    <div className="karaoke">
      <Bubble>{frame.loud ? T.common.soft : T.siren.follow}</Bubble>
      <Lane now={now} low={range.low - 1} high={range.high + 1} curve={curve} trail={trail.current} sung={frame.midi} />
      <div className="level-bar" style={{ alignSelf: 'center' }}>
        <div className="level-bar__fill" style={{ width: `${Math.min(100, Math.max(0, (now / end) * 100))}%` }} />
      </div>
    </div>
  )
}

function Inner({ mic }: { mic: Mic }) {
  const progress = useProgress()
  const [level, setLevel] = useState<number | null>(null)
  const [key, setKey] = useState(0)
  const [result, setResult] = useState<{ percent: number; stars: number; opened: boolean } | null>(null)
  useSpeakOnce(level === null ? T.siren.intro : null)

  if (level === null) {
    return (
      <div className="center-col">
        <Bubble>{T.siren.intro}</Bubble>
        <Bird mood="idle" size={110} />
        <LevelPicker levels={SIREN_LEVELS} unlocked={progress.siren.unlocked} stars={progress.siren.stars} name={T.siren.levelName} onPick={setLevel} />
      </div>
    )
  }
  if (result) {
    return (
      <div className="center-col">
        <Confetti />
        <Bubble>{T.siren.result(result.percent)}</Bubble>
        <Bird mood="happy" size={120} />
        <Stars count={result.stars} size={48} />
        {result.opened && <p className="badge">{T.common.levelOpened}</p>}
        {level < SIREN_LEVELS && level < progress.siren.unlocked && (
          <BigButton
            color="green"
            onClick={() => {
              setResult(null)
              setLevel(level + 1)
              setKey((k) => k + 1)
            }}
          >
            {T.common.nextLevel}
          </BigButton>
        )}
        <BigButton
          color="purple"
          onClick={() => {
            setResult(null)
            setKey((k) => k + 1)
          }}
        >
          {T.common.again}
        </BigButton>
        <BigButton color="white" small onClick={() => (setResult(null), setLevel(null))}>
          {T.common.back}
        </BigButton>
      </div>
    )
  }
  return (
    <Round
      key={`${level}-${key}`}
      mic={mic}
      level={level}
      onFinish={(percent) => {
        const stars = sirenStars(percent)
        const opened = saveLevel('siren', level, stars, SIREN_LEVELS)
        recordAccuracy('siren', percent)
        gameDone('siren')
        playSuccess()
        setResult({ percent, stars, opened })
      }}
    />
  )
}

export function Siren({ onBack }: { onBack: () => void }) {
  return (
    <Screen title={`${T.games.siren.emoji} ${T.games.siren.name}`} onBack={onBack} instructions={T.siren.intro}>
      <MicGate>{(mic) => <Inner mic={mic} />}</MicGate>
    </Screen>
  )
}
