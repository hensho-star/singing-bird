// One shared AudioContext and microphone for the whole app.
//
// iPhone (Safari) rules this file follows:
// - Sound may only start inside a touch. unlockAudio() runs on every touch
//   (see main.tsx) and plays a silent sound, which is what really "wakes" iOS.
// - iOS can put the sound to sleep again (for example when the microphone
//   starts or stops). The app watches for that and shows a "touch to continue"
//   layer, because only a touch can wake it.
// - Without a microphone the audio session is set to "playback", so the
//   notes are heard even when the phone's silent switch is on.
//
// Privacy: the microphone sound is only analysed live, frame by frame, in this
// browser. Nothing is recorded, stored or sent anywhere.

let ctx: AudioContext | null = null
let masterGain: GainNode | null = null
let volume = 0.8
const stateListeners = new Set<() => void>()

export function getContext(): AudioContext {
  if (!ctx) {
    const Ctor: typeof AudioContext =
      window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    ctx = new Ctor({ latencyHint: 'interactive' })
    masterGain = ctx.createGain()
    masterGain.gain.value = volume
    masterGain.connect(ctx.destination)
    ctx.addEventListener('statechange', () => stateListeners.forEach((l) => l()))
  }
  return ctx
}

export function getOutput(): GainNode {
  getContext()
  return masterGain!
}

export function setVolume(v: number): void {
  volume = v
  if (masterGain && ctx) masterGain.gain.setTargetAtTime(v, ctx.currentTime, 0.05)
}

/** 'running' when sound works; anything else means it needs a touch. */
export function audioState(): string {
  return ctx ? ctx.state : 'none'
}

export function onAudioStateChange(l: () => void): () => void {
  stateListeners.add(l)
  return () => stateListeners.delete(l)
}

type SessionType = 'auto' | 'playback' | 'play-and-record' | 'ambient'

function setSessionType(type: SessionType): void {
  const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession
  if (!session || session.type === type) return
  try {
    session.type = type
  } catch {
    /* not supported */
  }
}

export function sessionType(): string {
  return (navigator as unknown as { audioSession?: { type: string } }).audioSession?.type ?? '—'
}

/** Call from inside a touch/click handler. Safe to call many times. */
export function unlockAudio(): void {
  if (!active) setSessionType('playback')
  const c = getContext()
  if (c.state !== 'running') void c.resume().catch(() => undefined)
  // A tiny silent sound, played inside the touch, is what wakes iOS for real.
  try {
    const buffer = c.createBuffer(1, 1, c.sampleRate)
    const src = c.createBufferSource()
    src.buffer = buffer
    src.connect(c.destination)
    src.start(0)
  } catch {
    /* ignore */
  }
}

export type MicError = 'denied' | 'unsupported' | 'no-device' | 'other'

export interface Mic {
  analyser: AnalyserNode
  sampleRate: number
  stop: () => void
}

let active: { stream: MediaStream; source: MediaStreamAudioSourceNode; analyser: AnalyserNode; users: number } | null =
  null

export function micSupported(): boolean {
  return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) && window.isSecureContext
}

/** Opens the microphone (asking permission if needed). Throws a MicError string. */
export async function openMic(): Promise<Mic> {
  if (!micSupported()) throw 'unsupported' satisfies MicError
  const c = getContext()

  if (!active) {
    // Let Safari choose the record-and-play mode itself while recording.
    setSessionType('auto')
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          // Raw sound gives the most accurate pitch.
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      })
    } catch (e) {
      const name = (e as DOMException)?.name
      if (name === 'NotAllowedError' || name === 'SecurityError') throw 'denied' satisfies MicError
      if (name === 'NotFoundError' || name === 'OverconstrainedError') throw 'no-device' satisfies MicError
      throw 'other' satisfies MicError
    }
    const source = c.createMediaStreamSource(stream)
    const analyser = c.createAnalyser()
    analyser.fftSize = 2048
    analyser.smoothingTimeConstant = 0
    source.connect(analyser) // not connected to the speakers: no echo, no recording
    active = { stream, source, analyser, users: 0 }
    micGrantedThisSession = true
  }
  // Starting the microphone can put iOS sound to sleep: try to wake it.
  if (c.state !== 'running') await c.resume().catch(() => undefined)

  active.users++
  const mine = active
  let stopped = false
  return {
    analyser: mine.analyser,
    sampleRate: c.sampleRate,
    stop: () => {
      if (stopped) return
      stopped = true
      mine.users--
      // Wait a moment: the next game usually opens the microphone again
      // straight away, and keeping it avoids iOS switching modes twice.
      setTimeout(() => {
        if (mine.users <= 0 && active === mine) {
          mine.source.disconnect()
          mine.stream.getTracks().forEach((t) => t.stop())
          active = null
          setSessionType('playback')
        }
      }, 1500)
    },
  }
}

let micGrantedThisSession = false

/** 'granted' | 'denied' | 'prompt' — best guess without asking the user. */
export async function micPermissionState(): Promise<'granted' | 'denied' | 'prompt'> {
  if (micGrantedThisSession) return 'granted'
  try {
    const status = await navigator.permissions.query({ name: 'microphone' as PermissionName })
    return status.state
  } catch {
    return 'prompt'
  }
}
