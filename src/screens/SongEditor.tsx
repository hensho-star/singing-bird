import { useRef, useState } from 'react'
import type { Mic } from '../audio/engine'
import { unlockAudio } from '../audio/engine'
import { usePitch } from '../audio/usePitch'
import { playNote } from '../audio/synth'
import { Bird } from '../components/Bird'
import { MicGate } from '../components/MicGate'
import { BigButton, Screen } from '../components/ui'
import { DEFAULT_RANGE, solfegeName } from '../music/notes'
import { segmentNotes, type Song, type SongLine, type SongNote } from '../music/songs'
import { deleteSong, saveSong, useMySongs } from '../progress/songs'
import { useProgress } from '../progress/store'
import { T } from '../texts'
import { Gate } from './Parents'

const EMOJIS = ['🎵', '🎸', '🌟', '💖', '🦋', '🌈', '🎤', '🐬']

/** Builds the timed lines from the taps on "new line". */
export function buildLines(texts: string[], taps: number[], notes: SongNote[]): SongLine[] {
  const lastEnd = notes.length ? Math.max(...notes.map((n) => n.t + n.d)) + 0.3 : 0
  if (!taps.length) {
    const first = notes.length ? notes[0].t : 0
    return [{ t: first, end: lastEnd, text: texts.join(' ') }]
  }
  return taps.map((t, i) => ({
    t,
    end: i + 1 < taps.length ? taps[i + 1] : Math.max(lastEnd, t + 1),
    text: texts[i] ?? '',
  }))
}

interface Recording {
  notes: SongNote[]
  taps: number[]
}

function LineTapper({
  texts,
  taps,
  onTap,
}: {
  texts: string[]
  taps: number[]
  onTap: () => void
}) {
  const current = taps.length - 1
  return (
    <>
      <div className="lyrics">
        <span className="hint">{T.editor.lineNow}</span>
        <div className="lyrics__now">{current >= 0 ? texts[current] ?? '…' : '…'}</div>
        {texts[current + 1] && <div className="lyrics__next">{texts[current + 1]}</div>}
      </div>
      {taps.length < Math.max(1, texts.length) && (
        <BigButton color="blue" onClick={onTap}>
          {T.editor.newLine(taps.length + 1, Math.max(1, texts.length))}
        </BigButton>
      )}
    </>
  )
}

function SingRecorder({ mic, texts, onDone }: { mic: Mic; texts: string[]; onDone: (r: Recording) => void }) {
  const [started, setStarted] = useState(false)
  const [taps, setTaps] = useState<number[]>([])
  const startAt = useRef(0)
  const samples = useRef<{ t: number; midi: number | null }[]>([])
  const frame = usePitch(mic, (f) => {
    if (!started) return
    samples.current.push({ t: (performance.now() - startAt.current) / 1000, midi: f.midi })
  })
  const t = () => (performance.now() - startAt.current) / 1000

  if (!started) {
    return (
      <div className="center-col">
        <p className="card">{T.editor.recordHowSing}</p>
        <BigButton
          color="pink"
          onClick={() => {
            startAt.current = performance.now()
            samples.current = []
            setStarted(true)
          }}
        >
          {T.editor.start}
        </BigButton>
      </div>
    )
  }
  return (
    <div className="center-col">
      <Bird mood={frame.midi === null ? 'listen' : 'sing'} size={100} />
      <p>
        {T.editor.heard}: {frame.midi === null ? '—' : solfegeName(frame.midi)}
      </p>
      <LineTapper texts={texts} taps={taps} onTap={() => setTaps([...taps, t()])} />
      <BigButton color="green" onClick={() => onDone({ notes: segmentNotes(samples.current), taps })}>
        {T.editor.finish}
      </BigButton>
    </div>
  )
}

