import { describe, expect, it } from 'vitest'
import type { Track } from '@shared/types/track'
import {
  generatePersonalizedRecommendations,
  generateRadioQueue,
  suggestNextQueueTracks
} from '../src/renderer/src/engine/recommendations'

function makeTrack(id: string, artistName: string, genre: string, moodTags: string[], isFavorite = false): Track {
  return {
    id,
    title: `Track ${id}`,
    artistId: `art_${artistName}`,
    artistName,
    albumId: 'alb_1',
    albumTitle: 'Album 1',
    genre,
    moodTags,
    durationMs: 180000,
    trackNumber: 1,
    discNumber: 1,
    year: 2024,
    bpm: 120,
    energy: 0.7,
    bitrate: 320000,
    sampleRate: 44100,
    codec: 'MP3',
    filePath: `/music/${id}.mp3`,
    streamUrl: null,
    artworkPath: null,
    sourceType: 'local',
    downloadable: false,
    license: null,
    fileMtime: 1000,
    fileSize: 1000,
    createdAt: 1000,
    updatedAt: 1000,
    isFavorite
  }
}

describe('Local AI Recommendations & Radio Engine', () => {
  const catalog = [
    makeTrack('1', 'Artist A', 'Ambient', ['chill', 'focus'], true),
    makeTrack('2', 'Artist A', 'Ambient', ['sleep']),
    makeTrack('3', 'Artist B', 'Rock', ['energetic', 'workout']),
    makeTrack('4', 'Artist C', 'Lo-Fi', ['chill', 'focus'])
  ]

  it('ranks tracks matching mood and favorite history higher', () => {
    const recs = generatePersonalizedRecommendations(catalog, [], 'focus', 4)
    expect(recs[0]!.genre === 'Ambient' || recs[0]!.genre === 'Lo-Fi').toBe(true)
    expect(recs[recs.length - 1]!.id).toBe('3')
  })

  it('generates radio queue excluding the seed track', () => {
    const radio = generateRadioQueue(catalog[0]!, catalog, 10)
    expect(radio.some((t) => t.id === '1')).toBe(false)
    expect(radio).toHaveLength(3)
  })

  it('suggests next queue tracks not already in queue', () => {
    const suggestions = suggestNextQueueTracks(catalog[0]!, new Set(['1', '2']), catalog, 5)
    expect(suggestions.map((s) => s.id)).not.toContain('1')
    expect(suggestions.map((s) => s.id)).not.toContain('2')
  })
})
