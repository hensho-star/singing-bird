import { describe, expect, it } from 'vitest'
import { centsOff, diatonicNotes, freqToMidi, letterName, midiToFreq, solfegeName } from '../src/music/notes'
import { PitchSmoother } from '../src/audio/smoothing'
import { echoPool, makeEarPair, makeEchoTarget, rangeFromMeasurements, roundStars } from '../src/music/exercises'
import { streak, todayKey } from '../src/progress/store'

describe('notes', () => {
  it('converts between frequency and MIDI', () => {
    expect(midiToFreq(69)).toBeCloseTo(440)
    expect(freqToMidi(261.63)).toBeCloseTo(60, 2)
    expect(centsOff(60.3, 60)).toBeCloseTo(30)
  })
  it('names notes', () => {
    expect(solfegeName(60)).toBe('דו')
    expect(solfegeName(57)).toBe('לה')
    expect(letterName(57)).toBe('A3')
    expect(letterName(74)).toBe('D5')
  })
  it('lists do-re-mi notes', () => {
    expect(diatonicNotes(60, 72)).toEqual([60, 62, 64, 65, 67, 69, 71, 72])
  })
})

describe('smoothing', () => {
  it('ignores a single octave glitch', () => {
    const s = new PitchSmoother()
    for (let i = 0; i < 6; i++) s.push(60)
    const v = s.push(72)
    expect(v).toBeCloseTo(60, 1)
  })
  it('follows a real change of note', () => {
    const s = new PitchSmoother()
    for (let i = 0; i < 6; i++) s.push(60)
    let v: number | null = null
    for (let i = 0; i < 4; i++) v = s.push(67)
    expect(v).toBeCloseTo(67, 1)
  })
  it('keeps the line through a very short gap, then lets go', () => {
    const s = new PitchSmoother()
    for (let i = 0; i < 6; i++) s.push(62)
    expect(s.push(null)).toBeCloseTo(62)
    for (let i = 0; i < 8; i++) s.push(null)
    expect(s.push(null)).toBeNull()
  })
})

describe('exercises stay inside her range', () => {
  const range = { low: 57, high: 74 }
  it('echo notes', () => {
    for (let level = 1; level <= 4; level++) {
      for (let i = 0; i < 50; i++) {
        const t = makeEchoTarget(range, level)
        expect(t.length).toBe(level <= 2 ? 1 : level === 3 ? 2 : 3)
        t.forEach((n) => expect(n >= range.low && n <= range.high).toBe(true))
        for (let j = 1; j < t.length; j++) expect(Math.abs(t[j] - t[j - 1])).toBeLessThanOrEqual(4)
      }
    }
  })
  it('level 1 stays near the middle', () => {
    echoPool(range, 1).forEach((n) => expect(Math.abs(n - 65.5)).toBeLessThanOrEqual(3.5))
  })
  it('ear pairs have the right distance', () => {
    const gaps = [12, 7, 4, 2, 1]
    gaps.forEach((gap, i) => {
      const p = makeEarPair(range, i + 1)
      expect(Math.abs(p.first - p.second)).toBe(gap)
      expect(p.higher === 1 ? p.first > p.second : p.second > p.first).toBe(true)
    })
  })
  it('stars are never zero for finishing a round', () => {
    expect(roundStars(0, 5)).toBe(1)
    expect(roundStars(3, 5)).toBe(2)
    expect(roundStars(5, 5)).toBe(3)
  })
})

describe('calibration', () => {
  it('keeps a normal measurement', () => {
    expect(rangeFromMeasurements(56.8, 73.2)).toEqual({ low: 57, high: 73 })
  })
  it('widens a too-small range', () => {
    const r = rangeFromMeasurements(62, 63)
    expect(r.high - r.low).toBeGreaterThanOrEqual(7)
  })
})

describe('streak', () => {
  it('counts consecutive days', () => {
    const today = new Date(2026, 11, 20)
    const d = (n: number) => todayKey(new Date(2026, 11, 20 - n))
    expect(streak([d(0), d(1), d(2)], today)).toBe(3)
    expect(streak([d(1), d(2)], today)).toBe(2)
    expect(streak([d(0), d(2)], today)).toBe(1)
    expect(streak([], today)).toBe(0)
  })
})
