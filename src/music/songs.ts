// Songs for karaoke. Times are in seconds from the start of the song.
//
// The built-in songs use old folk/classical melodies that are in the public
// domain, with new, original Hebrew words written for this app.

import type { Range } from './exercises'

export interface SongNote {
  t: number
  d: number
  midi: number
  /** Syllable sung on this note (built-in songs). */
  syl?: string
  /** True when the next syllable belongs to the same word. */
  joinNext?: boolean
}

export interface SongLine {
  t: number
  end: number
  text: string
}

export interface Song {
  id: string
  title: string
  emoji: string
  notes: SongNote[]
  lines: SongLine[]
  builtin?: boolean
  /** Semitones to move the melody up (+) or down (−). */
  transpose?: number
  createdAt?: number
}

const LETTER: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }

/** "C4" → 60, "F#4" → 66, "Bb3" → 58 */
export function parseNoteName(name: string): number {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name)
  if (!m) throw new Error(`bad note ${name}`)
  const acc = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0
  return 12 * (Number(m[3]) + 1) + LETTER[m[1]] + acc
}

interface LineDef {
  /** Notes separated by spaces, each "C4" or "C4:2" (beats). "R:1" is a rest. */
  notes: string
  /** Syllables: spaces between words, "-" between syllables of one word. */
  words: string
}

interface SongDef {
  id: string
  title: string
  emoji: string
  bpm: number
  lines: LineDef[]
}

const LEAD_IN = 2 // seconds before the first note

export function buildSong(def: SongDef): Song {
  const beat = 60 / def.bpm
  let t = LEAD_IN
  const notes: SongNote[] = []
  const lines: SongLine[] = []
  for (const line of def.lines) {
    const syllables: { syl: string; joinNext: boolean }[] = []
    for (const word of line.words.trim().split(/\s+/)) {
      const parts = word.split('-')
      parts.forEach((p, i) => syllables.push({ syl: p, joinNext: i < parts.length - 1 }))
    }
    const start = t
    let s = 0
    for (const tok of line.notes.trim().split(/\s+/)) {
      const [name, beats = '1'] = tok.split(':')
      const d = Number(beats) * beat
      if (name !== 'R') {
        const syl = syllables[s++]
        notes.push({ t, d: d * 0.92, midi: parseNoteName(name), syl: syl?.syl, joinNext: syl?.joinNext })
      }
      t += d
    }
    if (s !== syllables.length) throw new Error(`${def.id}: ${s} notes but ${syllables.length} syllables in "${line.words}"`)
    lines.push({ t: start, end: t, text: line.words.replace(/-/g, '') })
  }
  return { id: def.id, title: def.title, emoji: def.emoji, notes, lines, builtin: true }
}

