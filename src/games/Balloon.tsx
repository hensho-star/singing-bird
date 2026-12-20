import { useRef, useState } from 'react'
import type { Mic } from '../audio/engine'
import { usePitch } from '../audio/usePitch'
import { stopSpeaking } from '../audio/speech'
import { playSuccess } from '../audio/synth'
import { Bird, Bubble } from '../components/Bird'
import { MicGate } from '../components/MicGate'
import { BigButton, Confetti, Screen, Stars, useSpeakOnce } from '../components/ui'
import { markPracticed, updateProgress, useProgress } from '../progress/store'
import { T } from '../texts'

type Phase = 'intro' | 'quiet' | 'ready' | 'blowing' | 'result'

const QUIET_SECONDS = 1.2
const GAP_SECONDS = 0.4 // a tiny pause does not end the "sss"
const FULL_SECONDS = 15
const MIN_THRESHOLD = 0.004

export function breathStars(seconds: number): number {
  return seconds >= 12 ? 3 : seconds >= 8 ? 2 : seconds >= 1.5 ? 1 : 0
}

const fmt = (s: number) => s.toFixed(1)

function BalloonPicture({ fill }: { fill: number }) {
  const scale = 0.35 + 0.65 * Math.min(1, fill)
  return (
    <svg viewBox="0 0 200 260" className="balloon" aria-hidden>
      <path d="M100 205 q-10 25 6 50" stroke="#868e96" strokeWidth="3" fill="none" />
      <g style={{ transform: `scale(${scale})`, transformOrigin: '100px 205px', transition: 'transform 120ms linear' }}>
        <ellipse cx="100" cy="110" rx="78" ry="92" fill="#ff6b9d" />
        <ellipse cx="72" cy="72" rx="16" ry="26" fill="#fff" opacity="0.45" transform="rotate(-20 72 72)" />
        <path d="M92 200 l8 10 l8 -10 z" fill="#e64980" />
      </g>
    </svg>
  )
}

function Inner({ mic }: { mic: Mic }) {
  const progress = useProgress()
  const [phase, setPhaseState] = useState<Phase>('intro')
  const phaseRef = useRef<Phase>('intro')
  const setPhase = (p: Phase) => {
    phaseRef.current = p
    setPhaseState(p)
  }
  const [seconds, setSeconds] = useState(0)
  const [result, setResult] = useState<{ seconds: number; stars: number; newBest: boolean } | null>(null)
  const t = useRef({ quiet: 0, noise: [] as number[], threshold: 0.006, held: 0, gap: 0 })

  const frame = usePitch(mic, (f) => {
    // "sss" is a high, hissy sound, so the high part of the sound is measured.
    const level = f.hiRms
    const s = t.current
    const phase = phaseRef.current
    if (phase === 'quiet') {
      s.quiet += f.dt
      s.noise.push(level)
      if (s.quiet >= QUIET_SECONDS) {
        const sorted = [...s.noise].sort((a, b) => a - b)
        const floor = sorted[Math.floor(sorted.length * 0.6)] ?? 0
        s.threshold = Math.min(0.03, Math.max(MIN_THRESHOLD, floor * 2.5))
        setPhase('ready')
      }
    } else if (phase === 'ready') {
      if (level > s.threshold) {
        s.held = 0
        s.gap = 0
        setPhase('blowing')
      }
    } else if (phase === 'blowing') {
      if (level > s.threshold) {
        s.held += s.gap + f.dt
        s.gap = 0
      } else {
        s.gap += f.dt
        if (s.gap > GAP_SECONDS) finish(s.held)
      }
      setSeconds(s.held)
    }
  })

  const finish = (held: number) => {
    const stars = breathStars(held)
    const newBest = held > progress.balloon.best && held >= 1.5
    setResult({ seconds: held, stars, newBest })
    if (stars > 0) {
      playSuccess()
      markPracticed()
      updateProgress((p) => ({
        ...p,
        balloon: { best: Math.max(p.balloon.best, held), stars: Math.max(p.balloon.stars, stars) },
      }))
    }
    setPhase('result')
  }

  const begin = () => {
    stopSpeaking()
    t.current = { quiet: 0, noise: [], threshold: MIN_THRESHOLD, held: 0, gap: 0 }
    setSeconds(0)
    setResult(null)
    setPhase('quiet')
  }

  useSpeakOnce(phase === 'intro' ? T.balloon.intro : phase === 'result' && result ? message(result) : null)

  function message(r: { seconds: number; stars: number; newBest: boolean }) {
    if (r.stars === 0) return T.echo.almost
    return `${T.balloon.result(fmt(r.seconds))} ${r.newBest ? T.balloon.newBest : ''}`
  }

  if (phase === 'result' && result) {
    return (
      <div className="center-col">
        {result.stars > 0 && <Confetti />}
        <Bubble>{message(result)}</Bubble>
        <Bird mood={result.stars > 0 ? 'happy' : 'idle'} size={120} />
        <Stars count={result.stars} size={44} />
        <p className="big-number">{fmt(result.seconds)}″</p>
        <p className="hint">{T.balloon.best(fmt(Math.max(progress.balloon.best, result.seconds)))}</p>
        <BigButton color="pink" onClick={begin}>
          {T.common.again} 🎈
        </BigButton>
      </div>
    )
  }

  const bubble =
    phase === 'intro' ? T.balloon.intro : phase === 'quiet' ? T.balloon.quiet : phase === 'ready' ? T.balloon.ready : `${fmt(seconds)}″`
  return (
    <div className="center-col">
      <Bubble>{bubble}</Bubble>
      <div className="balloon-stage">
        <BalloonPicture fill={phase === 'blowing' ? seconds / FULL_SECONDS : 0} />
        <Bird mood={phase === 'blowing' ? 'sing' : phase === 'quiet' ? 'listen' : 'idle'} size={90} className="balloon-bird" />
      </div>
      {phase !== 'intro' && (
        <div className="level-bar" aria-hidden>
          <div className="level-bar__fill" style={{ width: `${Math.min(100, (frame.hiRms / (t.current.threshold * 3)) * 100)}%` }} />
        </div>
      )}
      {phase === 'intro' && (
        <>
          <p className="hint">{T.balloon.best(fmt(progress.balloon.best))}</p>
          <BigButton color="pink" onClick={begin}>
            {T.common.start}
          </BigButton>
        </>
      )}
    </div>
  )
}

export function Balloon({ onBack }: { onBack: () => void }) {
  return (
    <Screen title={`${T.games.balloon.emoji} ${T.games.balloon.name}`} onBack={onBack} instructions={T.balloon.intro}>
      <MicGate>{(mic) => <Inner mic={mic} />}</MicGate>
    </Screen>
  )
}
