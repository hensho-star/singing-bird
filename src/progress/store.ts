// Everything the app remembers, kept only on this phone (localStorage).
import { useSyncExternalStore } from 'react'

export type GameId = 'balloon' | 'echo' | 'ear' | 'siren' | 'karaoke'

export interface LevelProgress {
  /** Highest level that is open to play (1 = first). */
  unlocked: number
  /** Best stars (0–3) per level number. */
  stars: Record<number, number>
}

export interface AccuracyEntry {
  date: string
  game: GameId
  /** 0–100 */
  value: number
}

export interface Progress {
  version: 1
  welcomed: boolean
  range: { low: number; high: number } | null
  settings: { volume: number; voice: boolean; voiceChosen?: boolean }
  balloon: { best: number; stars: number }
  echo: LevelProgress
  ear: LevelProgress
  siren: LevelProgress
  /** Best stars per song id. */
  karaoke: Record<string, number>
  /** Badges she earned (ids). */
  badges: string[]
  /** Today's daily workout: which steps are done. */
  workout: { date: string; done: GameId[] }
  /** Local dates (YYYY-MM-DD) she practised on. */
  days: string[]
  accuracy: AccuracyEntry[]
}

const KEY = 'singing-bird-progress'

export function freshProgress(): Progress {
  return {
    version: 1,
    welcomed: false,
    range: null,
    settings: { volume: 0.8, voice: false },
    balloon: { best: 0, stars: 0 },
    echo: { unlocked: 1, stars: {} },
    ear: { unlocked: 1, stars: {} },
    siren: { unlocked: 1, stars: {} },
    karaoke: {},
    badges: [],
    workout: { date: '', done: [] },
    days: [],
    accuracy: [],
  }
}

function load(): Progress {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return freshProgress()
    const data = JSON.parse(raw) as Partial<Progress>
    const base = freshProgress()
    const settings = { ...base.settings, ...data.settings }
    // The phone's built-in Hebrew voice is not pleasant, so it is off unless a parent turned it on.
    if (!settings.voiceChosen) settings.voice = false
    return { ...base, ...data, settings }
  } catch {
    return freshProgress()
  }
}

let state: Progress = typeof localStorage === 'undefined' ? freshProgress() : load()
const listeners = new Set<() => void>()

export function getProgress(): Progress {
  return state
}

export function updateProgress(change: (p: Progress) => Progress): void {
  state = change(state)
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    /* storage full or private mode: keep going in memory */
  }
  listeners.forEach((l) => l())
}

export function resetProgress(): void {
  const keep = { welcomed: true, settings: state.settings }
  updateProgress(() => ({ ...freshProgress(), ...keep }))
}

export function useProgress(): Progress {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => state,
  )
}

export function todayKey(d = new Date()): string {
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

/** Marks today as a practice day. */
export function markPracticed(): void {
  const t = todayKey()
  if (state.days.includes(t)) return
  updateProgress((p) => ({ ...p, days: [...p.days, t].slice(-400) }))
}

/** How many days in a row she practised, ending today (or yesterday). */
export function streak(days: string[], today = new Date()): number {
  const set = new Set(days)
  const d = new Date(today)
  if (!set.has(todayKey(d))) d.setDate(d.getDate() - 1)
  let n = 0
  while (set.has(todayKey(d))) {
    n++
    d.setDate(d.getDate() - 1)
  }
  return n
}

/** Saves stars for a level and opens the next level when she earned 2+. */
export function saveLevel(game: 'echo' | 'ear' | 'siren', level: number, stars: number, maxLevel: number): boolean {
  let opened = false
  updateProgress((p) => {
    const lp = p[game]
    const best = Math.max(lp.stars[level] ?? 0, stars)
    let unlocked = lp.unlocked
    if (stars >= 2 && level === unlocked && unlocked < maxLevel) {
      unlocked++
      opened = true
    }
    return { ...p, [game]: { unlocked, stars: { ...lp.stars, [level]: best } } }
  })
  return opened
}

export function recordAccuracy(game: GameId, value: number): void {
  updateProgress((p) => ({
    ...p,
    accuracy: [...p.accuracy, { date: todayKey(), game, value: Math.round(value) }].slice(-300),
  }))
}

export function totalStars(p: Progress): number {
  const sum = (lp: LevelProgress) => Object.values(lp.stars).reduce((a, b) => a + b, 0)
  const songs = Object.values(p.karaoke ?? {}).reduce((a, b) => a + b, 0)
  return p.balloon.stars + sum(p.echo) + sum(p.ear) + sum(p.siren) + songs
}

const doneListeners = new Set<(g: GameId) => void>()

/** Called by every game when she finishes a round. */
export function gameDone(game: GameId): void {
  markPracticed()
  const t = todayKey()
  updateProgress((p) => {
    const w = p.workout.date === t ? p.workout : { date: t, done: [] }
    return w.done.includes(game) ? p : { ...p, workout: { date: t, done: [...w.done, game] } }
  })
  doneListeners.forEach((l) => l(game))
}

export function onGameDone(l: (g: GameId) => void): () => void {
  doneListeners.add(l)
  return () => doneListeners.delete(l)
}

export function saveSongStars(songId: string, stars: number): void {
  updateProgress((p) => ({ ...p, karaoke: { ...p.karaoke, [songId]: Math.max(p.karaoke[songId] ?? 0, stars) } }))
}

export function subscribeProgress(l: () => void): () => void {
  listeners.add(l)
  return () => listeners.delete(l)
}
