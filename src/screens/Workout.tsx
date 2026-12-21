import { Bird, Bubble } from '../components/Bird'
import { BigButton, Confetti, Screen, useSpeakOnce } from '../components/ui'
import { WORKOUT_STEPS } from '../progress/badges'
import { todayKey, useProgress, type GameId } from '../progress/store'
import { T } from '../texts'

/** Today's plan: a warm-up, then two games. Each step is ticked when done. */
export function Workout({ onBack, onOpen }: { onBack: () => void; onOpen: (g: GameId) => void }) {
  const p = useProgress()
  const steps = WORKOUT_STEPS()
  const done = p.workout.date === todayKey() ? p.workout.done : []
  const next = steps.find((s) => !done.includes(s))
  useSpeakOnce(next ? T.workout.intro : T.workout.done)

  return (
    <Screen title={`💪 ${T.workout.title}`} onBack={onBack} instructions={T.workout.intro}>
      <div className="center-col">
        {!next && <Confetti />}
        <Bubble>{next ? T.workout.intro : T.workout.done}</Bubble>
        <Bird mood={next ? 'idle' : 'happy'} size={110} />
        <ol className="steps">
          {steps.map((g, i) => (
            <li key={g} className={`step ${done.includes(g) ? 'step--done' : ''} ${g === next ? 'step--next' : ''}`}>
              <span className="step__check">{done.includes(g) ? '✅' : i + 1}</span>
              <span>
                {T.games[g].emoji} {T.games[g].name}
              </span>
              {i < 2 && <span className="small">{T.workout.warmup}</span>}
            </li>
          ))}
        </ol>
        {next && (
          <BigButton color="green" onClick={() => onOpen(next)}>
            {done.length ? T.workout.next : T.workout.start}
          </BigButton>
        )}
      </div>
    </Screen>
  )
}
