// Badges she can earn. Checked every time progress changes.
import { getProgress, streak, subscribeProgress, totalStars, todayKey, updateProgress, type GameId, type Progress } from './store'

export interface Badge {
  id: string
  emoji: string
  name: string
  how: string
  earned: (p: Progress) => boolean
}

const songsWith = (p: Progress, stars: number) => Object.values(p.karaoke).filter((s) => s >= stars).length

export const WORKOUT_STEPS = (date = new Date()): GameId[] =>
  ['balloon', 'siren', 'echo', date.getDate() % 2 === 0 ? 'karaoke' : 'ear']

export function workoutDone(p: Progress): boolean {
  return p.workout.date === todayKey() && WORKOUT_STEPS().every((g) => p.workout.done.includes(g))
}

export const BADGES: Badge[] = [
  { id: 'first-song', emoji: '🎤', name: 'שיר ראשון', how: 'לשיר שיר שלם בקריוקי', earned: (p) => songsWith(p, 1) >= 1 },
  { id: 'star-singer', emoji: '🌟', name: 'כוכבת', how: '3 כוכבים בשיר', earned: (p) => songsWith(p, 3) >= 1 },
  { id: 'three-songs', emoji: '🎶', name: 'זמרת', how: '2 כוכבים או יותר ב־3 שירים', earned: (p) => songsWith(p, 2) >= 3 },
  { id: 'breath-10', emoji: '🎈', name: 'נשימה ארוכה', how: '"ססס" של 10 שניות', earned: (p) => p.balloon.best >= 10 },
  { id: 'breath-15', emoji: '🫧', name: 'ריאות של דולפין', how: '"ססס" של 15 שניות', earned: (p) => p.balloon.best >= 15 },
  { id: 'echo-master', emoji: '🦜', name: 'תוכי מקצועי', how: 'להגיע לשלב 4 במשחק ההד', earned: (p) => p.echo.unlocked >= 4 },
  { id: 'golden-ear', emoji: '👂', name: 'אוזן זהב', how: 'לעבור את שלב 5 באוזן קשבת', earned: (p) => (p.ear.stars[5] ?? 0) >= 1 },
  { id: 'siren-pro', emoji: '🎢', name: 'מלכת המגלשה', how: 'לסיים את שלב 3 בסירנה', earned: (p) => (p.siren.stars[3] ?? 0) >= 1 },
  { id: 'workout', emoji: '💪', name: 'אימון שלם', how: 'לסיים אימון יומי', earned: workoutDone },
  { id: 'streak-3', emoji: '🔥', name: '3 ימים ברצף', how: 'לאמן 3 ימים ברצף', earned: (p) => streak(p.days) >= 3 },
  { id: 'streak-7', emoji: '🏆', name: 'שבוע שלם', how: 'לאמן 7 ימים ברצף', earned: (p) => streak(p.days) >= 7 },
  { id: 'stars-50', emoji: '⭐', name: '50 כוכבים', how: 'לאסוף 50 כוכבים', earned: (p) => totalStars(p) >= 50 },
]

const badgeListeners = new Set<(b: Badge) => void>()

export function onBadge(l: (b: Badge) => void): () => void {
  badgeListeners.add(l)
  return () => badgeListeners.delete(l)
}

function check(): void {
  const p = getProgress()
  const fresh = BADGES.filter((b) => !p.badges.includes(b.id) && b.earned(p))
  if (!fresh.length) return
  updateProgress((q) => ({ ...q, badges: [...q.badges, ...fresh.map((b) => b.id)] }))
  fresh.forEach((b) => badgeListeners.forEach((l) => l(b)))
}

let started = false
export function startBadgeWatch(): void {
  if (started) return
  started = true
  subscribeProgress(() => queueMicrotask(check))
}
