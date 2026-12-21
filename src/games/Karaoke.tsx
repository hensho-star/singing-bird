import { useEffect, useMemo, useRef, useState } from 'react'
import type { Mic } from '../audio/engine'
import { usePitch } from '../audio/usePitch'
import { playNote, playSuccess } from '../audio/synth'
import { Bird, Bubble } from '../components/Bird'
import { foldOctave, Lane, type TrailPoint } from '../components/Lane'
import { MicGate } from '../components/MicGate'
import { BigButton, Confetti, Screen, Stars, useSpeakOnce } from '../components/ui'
import { DEFAULT_RANGE } from '../music/notes'
import { BUILTIN_SONGS, fitTranspose, prepareSong, type Song, type SongLine } from '../music/songs'
import { useMySongs } from '../progress/songs'
import { gameDone, recordAccuracy, saveSongStars, useProgress } from '../progress/store'
import { T } from '../texts'

const TOLERANCE = 0.75 // semitones (75 cents) — a little kinder than the echo game
const LEAD_IN = 2.2

export function songStars(hit: number, total: number): number {
  const p = total ? hit / total : 0
  return p >= 0.8 ? 3 : p >= 0.55 ? 2 : 1
}

interface Options {
  slow: boolean
  melody: boolean
  names: boolean
}