const DEFS: SongDef[] = [
  {
    // Melody: "Ah! vous dirai-je, maman" (18th-century French folk tune)
    id: 'tsipi-sings-here',
    title: 'צִיפִּי שָׁרָה כָּאן',
    emoji: '⭐',
    bpm: 92,
    lines: [
      { notes: 'C4 C4 G4 G4 A4 A4 G4:2', words: 'צִי-פִּי צִי-פִּי שָׁ-רָה כָּאן' },
      { notes: 'F4 F4 E4 E4 D4 D4 C4:2', words: 'עַל הָ-עֵץ וְ-עַל הַ-גַּג' },
      { notes: 'G4 G4 F4 F4 E4 E4 D4:2', words: 'לָה לָה לָה וְ-עוֹד פַּ-עַם' },
      { notes: 'G4 G4 F4 F4 E4 E4 D4:2', words: 'שָׁ-רָה שִׁיר לְ-כָל הָ-עָם' },
      { notes: 'C4 C4 G4 G4 A4 A4 G4:2', words: 'צִי-פִּי צִי-פִּי שָׁ-רָה כָּאן' },
      { notes: 'F4 F4 E4 E4 D4 D4 C4:2', words: 'שִׁי-רִי אִ-תָּהּ, שִׁי-רִי כָּאן' },
    ],
  },
  {
    // Melody: "Frère Jacques" (18th-century French round)
    id: 'tsipi-wakes-up',
    title: 'צִיפִּי קָמָה',
    emoji: '☀️',
    bpm: 100,
    lines: [
      { notes: 'C4 D4 E4 C4', words: 'צִי-פִּי קָ-מָה' },
      { notes: 'C4 D4 E4 C4', words: 'צִי-פִּי קָ-מָה' },
      { notes: 'E4 F4 G4:2', words: 'בַּ-בֹּ-קֶר' },
      { notes: 'E4 F4 G4:2', words: 'בַּ-בֹּ-קֶר' },
      { notes: 'G4:0.5 A4:0.5 G4:0.5 F4:0.5 E4 C4', words: 'שָׁ-רָה שִׁיר לַ-שֶּׁ-מֶשׁ' },
      { notes: 'G4:0.5 A4:0.5 G4:0.5 F4:0.5 E4 C4', words: 'שָׁ-רָה שִׁיר לְ-כֻ-לָּם' },
      { notes: 'C4 G3 C4:2', words: 'לָה לָה לָה' },
      { notes: 'C4 G3 C4:2', words: 'לָה לָה לָה' },
    ],
  },
  {
    // Melody: "Hänschen klein" (19th-century German folk song)
    id: 'good-morning-tsipi',
    title: 'בּוֹקֶר טוֹב צִיפִּי',
    emoji: '🌤️',
    bpm: 104,
    lines: [
      { notes: 'G4 E4 E4:2 F4 D4 D4:2', words: 'בּוֹ-קֶר טוֹב יוֹם יָ-פֶה' },
      { notes: 'C4 D4 E4 F4 G4 G4 G4:2', words: 'צִי-פִּי שָׁ-רָה לָה לָה לָה' },
      { notes: 'G4 E4 E4:2 F4 D4 D4:2', words: 'בּוֹ-קֶר טוֹב יוֹם יָ-פֶה' },
      { notes: 'C4 E4 G4 G4 C4:4', words: 'כָּל הָ-עוֹ-לָם שָׁר' },
      { notes: 'D4 D4 D4 D4 D4 E4 F4:2', words: 'עוֹ-לָה עוֹ-לָה עַד הַ-גַּג' },
      { notes: 'E4 E4 E4 E4 E4 F4 G4:2', words: 'יוֹ-רֶ-דֶת שׁוּב אֶל הַ-גַּן' },
      { notes: 'G4 E4 E4:2 F4 D4 D4:2', words: 'בּוֹ-קֶר טוֹב יוֹם יָ-פֶה' },
      { notes: 'C4 E4 G4 G4 C4:4', words: 'כָּל הָ-עוֹ-לָם שָׁר' },
    ],
  },
  {
    // Melody: "Alle meine Entchen" (German folk song)
    id: 'rain-is-coming',
    title: 'גֶּשֶׁם בָּא',
    emoji: '🌧️',
    bpm: 96,
    lines: [
      { notes: 'C4 D4 E4 F4 G4:2 G4:2', words: 'הִ-נֵּה בָּא הַ-גֶּ-שֶׁם' },
      { notes: 'A4 A4 A4 A4 G4:4', words: 'טִיף טִיף טִיף טִיף טַף' },
      { notes: 'A4 A4 A4 A4 G4:4', words: 'טִיף טִיף טִיף טִיף טַף' },
      { notes: 'F4 F4 F4 F4 E4:2 E4:2', words: 'צִי-פִּי לַ-קֵּן עָ-פָה' },
      { notes: 'D4 D4 D4 D4 C4:4', words: 'שָׁם חַם וְ-נָ-עִים' },
    ],
  },
  {
    // Melody: "Ode to Joy" (Beethoven, 1824)
    id: 'beautiful-day',
    title: 'יוֹם יָפֶה',
    emoji: '🌈',
    bpm: 100,
    lines: [
      { notes: 'E4 E4 F4 G4 G4 F4 E4 D4', words: 'הַ-יּוֹם יוֹם יָ-פֶה הַ-שֶּׁ-מֶשׁ' },
      { notes: 'C4 C4 D4 E4 E4:1.5 D4:0.5 D4:2', words: 'זוֹ-רַ-חַת לָה לָה לָה לָה' },
      { notes: 'E4 E4 F4 G4 G4 F4 E4 D4', words: 'צִי-פִּי שָׁ-רָה וְ-גַם אֲ-נִי' },
      { notes: 'C4 C4 D4 E4 D4:1.5 C4:0.5 C4:2', words: 'שָׁ-רָה אִ-תָּהּ לָה לָה לָה' },
    ],
  },
]

