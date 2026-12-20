import { useEffect, useRef, useState } from 'react'
import type { Mic } from '../audio/engine'
import { usePitch } from '../audio/usePitch'
import { playPop, playSequence, playSuccess, wait } from '../audio/synth'
import { speak, stopSpeaking } from '../audio/speech'
import { Bird, Bubble } from '../components/Bird'
import { MicGate } from '../components/MicGate'
import { PitchMeter, TOLERANCE_CENTS } from '../components/PitchMeter'
import { BigButton, Confetti, LevelPicker, ProgressDots, Screen, Stars, useSpeakOnce } from '../components/ui'
import { makeEchoTarget, roundStars } from '../music/exercises'
import { DEFAULT_RANGE } from '../music/notes'
import { markPracticed, recordAccuracy, saveLevel, useProgress } from '../progress/store'
import { pick, T } from '../texts'

export const ECHO_LEVELS = 4
const TARGETS_PER_ROUND = 5
const HOLD_SECONDS = 1 // in tune for one second = success
const DROP_GRACE = 0.25 // short wobbles out of tune are forgiven
const NOTE_TIMEOUT = 10
const TRIES_PER_TARGET = 2

type Phase = 'listen' | 'sing' | 'cheer' | 'almost' | 'result'

function Round({
  mic,
  level,
  onExit,
  onAgain,
  onNextLevel,
}: {
  mic: Mic
  level: number
  onExit: () => void
  onAgain: () => void
  onNextLevel: () => void
}) {
  const progress = useProgress()
  const range = progress.range ?? DEFAULT_RANGE
  const [index, setIndex] = useState(0) // which target in the round
  const [target, setTarget] = useState<number[]>(() => makeEchoTarget(range, level))
  const [noteIdx, setNoteIdx] = useState(0)
  const [phase, setPhaseState] = useState<Phase>('listen')
  const phaseRef = useRef<Phase>('listen')
  const setPhase = (p: Phase) => {
    phaseRef.current = p
    setPhaseState(p)
  }
  const [hold, setHold] = useState(0)
  const [message, setMessage] = useState('')
  const [summary, setSummary] = useState<{ stars: number; opened: boolean } | null>(null)
  const s = useRef({ hold: 0, drop: 0, time: 0, tries: 0, successes: 0, noteIdx: 0 })
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  const listen = async (notes: number[]) => {
    setPhase('listen')
    setHold(0)
    stopSpeaking()
    await wait(0.4)
    if (!alive.current) return
    await playSequence(notes)
    if (!alive.current) return
    s.current.hold = 0
    s.current.drop = 0
    s.current.time = 0
    s.current.noteIdx = 0
    setNoteIdx(0)
    setPhase('sing')
  }

  useEffect(() => {
    void listen(target)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target])

  const nextTarget = async (success: boolean) => {
    if (success) s.current.successes++
    s.current.tries = 0
    const next = index + 1
    if (next >= TARGETS_PER_ROUND) {
      const stars = roundStars(s.current.successes, TARGETS_PER_ROUND)
      const opened = saveLevel('echo', level, stars, ECHO_LEVELS)
      recordAccuracy('echo', (s.current.successes / TARGETS_PER_ROUND) * 100)
      markPracticed()
      setSummary({ stars, opened })
      setPhase('result')
      speak(T.common.starsEarned(stars))
      return
    }
    setIndex(next)
    setTarget(makeEchoTarget(range, level, target[target.length - 1]))
  }

  const frame = usePitch(mic, (f) => {
    if (phaseRef.current !== 'sing') return
    const st = s.current
    const goal = target[st.noteIdx]
    st.time += f.dt
    const inTune = f.midi !== null && Math.abs((f.midi - goal) * 100) <= TOLERANCE_CENTS
    if (inTune) {
      st.hold += f.dt
      st.drop = 0
    } else {
      st.drop += f.dt
      if (st.drop > DROP_GRACE) st.hold = 0
    }
    setHold(st.hold / HOLD_SECONDS)

    if (st.hold >= HOLD_SECONDS) {
      // This note is done.
      if (st.noteIdx + 1 < target.length) {
        st.noteIdx++
        st.hold = 0
        st.drop = 0
        st.time = 0
        setNoteIdx(st.noteIdx)
        playPop() // a tiny ding: one note of the sequence is done
        return
      }
      setPhase('cheer')
      const m = pick(T.echo.great)
      setMessage(m)
      playSuccess()
      setTimeout(() => alive.current && void nextTarget(true), 1300)
    } else if (st.time > NOTE_TIMEOUT) {
      st.tries++
      setPhase('almost')
      if (st.tries >= TRIES_PER_TARGET) {
        setMessage(T.echo.next)
        speak(T.echo.next)
        setTimeout(() => alive.current && void nextTarget(false), 1800)
      } else {
        setMessage(T.echo.almost)
        speak(T.echo.almost)
        setTimeout(() => alive.current && void listen(target), 1800)
      }
    }
  })

  if (phase === 'result' && summary) {
    return (
      <div className="center-col">
        <Confetti />
        <Bubble>{T.common.finished}</Bubble>
        <Bird mood="happy" size={130} />
        <Stars count={summary.stars} size={48} />
        <p>{T.common.starsEarned(summary.stars)}</p>
        {summary.opened && <p className="badge">{T.common.levelOpened}</p>}
        {level < ECHO_LEVELS && level < progress.echo.unlocked && (
          <BigButton color="green" onClick={onNextLevel}>
            {T.common.nextLevel}
          </BigButton>
        )}
        <BigButton color="pink" onClick={onAgain}>
          {T.common.again}
        </BigButton>
        <BigButton color="white" small onClick={onExit}>
          {T.common.back}
        </BigButton>
      </div>
    )
  }

  const goal = target[noteIdx]
  const off = frame.midi === null ? null : (frame.midi - goal) * 100
  const hint =
    phase === 'listen'
      ? T.echo.listen
      : phase === 'cheer' || phase === 'almost'
        ? message
        : frame.loud
          ? T.common.soft
          : off === null
            ? T.echo.yourTurn
            : Math.abs(off) <= TOLERANCE_CENTS
              ? T.echo.exact
              : off > 0
                ? T.echo.lower
                : T.echo.higher

  return (
    <div className="echo">
      {phase === 'cheer' && <Confetti />}
      <ProgressDots total={TARGETS_PER_ROUND} done={index} current={index} />
      <Bubble>{hint}</Bubble>
      {target.length > 1 && (
        <div className="seq">
          {target.map((_, i) => (
            <span key={i} className={`seq__note ${i < noteIdx || phase === 'cheer' ? 'seq__note--done' : ''} ${i === noteIdx && phase === 'sing' ? 'seq__note--now' : ''}`}>
              ♪
            </span>
          ))}
        </div>
      )}
      <div className="echo__stage">
        <PitchMeter target={goal} sung={phase === 'sing' ? frame.midi : null} hold={phase === 'cheer' ? 1 : hold} />
        <Bird mood={phase === 'listen' ? 'listen' : phase === 'cheer' ? 'happy' : phase === 'almost' ? 'think' : 'idle'} size={110} />
      </div>
      <BigButton color="white" small disabled={phase !== 'sing'} onClick={() => void listen(target)}>
        🔁 {T.echo.replay}
      </BigButton>
    </div>
  )
}

