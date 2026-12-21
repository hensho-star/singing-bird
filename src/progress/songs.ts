// Songs the family added ("השירים שלי"). Kept only on this phone.
// Only the notes (numbers) and the words are saved, never a recording.
import { useSyncExternalStore } from 'react'
import type { Song } from '../music/songs'

const KEY = 'singing-bird-songs'
const listeners = new Set<() => void>()

function load(): Song[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as Song[]
  } catch {
    return []
  }
}

let songs: Song[] = typeof localStorage === 'undefined' ? [] : load()

function save(next: Song[]): void {
  songs = next
  try {
    localStorage.setItem(KEY, JSON.stringify(songs))
  } catch {
    /* storage full */
  }
  listeners.forEach((l) => l())
}

export function getMySongs(): Song[] {
  return songs
}

export function saveSong(song: Song): void {
  const exists = songs.some((s) => s.id === song.id)
  save(exists ? songs.map((s) => (s.id === song.id ? song : s)) : [...songs, song])
}

export function deleteSong(id: string): void {
  save(songs.filter((s) => s.id !== id))
}

export function useMySongs(): Song[] {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => songs,
  )
}
