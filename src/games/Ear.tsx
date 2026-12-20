import { useEffect, useRef, useState } from 'react'
import { unlockAudio } from '../audio/engine'
import { playNote, playSuccess, wait } from '../audio/synth'
import { speak, stopSpeaking } from '../audio/speech'
import { Bird, Bubble } from '../components/Bird'
import { BigButton, Confetti, LevelPicker, ProgressDots, Screen, Stars, useSpeakOnce } from '../components/ui'
import { EAR_INTERVALS, makeEarPair } from '../music/exercises'
import { DEFAULT_RANGE } from '../music/notes'
import { markPracticed, recordAccuracy, saveLevel, useProgress } from '../progress/store'
import { pick, T } from '../texts'

export const EAR_LEVELS = EAR_INTERVALS.length
const QUESTIONS = 8

export function earStars(correct: number): number {
  return correct >= 7 ? 3 : correct >= 5 ? 2 : 1
}

type Phase = 'playing' | 'choose' | 'right' | 'wrong' | 'result'

function Round({ level, onExit, onAgain, onNextLevel }: { level: number; onExit: () => void; onAgain: () => void; onNextLevel: () => void }) {
  const progress = useProgress()
  const range = progress.range ?? DEFAULT_RANGE
  const [q, setQ] = useState(0)
  const [pair, setPair] = useState(() => makeEarPair(range, level))
  const [phase, setPhase] = useState<Phase>('playing')
  const [lit, setLit] = useState<0 | 1 | 2>(0)
  const [message, setMessage] = useState('')
  const [summary, setSummary] = useState<{ stars: number; opened: boolean } | null>(null)
  const correct = useRef(0)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  const play = async (p = pair) => {
    stopSpeaking()
    setPhase((ph) => (ph === 'wrong' ? 'wrong' : 'playing'))
    await wait(0.3)
    if (!alive.current) return
    setLit(1)
    playNote(p.first, 0.9)
    await wait(1.1)
    if (!alive.current) return
    setLit(2)
    playNote(p.second, 0.9)
    await wait(1.1)
    if (!alive.current) return
    setLit(0)
    setPhase((ph) => (ph === 'wrong' ? 'wrong' : 'choose'))
  }

  useEffect(() => {
    void play(pair)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pair])

  const next = () => {
    const n = q + 1
    if (n >= QUESTIONS) {
      const stars = earStars(correct.current)
      const opened = saveLevel('ear', level, stars, EAR_LEVELS)
      recordAccuracy('ear', (correct.current / QUESTIONS) * 100)
      markPracticed()
      setSummary({ stars, opened })
      setPhase('result')
      speak(T.common.starsEarned(stars))
      return
    }
    setQ(n)
    setPair(makeEarPair(range, level))
  }

  const answer = (choice: 1 | 2) => {
    unlockAudio()
    if (phase !== 'choose') return
    if (choice === pair.higher) {
      correct.current++
      const m = pick(T.ear.right)
      setMessage(m)
      setPhase('right')
      playSuccess()
      setTimeout(() => alive.current && next(), 1300)
    } else {
      const m = T.ear.almost(pair.higher === 1 ? T.ear.first : T.ear.second)
      setMessage(m)
      setPhase('wrong')
      speak(m)
    }
  }

  if (phase === 'result' && summary) {
    return (
      <div className="center-col">
        <Confetti />
        <Bubble>{T.common.finished}</Bubble>
        <Bird mood="happy" size={130} />
        <Stars count={summary.stars} size={48} />
        <p>
          {correct.current} / {QUESTIONS}
        </p>
        {summary.opened && <p className="badge">{T.common.levelOpened}</p>}
        {level < EAR_LEVELS && level < progress.ear.unlocked && (
          <BigButton color="green" onClick={onNextLevel}>
            {T.common.nextLevel}
          </BigButton>
        )}
        <BigButton color="purple" onClick={onAgain}>
          {T.common.again}
        </BigButton>
        <BigButton color="white" small onClick={onExit}>
          {T.common.back}
        </BigButton>
      </div>
    )
  }

  const bubble = phase === 'playing' ? T.ear.listen : phase === 'choose' ? T.ear.which : message
  const show = (n: 1 | 2) => (phase === 'wrong' && pair.higher === n ? 'ear-choice--answer' : '')
  return (
    <div className="center-col">
      {phase === 'right' && <Confetti />}
      <ProgressDots total={QUESTIONS} done={q} current={q} />
      <Bubble>{bubble}</Bubble>
      <div className="ear-choices">
        {([1, 2] as const).map((n) => (
          <button
            key={n}
            className={`ear-choice ear-choice--${n} ${lit === n ? 'ear-choice--lit' : ''} ${show(n)}`}
            onClick={() => answer(n)}
            disabled={phase !== 'choose'}
          >
            <Bird mood={lit === n ? 'sing' : phase === 'right' && pair.higher === n ? 'happy' : 'idle'} size={84} />
            <span>{n === 1 ? T.ear.first : T.ear.second}</span>
          </button>
        ))}
      </div>
      {phase === 'wrong' ? (
        <>
          <BigButton color="blue" onClick={() => void play()}>
            🔁 {T.ear.replay}
          </BigButton>
          <BigButton color="green" onClick={next}>
            {T.ear.nextQuestion}
          </BigButton>
        </>
      ) : (
        <BigButton color="white" small disabled={phase !== 'choose'} onClick={() => void play()}>
          🔁 {T.ear.replay}
        </BigButton>
      )}
    </div>
  )
}

export function Ear({ onBack }: { onBack: () => void }) {
  const progress = useProgress()
  const [level, setLevel] = useState<number | null>(null)
  const [roundKey, setRoundKey] = useState(0)
  useSpeakOnce(level === null ? T.ear.intro : null)

  return (
    <Screen title={`${T.games.ear.emoji} ${T.games.ear.name}`} onBack={onBack} instructions={T.ear.intro}>
      {level === null ? (
        <div className="center-col">
          <Bubble>{T.ear.intro}</Bubble>
          <Bird mood="listen" size={110} />
          <LevelPicker levels={EAR_LEVELS} unlocked={progress.ear.unlocked} stars={progress.ear.stars} name={T.ear.levelName} onPick={setLevel} />
        </div>
      ) : (
        <Round
          key={`${level}-${roundKey}`}
          level={level}
          onExit={() => setLevel(null)}
          onAgain={() => setRoundKey((k) => k + 1)}
          onNextLevel={() => {
            setLevel(level + 1)
            setRoundKey((k) => k + 1)
          }}
        />
      )}
    </Screen>
  )
}