function Player({
  mic,
  song,
  options,
  loopLine,
  onDone,
}: {
  mic: Mic
  song: Song
  options: Options
  loopLine: SongLine | null
  onDone: (result: { hit: number; total: number } | null) => void
}) {
  const progress = useProgress()
  const range = progress.range ?? DEFAULT_RANGE
  const prepared = useMemo(() => {
    const shift = song.builtin ? fitTranspose(song, range) : (song.transpose ?? 0)
    return prepareSong(song, shift, options.slow ? 0.75 : 1)
  }, [song, range, options.slow])

  // The part being sung: the whole song, or one line again and again.
  const segment = useMemo(() => {
    if (!loopLine) {
      const first = Math.min(...prepared.notes.map((n) => n.t), ...prepared.lines.map((l) => l.t))
      const last = Math.max(...prepared.notes.map((n) => n.t + n.d), ...prepared.lines.map((l) => l.end))
      return { start: first - LEAD_IN, end: last + 0.8 }
    }
    const idx = song.lines.indexOf(loopLine)
    const line = prepared.lines[idx]
    return { start: line.t - LEAD_IN, end: line.end + 0.6 }
  }, [prepared, loopLine, song.lines])

  const segNotes = useMemo(
    () =>
      prepared.notes
        .map((n, i) => ({ n, i }))
        .filter(({ n }) => n.t >= segment.start + LEAD_IN - 0.05 && n.t < segment.end),
    [prepared, segment],
  )

  const [now, setNow] = useState(segment.start)
  const [hits, setHits] = useState<Set<number>>(new Set())
  const [round, setRound] = useState(1)
  const clock = useRef({ startedAt: performance.now(), scheduled: segment.start, inTune: new Map<number, number>() })
  const trail = useRef<TrailPoint[]>([])
  const finished = useRef(false)

  const restartLoop = () => {
    clock.current = { startedAt: performance.now(), scheduled: segment.start, inTune: new Map() }
    trail.current = []
    setHits(new Set())
    setRound((r) => r + 1)
  }

  const frame = usePitch(
    mic,
    (f) => {
      if (finished.current) return
      const c = clock.current
      const t = segment.start + (performance.now() - c.startedAt) / 1000

      // Play the melody a moment ahead, so it sounds on time.
      if (options.melody) {
        for (const { n } of segNotes) {
          if (n.t >= c.scheduled && n.t < t + 0.25) playNote(n.midi, Math.max(0.3, n.d), Math.max(0, n.t - t), 0.28)
        }
        c.scheduled = Math.max(c.scheduled, t + 0.25)
      }

      // Score: how long she was on each note.
      const current = segNotes.find(({ n }) => n.t <= t && t <= n.t + n.d)
      let shown: number | null = null
      if (f.midi !== null) {
        const ref = current?.n.midi ?? segNotes.find(({ n }) => n.t > t)?.n.midi ?? (range.low + range.high) / 2
        shown = foldOctave(f.midi, ref)
      }
      if (current && shown !== null && Math.abs(shown - current.n.midi) <= TOLERANCE) {
        const v = (c.inTune.get(current.i) ?? 0) + f.dt
        c.inTune.set(current.i, v)
        if (v >= Math.max(0.12, current.n.d * 0.45) && !hits.has(current.i)) {
          setHits((h) => new Set(h).add(current.i))
        }
      }
      trail.current.push({ t, midi: shown })
      if (trail.current.length > 240) trail.current.shift()
      setNow(t)

      if (t > segment.end) {
        if (loopLine) restartLoop()
        else {
          finished.current = true
          onDone({ hit: hits.size, total: segNotes.length })
        }
      }
    },
    false, // keep listening while the melody plays (headphones recommended)
  )

  // Lyrics: the line being sung now (or about to start), and the next one.
  const lineIdx = Math.max(
    0,
    prepared.lines.findIndex((l) => now < l.end),
  )
  const line = loopLine ? prepared.lines[song.lines.indexOf(loopLine)] : prepared.lines[lineIdx]
  const nextLine = loopLine ? null : prepared.lines[lineIdx + 1]
  const lineNotes = prepared.notes.filter((n) => line && n.t >= line.t - 0.01 && n.t < line.end)
  const hasSyllables = lineNotes.some((n) => n.syl)

  const pitches = prepared.notes.map((n) => n.midi)
  const low = Math.min(...pitches) - 1
  const high = Math.max(...pitches) + 1
  const countdown = segment.start + LEAD_IN - now
  const shownSung = trail.current.length ? trail.current[trail.current.length - 1].midi : null

  useEffect(() => () => void (finished.current = true), [])

  return (
    <div className="karaoke">
      {loopLine && <p className="hint">{T.karaoke.loopDone(round)}</p>}
      <Lane
        now={now}
        low={low}
        high={high}
        notes={prepared.notes}
        hits={hits}
        trail={trail.current}
        sung={frame.midi === null ? null : shownSung}
        showNames={options.names}
      />
      <div className="lyrics">
        {countdown > 0.2 && !loopLine && now < segment.start + LEAD_IN ? (
          <span className="countdown">{Math.ceil(countdown)}</span>
        ) : null}
        {line && (
          <div className="lyrics__now">
            {hasSyllables ? (
              lineNotes.map((n, i) => (
                <span key={i} className={n.t + n.d < now ? 'syl--sung' : n.t <= now ? 'syl--now' : ''}>
                  {n.syl}
                  {n.joinNext ? '' : ' '}
                </span>
              ))
            ) : (
              <span
                className="lyrics__fill"
                style={{ ['--fill' as string]: `${Math.max(0, Math.min(100, ((now - line.t) / (line.end - line.t)) * 100))}%` }}
              >
                {line.text}
              </span>
            )}
          </div>
        )}
        {nextLine && <div className="lyrics__next">{nextLine.text}</div>}
        {frame.loud && <p className="soft-warning">{T.common.soft}</p>}
      </div>
      <BigButton
        color="white"
        small
        onClick={() => {
          finished.current = true
          onDone(loopLine ? { hit: hits.size, total: segNotes.length } : null)
        }}
      >
        ⏹️ {T.karaoke.stop}
      </BigButton>
    </div>
  )
}

function SongSetup({
  song,
  onStart,
}: {
  song: Song
  onStart: (o: Options, line: SongLine | null) => void
}) {
  const [o, setO] = useState<Options>({ slow: false, melody: true, names: false })
  const chip = (on: boolean, label: string, click: () => void) => (
    <button className={`chip ${on ? 'chip--on' : ''}`} onClick={click}>
      {label}
    </button>
  )
  if (!song.notes.length) return <p className="card">{T.karaoke.empty}</p>
  return (
    <div className="center-col" style={{ justifyContent: 'flex-start' }}>
      <h2>
        {song.emoji} {song.title}
      </h2>
      <div className="options">
        {chip(o.slow, T.karaoke.slow, () => setO({ ...o, slow: true }))}
        {chip(!o.slow, T.karaoke.normal, () => setO({ ...o, slow: false }))}
      </div>
      <div className="options">
        {chip(o.melody, T.karaoke.withMelody, () => setO({ ...o, melody: true }))}
        {chip(!o.melody, T.karaoke.noMelody, () => setO({ ...o, melody: false }))}
      </div>
      <div className="options">{chip(o.names, T.karaoke.names, () => setO({ ...o, names: !o.names }))}</div>
      <p className="hint">{T.karaoke.headphones}</p>
      <BigButton color="pink" onClick={() => onStart(o, null)}>
        {T.karaoke.singAll}
      </BigButton>
      <p className="section-title">{T.karaoke.orLine}</p>
      <div className="line-pick">
        {song.lines.map((l, i) => (
          <button key={i} onClick={() => onStart(o, l)}>
            🔁 {l.text}
          </button>
        ))}
      </div>
    </div>
  )
}

