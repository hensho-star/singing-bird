// Picks notes for the exercises, always inside her comfortable range.
import { diatonicNotes, randomItem } from './notes'

export interface Range {
  low: number
  high: number
}

/** Notes for the echo game. Level 1 stays near the middle of her range. */
export function echoPool(range: Range, level: number): number[] {
  const inner = diatonicNotes(range.low + 1, range.high - 1)
  if (level === 1) {
    const mid = (range.low + range.high) / 2
    const near = inner.filter((n) => Math.abs(n - mid) <= 3.5)
    if (near.length >= 3) return near
  }
  return inner.length >= 3 ? inner : diatonicNotes(range.low, range.high)
}

export function echoSequenceLength(level: number): number {
  return level <= 2 ? 1 : level === 3 ? 2 : 3
}

/** One target: 1–3 notes, each step at most 4 semitones, no note repeated in a row. */
export function makeEchoTarget(range: Range, level: number, previous?: number): number[] {
  const pool = echoPool(range, level)
  const len = echoSequenceLength(level)
  const notes: number[] = []
  let last = previous
  for (let i = 0; i < len; i++) {
    const options = pool.filter((n) => n !== last && (i === 0 || Math.abs(n - (last as number)) <= 4))
    const n = randomItem(options.length ? options : pool)
    notes.push(n)
    last = n
  }
  return notes
}

/** Semitone distance between the two notes in each "Which is higher?" level. */
export const EAR_INTERVALS = [12, 7, 4, 2, 1]

/** Two notes for the listening game, inside her range when possible. */
export function makeEarPair(range: Range, level: number): { first: number; second: number; higher: 1 | 2 } {
  const gap = EAR_INTERVALS[Math.min(EAR_INTERVALS.length - 1, level - 1)]
  const lo = range.low
  const hi = Math.max(range.high - gap, lo)
  const base = lo + Math.floor(Math.random() * (hi - lo + 1))
  const up = Math.random() < 0.5
  return up ? { first: base, second: base + gap, higher: 2 } : { first: base + gap, second: base, higher: 1 }
}

/** Stars from successes in a round: all = 3, more than half = 2, otherwise 1 for trying. */
export function roundStars(successes: number, total: number): number {
  if (successes >= total) return 3
  if (successes >= Math.ceil(total * 0.6)) return 2
  return 1
}

/** Turns the two measured notes into a safe, comfortable range. */
export function rangeFromMeasurements(low: number, high: number): Range {
  let lo = Math.round(Math.min(low, high))
  let hi = Math.round(Math.max(low, high))
  lo = Math.max(43, Math.min(lo, 79))
  hi = Math.min(86, Math.max(hi, 50))
  // At least 7 semitones, so the games have room.
  while (hi - lo < 7) {
    if (lo > 43) lo--
    if (hi - lo < 7 && hi < 86) hi++
  }
  return { low: lo, high: hi }
}
