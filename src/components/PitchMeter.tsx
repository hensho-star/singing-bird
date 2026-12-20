import { Bird } from './Bird'

const SPAN = 5 // semitones shown above and below the target
export const TOLERANCE_CENTS = 50

/**
 * A tall track. The star is the note to sing; the little bird is her voice.
 * The green band is "just right" (±50 cents).
 */
export function PitchMeter({ target, sung, hold }: { target: number; sung: number | null; hold: number }) {
  const toPct = (midi: number) => 50 - ((midi - target) / SPAN) * 50
  const bandHalf = (TOLERANCE_CENTS / 100 / SPAN) * 50
  const off = sung === null ? null : sung - target
  const clamped = off === null ? null : Math.max(-SPAN, Math.min(SPAN, off))
  const inTune = off !== null && Math.abs(off * 100) <= TOLERANCE_CENTS
  return (
    <div className="meter" aria-hidden>
      <div className="meter__track">
        <div className="meter__band" style={{ top: `${50 - bandHalf}%`, height: `${bandHalf * 2}%` }} />
        <div className="meter__target" style={{ top: '50%' }}>
          ⭐
        </div>
        {clamped !== null && (
          <div className={`meter__voice ${inTune ? 'meter__voice--ok' : ''}`} style={{ top: `${toPct(target + clamped)}%` }}>
            <Bird mood="sing" open={0.6} size={58} />
          </div>
        )}
      </div>
      <div className="meter__hold">
        <div className="meter__hold-fill" style={{ height: `${Math.min(1, hold) * 100}%` }} />
      </div>
    </div>
  )
}
