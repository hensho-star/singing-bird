import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { micPermissionState, openMic, unlockAudio, type Mic, type MicError } from '../audio/engine'
import { T } from '../texts'
import { Bird, Bubble } from './Bird'
import { BigButton } from './ui'

type State = { kind: 'checking' } | { kind: 'ask' } | { kind: 'waiting' } | { kind: 'error'; error: MicError } | { kind: 'ready'; mic: Mic }

/**
 * Makes sure the microphone is on before showing a singing game.
 * Explains kindly what to do if permission was refused.
 */
export function MicGate({ children }: { children: (mic: Mic) => ReactNode }) {
  const [state, setState] = useState<State>({ kind: 'checking' })

  const start = useCallback(async () => {
    unlockAudio()
    setState({ kind: 'waiting' })
    try {
      const mic = await openMic()
      setState({ kind: 'ready', mic })
    } catch (e) {
      setState({ kind: 'error', error: (typeof e === 'string' ? e : 'other') as MicError })
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    micPermissionState().then((p) => {
      if (cancelled) return
      if (p === 'granted') void start()
      else setState({ kind: 'ask' })
    })
    return () => {
      cancelled = true
    }
  }, [start])

  // Release the microphone when leaving the game.
  useEffect(() => {
    if (state.kind !== 'ready') return
    return () => state.mic.stop()
  }, [state])

  if (state.kind === 'ready') return <>{children(state.mic)}</>

  if (state.kind === 'checking') return <div className="center-col" />

  if (state.kind === 'ask' || state.kind === 'waiting') {
    return (
      <div className="center-col">
        <Bubble>{T.mic.ask}</Bubble>
        <Bird mood="listen" />
        <BigButton color="green" onClick={start} disabled={state.kind === 'waiting'}>
          {state.kind === 'waiting' ? T.mic.waiting : `🎤 ${T.mic.askButton}`}
        </BigButton>
        <p className="hint">{T.mic.askHint}</p>
        <p className="hint">{T.privacy.short}</p>
      </div>
    )
  }

  const err = state.error
  return (
    <div className="center-col">
      <Bird mood="think" size={130} />
      {err === 'denied' ? (
        <div className="card">
          <h2>{T.mic.deniedTitle}</h2>
          <p>{T.mic.deniedBody}</p>
          <p className="small">📱 {T.mic.deniedIphone}</p>
          <p className="small">🤖 {T.mic.deniedAndroid}</p>
        </div>
      ) : (
        <div className="card">
          <p>{err === 'unsupported' ? T.mic.unsupported : err === 'no-device' ? T.mic.noDevice : T.mic.other}</p>
        </div>
      )}
      <BigButton color="blue" onClick={start}>
        {T.mic.tryAgain}
      </BigButton>
    </div>
  )
}
