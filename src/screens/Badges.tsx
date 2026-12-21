import { Screen } from '../components/ui'
import { BADGES } from '../progress/badges'
import { useProgress } from '../progress/store'
import { T } from '../texts'

export function Badges({ onBack }: { onBack: () => void }) {
  const p = useProgress()
  return (
    <Screen title={`🏅 ${T.badges.title}`} onBack={onBack}>
      <p className="hint" style={{ textAlign: 'center', marginBottom: 12 }}>
        {T.badges.count(p.badges.length, BADGES.length)}
      </p>
      <div className="badge-grid">
        {BADGES.map((b) => {
          const has = p.badges.includes(b.id)
          return (
            <div key={b.id} className={`badge-card ${has ? '' : 'badge-card--locked'}`}>
              <span className="badge-card__emoji">{has ? b.emoji : '🔒'}</span>
              <strong>{b.name}</strong>
              <span className="small">{b.how}</span>
            </div>
          )
        })}
      </div>
    </Screen>
  )
}
