// A soft bell/piano-like tone built from a few overtones that fade out,
// passed through a gentle low-pass filter. No harsh pure sine wave.

import { getContext, getOutput } from './engine'
import { midiToFreq } from '../music/notes'

// Overtones: [frequency multiple, loudness, how fast it fades (seconds)]
const PARTIALS: [number, number, number][] = [
  [1, 1.0, 1.6],
  [2, 0.45, 0.9],
  [3, 0.18, 0.6],
  [4.01, 0.09, 0.4],
  [5.02, 0.04, 0.3],
]

// Wall-clock time (ms) until which our own sound may reach the mic.
// Wall clock, not AudioContext time: if iOS puts the sound to sleep, the
// AudioContext clock stops, and the mic must not be ignored forever.
let busyUntil = 0

/** True while the app is playing (plus a short tail), so the mic ignores it. */
export function isPlaying(): boolean {
  return performance.now() < busyUntil
}

/** Plays one note. Returns the number of seconds until it is finished. */
export function playNote(midi: number, duration = 1.2, when = 0, level = 0.5): number {
  const c = getContext()
  if (c.state !== 'running') void c.resume().catch(() => undefined)
  const out = getOutput()
  const t0 = c.currentTime + 0.03 + when
  const f = midiToFreq(midi)

  const filter = c.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = Math.min(9000, f * 7)
  filter.Q.value = 0.3
  const bus = c.createGain()
  bus.gain.value = level
  filter.connect(bus).connect(out)

  for (const [mult, amp, decay] of PARTIALS) {
    const osc = c.createOscillator()
    osc.type = 'sine'
    osc.frequency.value = f * mult
    const g = c.createGain()
    const peak = amp * 0.35
    g.gain.setValueAtTime(0, t0)
    g.gain.linearRampToValueAtTime(peak, t0 + 0.008)
    // Fades like a struck string, then a short release at the end.
    g.gain.setTargetAtTime(peak * 0.25, t0 + 0.01, decay * duration * 0.5)
    g.gain.setTargetAtTime(0, t0 + duration, 0.08)
    osc.connect(g).connect(filter)
    osc.start(t0)
    osc.stop(t0 + duration + 0.5)
  }
  busyUntil = Math.max(busyUntil, performance.now() + (0.03 + when + duration + 0.35) * 1000)
  return when + duration + 0.05
}

/** Plays notes one after another. Resolves when the last one has finished. */
export function playSequence(notes: number[], noteLength = 0.9, gap = 0.15): Promise<void> {
  let t = 0
  for (const n of notes) {
    playNote(n, noteLength, t)
    t += noteLength + gap
  }
  return wait(t + 0.35)
}

/** A happy little rising arpeggio for success. */
export function playSuccess(): void {
  ;[72, 76, 79, 84].forEach((m, i) => playNote(m, 0.5, i * 0.09, 0.25))
}

/** A soft "pop" for stars and buttons. */
export function playPop(): void {
  playNote(88, 0.18, 0, 0.15)
}

export function wait(seconds: number): Promise<void> {
  return new Promise((r) => setTimeout(r, seconds * 1000))
}
