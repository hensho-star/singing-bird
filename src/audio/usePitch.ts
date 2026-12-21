import { useEffect, useRef, useState } from 'react'
import { PitchDetector } from 'pitchy'
import type { Mic } from './engine'
import { freqToMidi } from '../music/notes'
import { PitchSmoother } from './smoothing'
import { isPlaying } from './synth'
import { isSpeaking } from './speech'

export interface PitchFrame {
  /** Smoothed pitch as a fractional MIDI number, or null when no clear note. */
  midi: number | null
  /** Loudness (RMS of the samples), roughly 0 … 0.5. */
  rms: number
  /** Loudness of the high sounds only (like "sss"), roughly 0 … 0.3. */
  hiRms: number
  /** Seconds since the previous frame. */
  dt: number
  /** True while she has been very loud for a little while. */
  loud: boolean
}

const MIN_CLARITY = 0.88
const MIN_RMS = 0.006
const MIN_FREQ = 80
const MAX_FREQ = 1100
export const LOUD_RMS = 0.32
const LOUD_SECONDS = 0.8

/**
 * Reads the microphone ~60 times a second and reports the sung pitch.
 * While the app itself is playing a note, the pitch is ignored so the
 * reference tone is not mistaken for her voice.
 */
export function usePitch(
  mic: Mic | null,
  onFrame?: (f: PitchFrame) => void,
  /** false = keep listening while the app plays (karaoke with headphones). */
  ignoreOwnSound = true,
): PitchFrame {
  const [frame, setFrame] = useState<PitchFrame>({ midi: null, rms: 0, hiRms: 0, dt: 0, loud: false })
  const cb = useRef(onFrame)
  cb.current = onFrame

  useEffect(() => {
    if (!mic) return
    const buf = new Float32Array(mic.analyser.fftSize)
    const detector = PitchDetector.forFloat32Array(buf.length)
    detector.minVolumeDecibels = -45
    const smoother = new PitchSmoother()
    let last = performance.now()
    let loudTime = 0
    let raf = 0

    const tick = () => {
      const now = performance.now()
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      mic.analyser.getFloatTimeDomainData(buf)
      let sum = 0
      let hiSum = 0
      for (let i = 0; i < buf.length; i++) {
        sum += buf[i] * buf[i]
        // The difference between neighbouring samples keeps mostly high sounds.
        if (i > 0) {
          const d = buf[i] - buf[i - 1]
          hiSum += d * d
        }
      }
      const rms = Math.sqrt(sum / buf.length)
      const hiRms = Math.sqrt(hiSum / buf.length)

      const busy = (ignoreOwnSound && isPlaying()) || isSpeaking()
      let raw: number | null = null
      if (rms > MIN_RMS && !busy) {
        const [freq, clarity] = detector.findPitch(buf, mic.sampleRate)
        if (clarity >= MIN_CLARITY && freq >= MIN_FREQ && freq <= MAX_FREQ) raw = freqToMidi(freq)
      }
      const midi = busy ? (smoother.reset(), null) : smoother.push(raw)

      loudTime = rms > LOUD_RMS ? loudTime + dt : Math.max(0, loudTime - dt * 0.5)
      const f: PitchFrame = { midi, rms, hiRms, dt, loud: loudTime > LOUD_SECONDS }
      cb.current?.(f)
      setFrame(f)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [mic, ignoreOwnSound])

  return frame
}