export const BUILTIN_SONGS: Song[] = DEFS.map(buildSong)

/** Semitones that move a song into the middle of her range. */
export function fitTranspose(song: Song, range: Range): number {
  if (!song.notes.length) return 0
  const pitches = song.notes.map((n) => n.midi)
  const lo = Math.min(...pitches)
  const hi = Math.max(...pitches)
  let shift = Math.round((range.low + range.high) / 2 - (lo + hi) / 2)
  if (hi + shift > range.high + 1) shift = range.high + 1 - hi
  if (lo + shift < range.low - 1) shift = range.low - 1 - lo
  return shift
}

/** A copy of the song moved by some semitones and slowed down (tempo 0.7 = slower). */
export function prepareSong(song: Song, shift: number, tempo: number): Song {
  const k = 1 / tempo
  return {
    ...song,
    notes: song.notes.map((n) => ({ ...n, t: n.t * k, d: n.d * k, midi: n.midi + shift })),
    lines: song.lines.map((l) => ({ ...l, t: l.t * k, end: l.end * k })),
  }
}

/**
 * Turns a recorded pitch line (one reading per frame) into notes.
 * Used when a parent sings the melody of a new song.
 */
export function segmentNotes(samples: { t: number; midi: number | null }[]): SongNote[] {
  const notes: SongNote[] = []
  let group: { t: number; midi: number }[] = []
  const median = (g: { midi: number }[]) => {
    const s = g.map((x) => x.midi).sort((a, b) => a - b)
    return s[Math.floor(s.length / 2)]
  }
  const flush = (endT: number) => {
    if (group.length && endT - group[0].t >= 0.1) {
      notes.push({ t: group[0].t, d: endT - group[0].t, midi: Math.round(median(group)) })
    }
    group = []
  }
  let away = 0 // frames that do not fit the current note
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i]
    if (s.midi === null) {
      if (group.length) {
        away++
        if (away > 4) {
          flush(samples[i - away + 1].t)
          away = 0
        }
      }
      continue
    }
    if (!group.length) {
      group.push({ t: s.t, midi: s.midi })
      away = 0
      continue
    }
    if (Math.abs(s.midi - median(group)) <= 0.6) {
      group.push({ t: s.t, midi: s.midi })
      away = 0
    } else {
      away++
      if (away > 3) {
        const start = samples[i - away + 1]
        flush(start.t)
        // start the new note from the frames that did not fit
        for (let j = i - away + 1; j <= i; j++) {
          const m = samples[j].midi
          if (m !== null) group.push({ t: samples[j].t, midi: m })
        }
        away = 0
      }
    }
  }
  if (group.length) flush(samples[samples.length - 1].t)
  // Merge neighbours on the same note with a tiny gap between them.
  const merged: SongNote[] = []
  for (const n of notes) {
    const prev = merged[merged.length - 1]
    if (prev && prev.midi === n.midi && n.t - (prev.t + prev.d) < 0.08) prev.d = n.t + n.d - prev.t
    else merged.push({ ...n })
  }
  return merged
}