function SongList({ onPick, onManage }: { onPick: (s: Song) => void; onManage: () => void }) {
  const progress = useProgress()
  const mine = useMySongs()
  const item = (s: Song) => (
    <button key={s.id} className="song-item" onClick={() => onPick(s)}>
      <span className="song-item__emoji">{s.emoji}</span>
      <span className="song-item__title">{s.title}</span>
      <Stars count={progress.karaoke[s.id] ?? 0} size={18} />
    </button>
  )
  return (
    <div className="center-col" style={{ justifyContent: 'flex-start' }}>
      <Bubble>{T.karaoke.intro}</Bubble>
      <p className="section-title">🎵 {T.karaoke.mine}</p>
      <div className="song-list">
        {mine.length ? mine.map(item) : <p className="hint">{T.karaoke.noMine}</p>}
      </div>
      <p className="section-title">🐤 {T.karaoke.builtin}</p>
      <div className="song-list">{BUILTIN_SONGS.map(item)}</div>
      <button className="link-btn" onClick={onManage}>
        {T.karaoke.manage}
      </button>
    </div>
  )
}

type View =
  | { kind: 'list' }
  | { kind: 'setup'; song: Song }
  | { kind: 'play'; song: Song; options: Options; line: SongLine | null; key: number }
  | { kind: 'result'; song: Song; hit: number; total: number; stars: number }

export function Karaoke({ onBack, onManage }: { onBack: () => void; onManage: () => void }) {
  const [view, setView] = useState<View>({ kind: 'list' })
  useSpeakOnce(view.kind === 'list' ? T.karaoke.intro : null)

  const back = () => {
    if (view.kind === 'list') onBack()
    else if (view.kind === 'setup') setView({ kind: 'list' })
    else setView({ kind: 'setup', song: view.song })
  }

  let body
  if (view.kind === 'list') body = <SongList onPick={(song) => setView({ kind: 'setup', song })} onManage={onManage} />
  else if (view.kind === 'setup')
    body = (
      <SongSetup
        song={view.song}
        onStart={(options, line) => setView({ kind: 'play', song: view.song, options, line, key: Date.now() })}
      />
    )
  else if (view.kind === 'play')
    body = (
      <MicGate>
        {(mic) => (
          <Player
            key={view.key}
            mic={mic}
            song={view.song}
            options={view.options}
            loopLine={view.line}
            onDone={(r) => {
              if (!r || r.total === 0) return setView({ kind: 'setup', song: view.song })
              const stars = songStars(r.hit, r.total)
              if (!view.line) {
                saveSongStars(view.song.id, stars)
                recordAccuracy('karaoke', (r.hit / r.total) * 100)
              }
              gameDone('karaoke')
              playSuccess()
              setView({ kind: 'result', song: view.song, ...r, stars })
            }}
          />
        )}
      </MicGate>
    )
  else
    body = (
      <div className="center-col">
        <Confetti />
        <Bubble>{T.common.finished}</Bubble>
        <Bird mood="happy" size={120} />
        <Stars count={view.stars} size={48} />
        <p>{T.karaoke.result(view.hit, view.total)}</p>
        <BigButton color="pink" onClick={() => setView({ kind: 'setup', song: view.song })}>
          {T.common.again}
        </BigButton>
        <BigButton color="white" small onClick={() => setView({ kind: 'list' })}>
          {T.common.back}
        </BigButton>
      </div>
    )

  return (
    <Screen title={`${T.games.karaoke.emoji} ${T.games.karaoke.name}`} onBack={back} instructions={T.karaoke.intro}>
      {body}
    </Screen>
  )
}
