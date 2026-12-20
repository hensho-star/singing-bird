import { useEffect, useState } from 'react'
import { audioState, onAudioStateChange, openMic, sessionType, unlockAudio, type Mic } from '../audio/engine'
import { usePitch } from '../audio/usePitch'
import { playNote } from '../audio/synth'
import { BigButton } from '../components/ui'
import { solfegeName } from '../music/notes'
import { T } from '../texts'

function MicMeter({ mic }: { mic: Mic }) {
  const f = usePitch(mic)
  return (
    <div className="center-col" style={{ gap: 8 }}>
      <div className="level-bar">
        <div className="level-bar__fill" style={{ width: `${Math.min(100, f.rms * 400)}%` }} />
      </div>
      <p className="small">
        {T.check.note}: {f.midi === null ? '—' : solfegeName(f.midi)}
      </p>
    </div>
  )
}

/** A small "is the sound working?" panel for parents. */
export function SoundCheck() {
  const [state, setState] = useState(audioState())
  const [mic, setMic] = useState<Mic | null>(null)
  const [error, setError] = useState('')

  useEffect(() => onAudioStateChange(() => setState(audioState())), [])
  useEffect(() => () => mic?.stop(), [mic])

  return (
    <section className="card">
      <h2>{T.check.title}</h2>
      <p className="small">
        {T.check.state}: {state === 'running' ? `✅ ${T.check.ok}` : `⚠️ ${state}`} · {sessionType()}
      </p>
      <p className="small">{T.check.silentSwitch}</p>
      <div className="row-btns">
        <BigButton
          color="blue"
          small
          onClick={() => {
            unlockAudio()
            setState(audioState())
            playNote(67, 1)
          }}
        >
          🔔 {T.check.play}
        </BigButton>
        <BigButton
          color={mic ? 'white' : 'green'}
          small
          onClick={async () => {
            unlockAudio()
            if (mic) {
              setMic(null)
              return
            }
            try {
              setMic(await openMic())
              setError('')
            } catch (e) {
              setError(String(e))
            }
            setState(audioState())
          }}
        >
          🎤 {mic ? T.check.stopMic : T.check.mic}
        </BigButton>
      </div>
      {mic && <MicMeter mic={mic} />}
      {error && <p className="small">⚠️ {error}</p>}
    </section>
  )
}