function PianoRecorder({ texts, onDone }: { texts: string[]; onDone: (r: Recording) => void }) {
  const range = useProgress().range ?? DEFAULT_RANGE
  const [base, setBase] = useState(Math.round((range.low + range.high) / 2 / 12) * 12) // a C
  const [started, setStarted] = useState(false)
  const [taps, setTaps] = useState<number[]>([])
  const startAt = useRef(0)
  const notes = useRef<SongNote[]>([])
  const down = useRef(new Map<number, { midi: number; t: number }>())
  const t = () => (performance.now() - startAt.current) / 1000

  const press = (id: number, midi: number) => {
    unlockAudio()
    playNote(midi, 0.6, 0, 0.4)
    if (started) down.current.set(id, { midi, t: t() })
  }
  const release = (id: number) => {
    const d = down.current.get(id)
    if (!d) return
    down.current.delete(id)
    notes.current.push({ t: d.t, d: Math.max(0.2, t() - d.t), midi: d.midi })
  }

  const keys = Array.from({ length: 13 }, (_, i) => base + i)
  const isBlack = (m: number) => [1, 3, 6, 8, 10].includes(((m % 12) + 12) % 12)
  const whiteCount = keys.filter((k) => !isBlack(k)).length
  const blackWidth = 60 / whiteCount

  return (
    <div className="center-col" style={{ justifyContent: 'flex-start' }}>
      {!started ? (
        <p className="card">{T.editor.recordHowPiano}</p>
      ) : (
        <LineTapper texts={texts} taps={taps} onTap={() => setTaps([...taps, t()])} />
      )}
      <div className="piano">
        {keys.map((m) => {
          const black = isBlack(m)
          // position: white keys fill the row; black keys sit between them
          const whitesBefore = keys.filter((k) => k < m && !isBlack(k)).length
          const style = black ? { left: `calc(${(whitesBefore / whiteCount) * 100}% - ${blackWidth / 2}%)`, width: `${blackWidth}%` } : undefined
          return (
            <button
              key={m}
              className={`piano__key ${black ? 'piano__key--black' : ''}`}
              style={style}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId)
                press(e.pointerId, m)
              }}
              onPointerUp={(e) => release(e.pointerId)}
              onPointerCancel={(e) => release(e.pointerId)}
            >
              {black ? '' : solfegeName(m)}
            </button>
          )
        })}
      </div>
      <div className="options">
        <button className="chip" onClick={() => setBase(base - 12)}>
          {T.editor.octaveDown}
        </button>
        <button className="chip" onClick={() => setBase(base + 12)}>
          {T.editor.octaveUp}
        </button>
      </div>
      {!started ? (
        <BigButton
          color="pink"
          onClick={() => {
            startAt.current = performance.now()
            notes.current = []
            setStarted(true)
          }}
        >
          {T.editor.start}
        </BigButton>
      ) : (
        <BigButton color="green" onClick={() => onDone({ notes: [...notes.current].sort((a, b) => a.t - b.t), taps })}>
          {T.editor.finish}
        </BigButton>
      )}
    </div>
  )
}

function playMelody(notes: SongNote[], transpose: number) {
  unlockAudio()
  const first = notes[0]?.t ?? 0
  notes.slice(0, 40).forEach((n) => playNote(n.midi + transpose, Math.max(0.25, n.d), n.t - first, 0.4))
}

