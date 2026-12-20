// Turns the jumpy per-frame pitch readings into a steady line.
// 1. A short median filter throws away single-frame glitches (octave jumps).
// 2. An exponential moving average smooths small wobbles.
// 3. A real jump (a new note) that persists is followed quickly instead of slowly.

export class PitchSmoother {
  private recent: number[] = []
  private value: number | null = null
  private silentFrames = 0

  constructor(
    private readonly windowSize = 5,
    private readonly alpha = 0.35,
    private readonly snapSemitones = 1.5,
  ) {}

  /** Feed a raw MIDI reading, or null when there is no clear pitch. */
  push(raw: number | null): number | null {
    if (raw === null) {
      this.silentFrames++
      // A few silent frames are tolerated, so a short breath does not drop the line.
      if (this.silentFrames > 6) this.reset()
      return this.silentFrames > 3 ? null : this.value
    }
    this.silentFrames = 0
    this.recent.push(raw)
    if (this.recent.length > this.windowSize) this.recent.shift()
    const sorted = [...this.recent].sort((a, b) => a - b)
    const median = sorted[Math.floor(sorted.length / 2)]
    if (this.value === null || Math.abs(median - this.value) > this.snapSemitones) {
      this.value = median
    } else {
      this.value = this.value + this.alpha * (median - this.value)
    }
    return this.value
  }

  reset(): void {
    this.recent = []
    this.value = null
  }
}
