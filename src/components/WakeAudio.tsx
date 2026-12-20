import { useEffect, useState } from 'react'
import { audioState, onAudioStateChange, unlockAudio } from '../audio/engine'
import { T } from '../texts'
import { Bird } from './Bird'

/**
 * iPhones sometimes put the sound to sleep (after the microphone starts or
 * stops, a phone call, leaving the app…). Only a touch can wake it, so this
 * layer asks for one touch whenever that happens during a game.
 */
export function WakeAudio({ active }: { active: boolean }) {
  const [asleep, setAsleep] = useState(false)

  useEffect(() => {
    if (!active) {
      setAsleep(false)
      return
    }
    let timer: ReturnType<typeof setTimeout> | undefined
    const check = () => {
      clearTimeout(timer)
      if (audioState() === 'running') setAsleep(false)
      // A short delay: the app often wakes the sound by itself right away.
      else timer = setTimeout(() => setAsleep(audioState() !== 'running'), 700)
    }
    check()
    const off = onAudioStateChange(check)
    const poll = setInterval(check, 2000)
    return () => {
      off()
      clearInterval(poll)
      clearTimeout(timer)
    }
  }, [active])

  if (!asleep) return null
  return (
    <button className="wake" onClick={() => unlockAudio()}>
      <Bird mood="listen" size={120} />
      <span className="wake__text">{T.common.tapToContinue}</span>
    </button>
  )
}