function EditSong({ song, onClose }: { song: Song | null; onClose: () => void }) {
  const [title, setTitle] = useState(song?.title ?? '')
  const [emoji, setEmoji] = useState(song?.emoji ?? EMOJIS[0])
  const [lyrics, setLyrics] = useState(song ? song.lines.map((l) => l.text).join('\n') : '')
  const [notes, setNotes] = useState<SongNote[]>(song?.notes ?? [])
  const [lines, setLines] = useState<SongLine[]>(song?.lines ?? [])
  const [transpose, setTranspose] = useState(song?.transpose ?? 0)
  const [mode, setMode] = useState<'form' | 'sing' | 'piano'>('form')
  const [error, setError] = useState('')
  const texts = lyrics
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)

  const finishRecording = (r: Recording) => {
    setNotes(r.notes)
    setLines(buildLines(texts, r.taps, r.notes))
    setMode('form')
  }

  if (mode === 'sing') return <MicGate>{(mic) => <SingRecorder mic={mic} texts={texts} onDone={finishRecording} />}</MicGate>
  if (mode === 'piano') return <PianoRecorder texts={texts} onDone={finishRecording} />

  // If only the words changed, keep the timing and swap the text.
  const finalLines = lines.length ? lines.map((l, i) => ({ ...l, text: texts[i] ?? l.text })) : buildLines(texts, [], notes)

  return (
    <div className="parents">
      <section className="card">
        <h2>{T.editor.name}</h2>
        <input className="text-input" value={title} placeholder={T.editor.namePlaceholder} onChange={(e) => setTitle(e.target.value)} />
        <div className="options" style={{ marginTop: 10 }}>
          {EMOJIS.map((e) => (
            <button key={e} className={`chip ${e === emoji ? 'chip--on' : ''}`} onClick={() => setEmoji(e)}>
              {e}
            </button>
          ))}
        </div>
      </section>
      <section className="card">
        <h2>{T.editor.lyrics}</h2>
        <textarea className="text-input text-input--area" value={lyrics} onChange={(e) => setLyrics(e.target.value)} rows={7} />
      </section>
      <section className="card">
        <h2>{T.editor.melody}</h2>
        <p className="small">{notes.length ? T.editor.notesCount(notes.length, lines.length) : T.editor.noMelody}</p>
        <div className="row-btns">
          <BigButton color="pink" small onClick={() => setMode('sing')}>
            {T.editor.bySinging}
          </BigButton>
          <BigButton color="purple" small onClick={() => setMode('piano')}>
            {T.editor.byPiano}
          </BigButton>
        </div>
        {notes.length > 0 && (
          <>
            <BigButton color="blue" small onClick={() => playMelody(notes, transpose)}>
              {T.editor.play}
            </BigButton>
            <h2 style={{ marginTop: 12 }}>
              {T.editor.transpose}: {transpose > 0 ? `+${transpose}` : transpose}
            </h2>
            <div className="options">
              <button className="chip" onClick={() => setTranspose(transpose - 1)}>
                {T.editor.down}
              </button>
              <button className="chip" onClick={() => setTranspose(transpose + 1)}>
                {T.editor.up}
              </button>
            </div>
          </>
        )}
        <p className="small" style={{ marginTop: 10 }}>
          {T.editor.privacy}
        </p>
      </section>
      {error && <p className="soft-warning">{error}</p>}
      <BigButton
        color="green"
        onClick={() => {
          if (!title.trim()) return setError(T.editor.needName)
          saveSong({
            id: song?.id ?? `my-${Date.now()}`,
            title: title.trim(),
            emoji,
            notes,
            lines: finalLines,
            transpose,
            createdAt: song?.createdAt ?? Date.now(),
          })
          onClose()
        }}
      >
        {T.editor.save}
      </BigButton>
      {song && (
        <BigButton
          color="white"
          small
          onClick={() => {
            if (window.confirm(T.editor.deleteConfirm)) {
              deleteSong(song.id)
              onClose()
            }
          }}
        >
          {T.editor.delete}
        </BigButton>
      )}
      <BigButton color="white" small onClick={onClose}>
        {T.editor.cancel}
      </BigButton>
    </div>
  )
}

export function SongEditor({ onBack }: { onBack: () => void }) {
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Song | null | 'new'>(null)
  const mine = useMySongs()

  let body
  if (!open) body = <Gate onPass={() => setOpen(true)} />
  else if (editing) body = <EditSong key={editing === 'new' ? 'new' : editing.id} song={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />
  else
    body = (
      <div className="center-col" style={{ justifyContent: 'flex-start' }}>
        <p className="card">{T.editor.intro}</p>
        <div className="song-list">
          {mine.map((s) => (
            <button key={s.id} className="song-item" onClick={() => setEditing(s)}>
              <span className="song-item__emoji">{s.emoji}</span>
              <span className="song-item__title">{s.title}</span>
              <span>✏️</span>
            </button>
          ))}
        </div>
        <BigButton color="pink" onClick={() => setEditing('new')}>
          {T.editor.add}
        </BigButton>
      </div>
    )

  return (
    <Screen title={`🎵 ${T.editor.title}`} onBack={editing ? () => setEditing(null) : onBack}>
      {body}
    </Screen>
  )
}
