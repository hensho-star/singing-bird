import { useRef, useState } from 'react'
import type { Mic } from '../audio/engine'
import { usePitch } from '../audio/usePitch'
import { Bird, Bubble } from '../components/Bird'
import { MicGate } from '../components/MicGate'
import { BigButton, Confetti, Screen, useSpeakOnce } from '../components/ui'
import { DEFAULT_RANGE, solfegeName } from '../music/notes'
import { rangeFromMeasurements } from '../music/exercises'
import { updateProgress } from '../progress/store'
import { T } from '../texts'
import { playSuccess } from '../audio/synth'

type Phase = 'low-intro' | 'low' | 'high-intro' | 'high' | 'done'

const NEEDED_SECONDS = 1.6
const TIMEOUT_SECONDS = 10

/** Sorted-list percentile, p between 0 and 1. */
function percentile(values: number[], p: number): number {
  const s = [...values].sort((a, b) => a - b)
  return s[Math.min(s.length - 1, Math.max(0, Math.round(p * (s.length - 1))))]
}

function Inner({ mic, onDone }: { mic: Mic; onDone: () => void }) {
  const [phase, setPhaseState] = useState<Phase>('low-intro')
  const phaseRef = useRef<Phase>('low-intro')
  const setPhase = (p: Phase) => {
    phaseRef.current = p
    setPhaseState(p)
  }
  const voicedTime = useRef(0)
  const [voiced, setVoiced] = useState(0)
  const [failed, setFailed] = useState(false)
  const samples = useRef<number[]>([])
  const elapsed = useRef(0)
  const lowValue = useRef(DEFAULT_RANGE.low)
  const [result, setResult] = useState<{ low: number; high: number } | null>(null)

  const listening = phase === 'low' || phase === 'high'

  const frame = usePitch(mic, (f) => {
    const phase = phaseRef.current
    if (phase !== 'low' && phase !== 'high') return
    elapsed.current += f.dt
    if (f.midi !== null) {
      samples.current.push(f.midi)
      voicedTime.current += f.dt
    }
    const secs = voicedTime.current
    setVoiced(secs)
    if (secs >= NEEDED_SECONDS) {
      if (phase === 'low') {
        lowValue.current = percentile(samples.current, 0.3)
        setPhase('high-intro')
      } else {
        const r = rangeFromMeasurements(lowValue.current, percentile(samples.current, 0.7))
        setResult(r)
        updateProgress((p) => ({ ...p, range: r }))
        playSuccess()
        setPhase('done')
      }
    } else if (elapsed.current > TIMEOUT_SECONDS) {
      setFailed(true)
      setPhase(phase === 'low' ? 'low-intro' : 'high-intro')
    }
  })

  const begin = (p: 'low' | 'high') => {
    samples.current = []
    voicedTime.current = 0
    elapsed.current = 0
    setVoiced(0)
    setFailed(false)
    setPhase(p)
  }

  const skip = () => {
    updateProgress((p) => ({ ...p, range: DEFAULT_RANGE }))
    onDone()
  }

  const say =
    phase === 'low-intro'
      ? T.calibrate.lowIntro
      : phase === 'high-intro'
        ? T.calibrate.highIntro
        : phase === 'done'
          ? T.calibrate.doneTitle
          : null
  useSpeakOnce(failed ? T.calibrate.noVoice : say)

  if (phase === 'done' && result) {
    return (
      <div className="center-col">
        <Confetti />
        <Bubble>{T.calibrate.doneTitle}</Bubble>
        <Bird mood="happy" />
        <div className="card">
          <p>{T.calibrate.doneBody}</p>
          <p className="range-line">
            🐻 מ־{solfegeName(result.low)} עד {solfegeName(result.high)} 🐭
          </p>
        </div>
        <BigButton color="green" onClick={onDone}>
          {T.calibrate.toGames}
        </BigButton>
        <BigButton color="white" small onClick={() => begin('low')}>
          {T.calibrate.retry}
        </BigButton>
      </div>
    )
  }

  const progress = Math.min(1, voiced / NEEDED_SECONDS)
  const intro = phase === 'low-intro' || phase === 'high-intro'
  const isLow = phase === 'low-intro' || phase === 'low'
  return (
    <div className="center-col">
      <Bubble>
        {intro
          ? failed
            ? T.calibrate.noVoice
            : isLow
              ? T.calibrate.lowIntro
              : T.calibrate.highIntro
          : progress > 0.2
            ? T.calibrate.keepGoing
            : T.calibrate.listening}
      </Bubble>
      <div className="ring" style={{ ['--p' as string]: progress }}>
        <Bird mood={listening ? (frame.midi !== null ? 'sing' : 'listen') : 'idle'} open={Math.min(1, frame.rms * 8)} size={150} />
      </div>
      {frame.loud && <p className="soft-warning">{T.common.soft}</p>}
      {intro && (
        <>
          <BigButton color={isLow ? 'blue' : 'pink'} onClick={() => begin(isLow ? 'low' : 'high')}>
            {T.calibrate.begin} 🎤
          </BigButton>
          <BigButton color="white" small onClick={skip}>
            {T.calibrate.skip}
          </BigButton>
        </>
      )}
      <p className="hint">{T.privacy.short}</p>
    </div>
  )
}

export function Calibration({ onDone, onBack }: { onDone: () => void; onBack?: () => void }) {
  return (
    <Screen title={T.calibrate.title} onBack={onBack} instructions={T.calibrate.lowIntro}>
      <MicGate>{(mic) => <Inner mic={mic} onDone={onDone} />}</MicGate>
    </Screen>
  )
}
