import { useState } from 'react'
import { setVolume, unlockAudio } from '../audio/engine'
import { setVoiceEnabled } from '../audio/speech'
import { playNote } from '../audio/synth'
import { BigButton, Screen } from '../components/ui'
import { DEFAULT_RANGE, letterName, solfegeName } from '../music/notes'
import { resetProgress, streak, totalStars, updateProgress, useProgress } from '../progress/store'
import { T } from '../texts'
import { SoundCheck } from './SoundCheck'
import { AccuracyChart, PracticeCalendar } from './ParentStats'
import { BADGES } from '../progress/badges'

export function Gate({ onPass }: { onPass: () => void }) {
  const [q] = useState(() => ({ a: 3 + Math.floor(Math.random() * 7), b: 3 + Math.floor(Math.random() * 7) }))
  const [value, setValue] = useState('')
  const [wrong, setWrong] = useState(false)
  return (
    <form
      className="center-col"
      onSubmit={(e) => {
        e.preventDefault()
        if (Number(value) === q.a * q.b) onPass()
        else {
          setWrong(true)
          setValue('')
        }
      }}
    >
      <div className="card">
        <h2>{T.parents.gateQuestion(q.a, q.b)}</h2>
        <input
          className="num-input"
          inputMode="numeric"
          pattern="[0-9]*"
          value={value}
          onChange={(e) => setValue(e.target.value.replace(/\D/g, ''))}
          autoFocus
          aria-label={T.parents.gateQuestion(q.a, q.b)}
        />
        {wrong && <p className="small">{T.parents.wrong}</p>}
      </div>
      <button className="big-btn big-btn--blue" type="submit">
        {T.parents.enter}
      </button>
    </form>
  )
}

export function Parents({
  onBack,
  onRecalibrate,
  onSongs,
}: {
  onBack: () => void
  onRecalibrate: () => void
  onSongs: () => void
}) {
  const [open, setOpen] = useState(false)
  const p = useProgress()
  const range = p.range ?? DEFAULT_RANGE
  const echoAcc = p.accuracy.filter((a) => a.game === 'echo').slice(-10)
  const avg = echoAcc.length ? Math.round(echoAcc.reduce((s, a) => s + a.value, 0) / echoAcc.length) : null

  return (
    <Screen title={`👪 ${T.parents.gateTitle}`} onBack={onBack}>
      {!open ? (
        <Gate onPass={() => setOpen(true)} />
      ) : (
        <div className="parents">
          <section className="card">
            <h2>{T.parents.stats}</h2>
            <dl className="stats">
              <dt>{T.parents.days}</dt>
              <dd>
                {p.days.length} · {T.parents.streakNow(streak(p.days))}
              </dd>
              <dt>{T.parents.stars}</dt>
              <dd>⭐ {totalStars(p)}</dd>
              <dt>{T.parents.bestBreath}</dt>
              <dd>{p.balloon.best.toFixed(1)} שניות</dd>
              <dt>{T.parents.accuracy}</dt>
              <dd>{avg === null ? '—' : `${avg}%`}</dd>
              <dt>{T.parents.songs3}</dt>
              <dd>{Object.values(p.karaoke).filter((s) => s >= 3).length}</dd>
              <dt>{T.parents.badgesCount}</dt>
              <dd>
                {p.badges.length} / {BADGES.length}
              </dd>
            </dl>
          </section>

          <section className="card">
            <h2>{T.parents.chart}</h2>
            <p className="small">{T.parents.chartNote}</p>
            <AccuracyChart p={p} />
            <h2 style={{ marginTop: 14 }}>{T.parents.calendar}</h2>
            <PracticeCalendar p={p} />
          </section>

          <BigButton color="orange" onClick={onSongs}>
            {T.parents.mySongs}
          </BigButton>

          <section className="card">
            <h2>{T.parents.range}</h2>
            <p className="range-line">
              מ־{solfegeName(range.low)} ({letterName(range.low)}) עד {solfegeName(range.high)} ({letterName(range.high)})
            </p>
            <BigButton color="blue" small onClick={onRecalibrate}>
              🎤 {T.parents.recalibrate}
            </BigButton>
          </section>

          <section className="card">
            <h2>{T.parents.volume}</h2>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={p.settings.volume}
              className="slider"
              onChange={(e) => {
                const v = Number(e.target.value)
                setVolume(v)
                updateProgress((s) => ({ ...s, settings: { ...s.settings, volume: v } }))
              }}
              onPointerUp={() => {
                unlockAudio()
                playNote(67, 0.6)
              }}
              aria-label={T.parents.volume}
            />
            <h2>{T.parents.voice}</h2>
            <BigButton
              color={p.settings.voice ? 'green' : 'white'}
              small
              onClick={() => {
                const on = !p.settings.voice
                setVoiceEnabled(on)
                updateProgress((s) => ({ ...s, settings: { ...s.settings, voice: on, voiceChosen: true } }))
              }}
            >
              🔊 {p.settings.voice ? T.parents.on : T.parents.off}
            </BigButton>
            <p className="small" style={{ marginTop: 8 }}>
              {T.parents.voiceNote}
            </p>
          </section>

          <SoundCheck />

          <section className="card">
            <h2>{T.parents.tips}</h2>
            <ul className="tips">
              <li>{T.parents.tip1}</li>
              <li>{T.parents.tip2}</li>
              <li>{T.parents.tip3}</li>
            </ul>
            <h2>{T.privacy.title}</h2>
            <p className="small">{T.privacy.body}</p>
          </section>

          <BigButton
            color="white"
            small
            onClick={() => {
              if (window.confirm(T.parents.resetConfirm)) resetProgress()
            }}
          >
            🗑️ {T.parents.reset}
          </BigButton>
        </div>
      )}
    </Screen>
  )
}