function Inner({ mic, onBack }: { mic: Mic; onBack: () => void }) {
  const progress = useProgress()
  const [level, setLevel] = useState<number | null>(null)
  const [roundKey, setRoundKey] = useState(0)
  useSpeakOnce(level === null ? T.echo.intro : null)

  if (level === null) {
    return (
      <div className="center-col">
        <Bubble>{T.echo.intro}</Bubble>
        <Bird mood="idle" size={110} />
        <p className="hint">{T.welcome.headphones}</p>
        <LevelPicker levels={ECHO_LEVELS} unlocked={progress.echo.unlocked} stars={progress.echo.stars} name={T.echo.levelName} onPick={setLevel} />
        <BigButton color="white" small onClick={onBack}>
          {T.common.home}
        </BigButton>
      </div>
    )
  }
  return (
    <Round
      key={`${level}-${roundKey}`}
      mic={mic}
      level={level}
      onExit={() => setLevel(null)}
      onAgain={() => setRoundKey((k) => k + 1)}
      onNextLevel={() => {
        setLevel(level + 1)
        setRoundKey((k) => k + 1)
      }}
    />
  )
}

export function Echo({ onBack }: { onBack: () => void }) {
  return (
    <Screen title={`${T.games.echo.emoji} ${T.games.echo.name}`} onBack={onBack} instructions={T.echo.intro}>
      <MicGate>{(mic) => <Inner mic={mic} onBack={onBack} />}</MicGate>
    </Screen>
  )
}
