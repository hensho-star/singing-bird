import { useEffect, useMemo, type ReactNode } from 'react'
import { T } from '../texts'
import { speak, stopSpeaking } from '../audio/speech'
import { playPop } from '../audio/synth'
import { useProgress } from '../progress/store'

export function Screen({
  title,
  onBack,
  children,
  instructions,
  className = '',
}: {
  title?: string
  onBack?: () => void
  children: ReactNode
  /** Text read aloud when the speaker button is pressed. */
  instructions?: string
  className?: string
}) {
  const voiceOn = useProgress().settings.voice
  return (
    <div className={`screen ${className}`}>
      {(title || onBack) && (
        <header className="topbar">
          {onBack ? (
            <button
              className="icon-btn"
              aria-label={T.common.back}
              onClick={() => {
                stopSpeaking()
                onBack()
              }}
            >
              ➡️
            </button>
          ) : (
            <span className="icon-spacer" />
          )}
          <h1 className="topbar__title">{title}</h1>
          {instructions && voiceOn ? (
            <button className="icon-btn" aria-label={T.common.hear} onClick={() => speak(instructions)}>
              🔊
            </button>
          ) : (
            <span className="icon-spacer" />
          )}
        </header>
      )}
      <main className="screen__body">{children}</main>
    </div>
  )
}

export function BigButton({
  children,
  onClick,
  color = 'pink',
  disabled,
  small,
}: {
  children: ReactNode
  onClick?: () => void
  color?: 'pink' | 'blue' | 'green' | 'orange' | 'purple' | 'white'
  disabled?: boolean
  small?: boolean
}) {
  return (
    <button
      className={`big-btn big-btn--${color} ${small ? 'big-btn--small' : ''}`}
      disabled={disabled}
      onClick={() => {
        playPop()
        onClick?.()
      }}
    >
      {children}
    </button>
  )
}

export function Stars({ count, max = 3, size = 28 }: { count: number; max?: number; size?: number }) {
  return (
    <span className="stars" aria-label={`${count} מתוך ${max} כוכבים`} style={{ fontSize: size }}>
      {Array.from({ length: max }, (_, i) => (
        <span key={i} className={i < count ? 'star star--on' : 'star'}>
          ★
        </span>
      ))}
    </span>
  )
}

/** A short burst of colourful stars. Skipped when the phone asks for reduced motion. */
export function Confetti() {
  const pieces = useMemo(
    () =>
      Array.from({ length: 18 }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 0.4,
        color: ['#ff6b9d', '#ffd43b', '#4dabf7', '#69db7c', '#b197fc'][i % 5],
        char: ['★', '●', '♪', '♥'][i % 4],
      })),
    [],
  )
  return (
    <div className="confetti" aria-hidden>
      {pieces.map((p, i) => (
        <span key={i} style={{ left: `${p.left}%`, animationDelay: `${p.delay}s`, color: p.color }}>
          {p.char}
        </span>
      ))}
    </div>
  )
}

/** Speaks the text once when it appears (if voice instructions are on). */
export function useSpeakOnce(text: string | null, deps: unknown[] = []): void {
  useEffect(() => {
    if (text) speak(text)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, ...deps])
}

export function LevelPicker({
  levels,
  unlocked,
  stars,
  name,
  onPick,
}: {
  levels: number
  unlocked: number
  stars: Record<number, number>
  name: (n: number) => string
  onPick: (n: number) => void
}) {
  return (
    <div className="levels">
      {Array.from({ length: levels }, (_, i) => i + 1).map((n) => {
        const open = n <= unlocked
        return (
          <button
            key={n}
            className={`level ${open ? '' : 'level--locked'}`}
            disabled={!open}
            onClick={() => {
              playPop()
              onPick(n)
            }}
          >
            <span className="level__num">{open ? n : '🔒'}</span>
            <span className="level__name">{name(n)}</span>
            <Stars count={stars[n] ?? 0} size={20} />
          </button>
        )
      })}
    </div>
  )
}

export function ProgressDots({ total, done, current }: { total: number; done: number; current?: number }) {
  return (
    <div className="dots" aria-label={`${done} מתוך ${total}`}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={`dot ${i < done ? 'dot--done' : ''} ${i === current ? 'dot--current' : ''}`} />
      ))}
    </div>
  )
}
