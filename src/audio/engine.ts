// One shared AudioContext and microphone for the whole app.
//
// iPhone (Safari) rules this file follows:
// - The AudioContext may only start after the user touches the screen, so
//   unlockAudio() is called from a touch handler (see main.tsx).
// - The microphone is asked for only when a game needs it, and released when
//   the game ends, so the phone's speaker goes back to normal volume.
//
// Privacy: the microphone sound is only analysed live, frame by frame, in this
// browser. Nothing is recorded, stored or sent anywhere.

let ctx: AudioContext | null = null
let masterGain: GainNode | null = null
let volume = 0.8

export function getContext(): AudioContext {
  if (!ctx) {
    const Ctor: typeof AudioContext =
      window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    ctx = new Ctor()
    masterGain = ctx.createGain()
    masterGain.gain.value = volume
    masterGain.connect(ctx.destination)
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

/** Call from inside a touch/click handler. Safe to call many times. */
export function unlockAudio(): void {
  const c = getContext()
  if (c.state !== 'running') void c.resume()
  // iOS 17+: tell Safari we play and record at the same time.
  const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession
  if (session && session.type !== 'play-and-record') {
    try {
      session.type = 'play-and-record'
    } catch {
      /* older Safari */
    }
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
  if (c.state !== 'running') await c.resume().catch(() => undefined)

  if (!active) {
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
      if (mine.users <= 0 && active === mine) {
        mine.source.disconnect()
        mine.stream.getTracks().forEach((t) => t.stop())
        active = null
      }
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
