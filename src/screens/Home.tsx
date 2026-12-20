import { Bird, Bubble } from '../components/Bird'
import { Stars } from '../components/ui'
import { playPop } from '../audio/synth'
import { streak, totalStars, useProgress } from '../progress/store'
import { T } from '../texts'
import { ECHO_LEVELS } from '../games/Echo'
import { EAR_LEVELS } from '../games/Ear'

export type GameRoute = 'balloon' | 'echo' | 'ear'

function levelStars(stars: Record<number, number>, levels: number): number {
  // Average over all levels, so the card fills up as she progresses.
  const sum = Object.values(stars).reduce((a, b) => a + b, 0)
  return Math.round(sum / levels)
}

export function Home({ onOpen, onParents }: { onOpen: (g: GameRoute) => void; onParents: () => void }) {
  const p = useProgress()
  const days = streak(p.days)
  const cards: { id: GameRoute; color: string; stars: number }[] = [
    { id: 'balloon', color: 'pink', stars: p.balloon.stars },
    { id: 'echo', color: 'green', stars: levelStars(p.echo.stars, ECHO_LEVELS) },
    { id: 'ear', color: 'purple', stars: levelStars(p.ear.stars, EAR_LEVELS) },
  ]
  const soon = ['siren', 'path', 'song'] as const
  return (
    <div className="screen screen--home">
      <header className="home__top">
        <span className="pill">⭐ {totalStars(p)}</span>
        {days > 0 && <span className="pill">{T.home.streak(days)}</span>}
      </header>
      <main className="screen__body">
        <div className="home__hero">
          <Bird mood="happy" size={120} />
          <Bubble>{T.home.hello}</Bubble>
        </div>
        <div className="game-grid">
          {cards.map((c) => (
            <button
              key={c.id}
              className={`game-card game-card--${c.color}`}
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
          {soon.map((id) => (
            <div key={id} className="game-card game-card--soon" aria-disabled>
              <span className="game-card__emoji">{T.games[id].emoji}</span>
              <span className="game-card__name">{T.games[id].name}</span>
              <span className="small">{T.home.soon}</span>
            </div>
          ))}
        </div>
        <p className="hint">{T.privacy.short}</p>
        <button className="link-btn" onClick={onParents}>
          👪 {T.home.parents}
        </button>
      </main>
    </div>
  )
}
