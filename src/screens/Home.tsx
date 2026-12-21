import { Bird, Bubble } from '../components/Bird'
import { Stars } from '../components/ui'
import { playPop } from '../audio/synth'
import { BADGES, workoutDone } from '../progress/badges'
import { streak, totalStars, useProgress, type GameId } from '../progress/store'
import { BUILTIN_SONGS } from '../music/songs'
import { T } from '../texts'
import { ECHO_LEVELS } from '../games/Echo'
import { EAR_LEVELS } from '../games/Ear'
import { SIREN_LEVELS } from '../games/Siren'

export type GameRoute = GameId

function levelStars(stars: Record<number, number>, levels: number): number {
  // Average over all levels, so the card fills up as she progresses.
  const sum = Object.values(stars).reduce((a, b) => a + b, 0)
  return Math.round(sum / levels)
}

export function Home({
  onOpen,
  onParents,
  onWorkout,
  onBadges,
}: {
  onOpen: (g: GameRoute) => void
  onParents: () => void
  onWorkout: () => void
  onBadges: () => void
}) {
  const p = useProgress()
  const days = streak(p.days)
  const songStars = Math.round(BUILTIN_SONGS.reduce((a, s) => a + (p.karaoke[s.id] ?? 0), 0) / BUILTIN_SONGS.length)
  const cards: { id: GameRoute; color: string; stars: number; wide?: boolean }[] = [
    { id: 'karaoke', color: 'orange', stars: songStars, wide: true },
    { id: 'balloon', color: 'pink', stars: p.balloon.stars },
    { id: 'siren', color: 'blue', stars: levelStars(p.siren.stars, SIREN_LEVELS) },
    { id: 'echo', color: 'green', stars: levelStars(p.echo.stars, ECHO_LEVELS) },
    { id: 'ear', color: 'purple', stars: levelStars(p.ear.stars, EAR_LEVELS) },
  ]
  return (
    <div className="screen screen--home">
      <header className="home__top">
        <span className="pill">⭐ {totalStars(p)}</span>
        {days > 0 && <span className="pill">{T.home.streak(days)}</span>}
      </header>
      <main className="screen__body">
        <div className="home__hero">
          <Bird mood="happy" size={110} />
          <Bubble>{T.home.hello}</Bubble>
        </div>
        <button
          className={`workout-btn ${workoutDone(p) ? 'workout-btn--done' : ''}`}
          onClick={() => {
            playPop()
            onWorkout()
          }}
        >
          {T.home.workout} {workoutDone(p) ? '✅' : ''}
        </button>
        <div className="game-grid">
          {cards.map((c) => (
            <button
              key={c.id}
              className={`game-card game-card--${c.color} ${c.wide ? 'game-card--wide' : ''}`}
              onClick={() => {
                playPop()
                onOpen(c.id)
              }}
            >
              <span className="game-card__emoji">{T.games[c.id].emoji}</span>
              <span className="game-card__name">{T.games[c.id].name}</span>
              <Stars count={c.stars} size={20} />
            </button>
          ))}
          <button
            className="game-card game-card--badges"
            onClick={() => {
              playPop()
              onBadges()
            }}
          >
            <span className="game-card__emoji">🏅</span>
            <span className="game-card__name">{T.badges.title}</span>
            <span className="small">
              {p.badges.length}/{BADGES.length}
            </span>
          </button>
        </div>
        <p className="hint" style={{ marginTop: 14, textAlign: 'center' }}>
          {T.privacy.short}
        </p>
        <button className="link-btn" onClick={onParents}>
          👪 {T.home.parents}
        </button>
      </main>
    </div>
  )
}
