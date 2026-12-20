// Tsipi, the little bird who sings along. Drawn in code (SVG), an original character.

export type BirdMood = 'idle' | 'listen' | 'sing' | 'happy' | 'think'

interface Props {
  mood?: BirdMood
  /** How open the beak is, 0–1 (follows her voice). */
  open?: number
  size?: number
  className?: string
}

export function Bird({ mood = 'idle', open = 0, size = 160, className = '' }: Props) {
  const beakOpen = mood === 'sing' ? Math.max(0.25, open) : mood === 'happy' ? 0.5 : open
  const happyEyes = mood === 'happy'
  return (
    <svg
      viewBox="0 0 200 200"
      width={size}
      height={size}
      className={`bird bird--${mood} ${className}`}
      role="img"
      aria-label="ציפי הציפור"
    >
      <g className="bird__body">
        {/* tuft */}
        <path transform="translate(0 10)" d="M96 40 q-6 -18 6 -24 q-2 12 6 18 q4 -14 16 -12 q-10 8 -8 22 z" fill="#ff9f1c" />
        {/* feet */}
        <g stroke="#f08c00" strokeWidth="6" strokeLinecap="round">
          <path d="M82 172 v14 M74 188 h16" />
          <path d="M118 172 v14 M110 188 h16" />
        </g>
        {/* back wing (left on screen) */}
        <ellipse className="bird__wing bird__wing--l" cx="42" cy="118" rx="22" ry="34" fill="#ffb703" />
        <ellipse className="bird__wing bird__wing--r" cx="158" cy="118" rx="22" ry="34" fill="#ffb703" />
        {/* body */}
        <circle cx="100" cy="110" r="66" fill="#ffd43b" />
        <ellipse cx="100" cy="135" rx="40" ry="34" fill="#fff3bf" />
        {/* cheeks */}
        <circle cx="62" cy="112" r="10" fill="#ff8fab" opacity="0.6" />
        <circle cx="138" cy="112" r="10" fill="#ff8fab" opacity="0.6" />
        {/* eyes */}
        {happyEyes ? (
          <g stroke="#3d2c1e" strokeWidth="6" fill="none" strokeLinecap="round">
            <path d="M66 92 q10 -12 20 0" />
            <path d="M114 92 q10 -12 20 0" />
          </g>
        ) : (
          <g className="bird__eyes">
            <circle cx="76" cy="90" r="15" fill="#fff" />
            <circle cx="124" cy="90" r="15" fill="#fff" />
            <circle cx={mood === 'think' ? 80 : 78} cy={mood === 'listen' ? 88 : 92} r="8" fill="#3d2c1e" />
            <circle cx={mood === 'think' ? 128 : 126} cy={mood === 'listen' ? 88 : 92} r="8" fill="#3d2c1e" />
            <circle cx="81" cy="88" r="3" fill="#fff" />
            <circle cx="129" cy="88" r="3" fill="#fff" />
          </g>
        )}
        {/* beak: the lower half opens with her voice */}
        {beakOpen > 0.1 && <ellipse cx="100" cy={113 + beakOpen * 5} rx="8" ry={beakOpen * 5} fill="#c92a2a" />}
        <path
          d="M88 112 l12 10 l12 -10 q-12 6 -24 0 z"
          fill="#f76707"
          style={{ transform: `translateY(${beakOpen * 10}px)`, transition: 'transform 80ms linear' }}
        />
        <path d="M86 108 q14 -10 28 0 l-14 12 z" fill="#ff922b" />
      </g>
    </svg>
  )
}

export function Bubble({ children }: { children: React.ReactNode }) {
  return (
    <div className="bubble" role="status" aria-live="polite">
      {children}
    </div>
  )
}
