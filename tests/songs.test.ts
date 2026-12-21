import { describe, expect, it } from 'vitest'
import { BUILTIN_SONGS, fitTranspose, parseNoteName, prepareSong, segmentNotes } from '../src/music/songs'
import { foldOctave } from '../src/components/Lane'
import { buildLines } from '../src/screens/SongEditor'
import { sirenCurve, sirenStars } from '../src/games/Siren'
import { songStars } from '../src/games/Karaoke'
import { BADGES } from '../src/progress/badges'
import { freshProgress } from '../src/progress/store'

describe('built-in songs', () => {
  it('every note has a syllable and lines are in order', () => {
    expect(BUILTIN_SONGS.length).toBeGreaterThanOrEqual(5)
    for (const s of BUILTIN_SONGS) {
      expect(s.notes.every((n) => n.syl)).toBe(true)
      for (let i = 1; i < s.lines.length; i++) expect(s.lines[i].t).toBeCloseTo(s.lines[i - 1].end)
    }
  })
  it('parses note names', () => {
    expect(parseNoteName('C4')).toBe(60)
    expect(parseNoteName('F#4')).toBe(66)
    expect(parseNoteName('Bb3')).toBe(58)
  })
  it('fits each song inside her range', () => {
    const range = { low: 57, high: 74 }
    for (const s of BUILTIN_SONGS) {
      const k = fitTranspose(s, range)
      const moved = s.notes.map((n) => n.midi + k)
      expect(Math.min(...moved)).toBeGreaterThanOrEqual(range.low - 1)
      expect(Math.max(...moved)).toBeLessThanOrEqual(range.high + 1)
    }
  })
  it('slows a song down', () => {
    const s = prepareSong(BUILTIN_SONGS[0], 2, 0.5)
    expect(s.notes[1].t).toBeCloseTo(BUILTIN_SONGS[0].notes[1].t * 2)
    expect(s.notes[0].midi).toBe(BUILTIN_SONGS[0].notes[0].midi + 2)
  })
})

describe('turning a sung melody into notes', () => {
  // 60 frames a second: 0.5 s of C, a short silence, 0.5 s of E with wobble, then G.
  const frames: { t: number; midi: number | null }[] = []
  let t = 0
  const add = (secs: number, f: (i: number) => number | null) => {
    for (let i = 0; i < secs * 60; i++, t += 1 / 60) frames.push({ t, midi: f(i) })
  }
  add(0.5, () => 60.1)
  add(0.15, () => null)
  add(0.5, (i) => 64 + Math.sin(i) * 0.2)
  add(0.6, (i) => (i === 10 ? 79 : 67)) // one glitch frame
  it('finds three notes', () => {
    const notes = segmentNotes(frames)
    expect(notes.map((n) => n.midi)).toEqual([60, 64, 67])
    expect(notes[0].d).toBeGreaterThan(0.4)
  })
  it('builds lines from taps', () => {
    const notes = segmentNotes(frames)
    const lines = buildLines(['שורה א', 'שורה ב'], [0, 0.6], notes)
    expect(lines).toHaveLength(2)
    expect(lines[0].end).toBeCloseTo(0.6)
    expect(lines[1].text).toBe('שורה ב')
    expect(buildLines(['אחת', 'שתיים'], [], notes)).toHaveLength(1)
  })
})

describe('karaoke and siren helpers', () => {
  it('folds octaves', () => {
    expect(foldOctave(48, 60)).toBe(60)
    expect(foldOctave(73, 60)).toBe(61)
    expect(foldOctave(55, 60)).toBe(55)
  })
  it('gives stars', () => {
    expect(songStars(9, 10)).toBe(3)
    expect(songStars(6, 10)).toBe(2)
    expect(songStars(0, 10)).toBe(1)
    expect(sirenStars(70)).toBe(3)
  })
  it('siren line stays in her range', () => {
    const range = { low: 57, high: 74 }
    for (let level = 1; level <= 3; level++) {
      const { curve, end } = sirenCurve(range, level)
      for (let tt = 0; tt <= end; tt += 0.1) {
        const m = curve(tt)!
        expect(m).toBeGreaterThanOrEqual(range.low)
        expect(m).toBeLessThanOrEqual(range.high)
      }
    }
  })
})

describe('badges', () => {
  it('none at the start, some after progress', () => {
    const p = freshProgress()
    expect(BADGES.filter((b) => b.earned(p))).toHaveLength(0)
    p.balloon.best = 11
    p.karaoke = { a: 3 }
    expect(BADGES.filter((b) => b.earned(p)).map((b) => b.id).sort()).toEqual(['breath-10', 'first-song', 'star-singer'])
  })
})
