// Musical helpers. Pitches are MIDI numbers: 60 = middle C (C4), 69 = A4 = 440 Hz.

export const A4 = 440

export function midiToFreq(midi: number): number {
  return A4 * Math.pow(2, (midi - 69) / 12)
}

/** Fractional MIDI number, e.g. 60.25 is a quarter of a semitone above C4. */
export function freqToMidi(freq: number): number {
  return 69 + 12 * Math.log2(freq / A4)
}

/** Distance in cents (100 per semitone). Positive = sung too high. */
export function centsOff(sungMidi: number, targetMidi: number): number {
  return (sungMidi - targetMidi) * 100
}

const SOLFEGE = ['דו', 'דו#', 'רה', 'רה#', 'מי', 'פה', 'פה#', 'סול', 'סול#', 'לה', 'לה#', 'סי']
const LETTERS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']

export function solfegeName(midi: number): string {
  return SOLFEGE[((Math.round(midi) % 12) + 12) % 12]
}

/** Letter name with octave, e.g. "A3". Shown in the parents area. */
export function letterName(midi: number): string {
  const m = Math.round(midi)
  return LETTERS[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1)
}

const MAJOR_STEPS = new Set([0, 2, 4, 5, 7, 9, 11])

/** The white-key notes (C major / do-re-mi) between low and high, inclusive. */
export function diatonicNotes(low: number, high: number): number[] {
  const out: number[] = []
  for (let m = Math.ceil(low); m <= Math.floor(high); m++) {
    if (MAJOR_STEPS.has(((m % 12) + 12) % 12)) out.push(m)
  }
  return out
}

/** Default comfortable range for an 8-year-old: A3 to D5. */
export const DEFAULT_RANGE = { low: 57, high: 74 }

export function randomItem<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)]
}
