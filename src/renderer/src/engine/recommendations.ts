import { MOOD_DEFINITIONS } from '@shared/constants/moods'
import type { Track } from '@shared/types/track'

export interface PlayHistoryEntry {
  trackId: string
  playedAt: number
  durationPlayedMs: number
  completed: boolean
  skipped: boolean
}

function trackTokens(track: Track): Map<string, number> {
  const vec = new Map<string, number>()
  const add = (key: string, weight: number): void => {
    const k = key.trim().toLowerCase()
    if (!k) return
    vec.set(k, (vec.get(k) ?? 0) + weight)
  }

  add(`genre:${track.genre}`, 2.5)
  add(`artist:${track.artistName}`, 2.0)
  for (const mood of track.moodTags) {
    add(`mood:${mood}`, 1.8)
  }
  if (track.year) {
    add(`decade:${Math.floor(track.year / 10) * 10}`, 0.7)
  }
  return vec
}

export function cosineSimilarity(a: Map<string, number>, b: Map<string, number>): number {
  let dot = 0
  let normA = 0
  let normB = 0
  for (const [k, v] of a.entries()) {
    normA += v * v
    const bv = b.get(k)
    if (bv !== undefined) dot += v * bv
  }
  for (const v of b.values()) {
    normB += v * v
  }
  if (normA === 0 || normB === 0) return 0
  return dot / (Math.sqrt(normA) * Math.sqrt(normB))
}

export function generatePersonalizedRecommendations(
  tracks: Track[],
  history: PlayHistoryEntry[],
  selectedMoodId?: string,
  limit = 16
): Track[] {
  if (tracks.length === 0) return []

  const trackById = new Map(tracks.map((t) => [t.id, t]))
  const profile = new Map<string, number>()

  // Build user taste vector from listening history & favorites
  for (const item of history) {
    const t = trackById.get(item.trackId)
    if (!t) continue
    const weight = item.skipped ? -0.5 : item.completed ? 1.5 : 0.8
    const vec = trackTokens(t)
    for (const [k, v] of vec.entries()) {
      profile.set(k, (profile.get(k) ?? 0) + v * weight)
    }
  }

  for (const t of tracks) {
    if (t.isFavorite) {
      const vec = trackTokens(t)
      for (const [k, v] of vec.entries()) {
        profile.set(k, (profile.get(k) ?? 0) + v * 1.4)
      }
    }
  }

  if (selectedMoodId) {
    const mood = MOOD_DEFINITIONS.find((m) => m.id === selectedMoodId)
    if (mood) {
      profile.set(`mood:${mood.id}`, (profile.get(`mood:${mood.id}`) ?? 0) + 4.0)
      for (const g of mood.genres) {
        profile.set(`genre:${g.toLowerCase()}`, (profile.get(`genre:${g.toLowerCase()}`) ?? 0) + 3.0)
      }
    }
  }

  const scored = tracks.map((track) => {
    const vec = trackTokens(track)
    const sim = profile.size > 0 ? cosineSimilarity(profile, vec) : Math.random() * 0.5
    const favBonus = track.isFavorite ? 0.08 : 0
    return { track, score: sim + favBonus }
  })

  scored.sort((a, b) => b.score - a.score)
  return scored.slice(0, limit).map((s) => s.track)
}

export function generateRadioQueue(seedTrack: Track, catalog: Track[], limit = 25): Track[] {
  const seedVec = trackTokens(seedTrack)
  const candidates = catalog.filter((t) => t.id !== seedTrack.id)
  const scored = candidates.map((track) => ({
    track,
    score: cosineSimilarity(seedVec, trackTokens(track)) + Math.random() * 0.12
  }))
  scored.sort((a, b) => b.score - a.score)
  return scored.slice(0, limit).map((s) => s.track)
}

export function suggestNextQueueTracks(
  currentTrack: Track | null,
  alreadyQueuedIds: Set<string>,
  catalog: Track[],
  limit = 6
): Track[] {
  const pool = catalog.filter((t) => !alreadyQueuedIds.has(t.id))
  if (!currentTrack) return pool.slice(0, limit)
  const seedVec = trackTokens(currentTrack)
  return pool
    .map((track) => ({ track, score: cosineSimilarity(seedVec, trackTokens(track)) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.track)
}
