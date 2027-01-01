import { existsSync, readFileSync } from 'node:fs'
import { extname } from 'node:path'
import type { LyricsResult } from '@shared/types/lyrics'
import { parseLrc } from '@shared/utils/lrc'
import { LyricsRepository } from '../db/repositories/lyrics.repo'
import { TracksRepository } from '../db/repositories/tracks.repo'

interface LrcLibResponse {
  id: number
  trackName?: string
  artistName?: string
  albumName?: string
  duration?: number
  plainLyrics?: string
  syncedLyrics?: string
}

export class LyricsService {
  constructor(
    private readonly lyricsRepo: LyricsRepository,
    private readonly tracksRepo: TracksRepository
  ) {}

  async getForTrack(trackId: string): Promise<LyricsResult | null> {
    // 1. Check cache first
    const cached = this.lyricsRepo.get(trackId)
    if (cached) return cached

    const track = this.tracksRepo.getTrackById(trackId)
    if (!track) return null

    // 2. Check local .lrc sidecar file next to audio file
    if (track.filePath) {
      const lrcPath = track.filePath.slice(0, track.filePath.length - extname(track.filePath).length) + '.lrc'
      if (existsSync(lrcPath)) {
        const rawLrc = readFileSync(lrcPath, 'utf-8')
        const lines = parseLrc(rawLrc)
        const result: LyricsResult = {
          trackId,
          provider: 'local_lrc',
          isSynced: lines.length > 0,
          rawLrc,
          lines,
          fetchedAt: Date.now()
        }
        this.lyricsRepo.save(result)
        return result
      }
    }

    // 3. Query LRCLIB public API (best-effort, fails gracefully when offline)
    try {
      const params = new URLSearchParams({
        track_name: track.title,
        artist_name: track.artistName
      })
      if (track.albumTitle && track.albumTitle !== 'Unknown Album') {
        params.set('album_name', track.albumTitle)
      }
      if (track.durationMs > 0) {
        params.set('duration', String(Math.round(track.durationMs / 1000)))
      }

      const res = await fetch(`https://lrclib.net/api/get?${params.toString()}`, {
        headers: { 'User-Agent': 'Sposhify/1.0.0 (Desktop Music Player)' },
        signal: AbortSignal.timeout(6000)
      })
      if (!res.ok) return null
      const data = (await res.json()) as LrcLibResponse
      const raw = data.syncedLyrics || data.plainLyrics || ''
      if (!raw.trim()) return null

      const lines = data.syncedLyrics ? parseLrc(data.syncedLyrics) : []
      const result: LyricsResult = {
        trackId,
        provider: 'lrclib',
        isSynced: lines.length > 0,
        rawLrc: raw,
        lines,
        fetchedAt: Date.now()
      }
      this.lyricsRepo.save(result)
      return result
    } catch {
      return null
    }
  }

  importLocalLrc(trackId: string, lrcFilePath: string): LyricsResult | null {
    if (!existsSync(lrcFilePath)) return null
    const rawLrc = readFileSync(lrcFilePath, 'utf-8')
    const lines = parseLrc(rawLrc)
    const result: LyricsResult = {
      trackId,
      provider: 'local_lrc',
      isSynced: lines.length > 0,
      rawLrc,
      lines,
      fetchedAt: Date.now()
    }
    this.lyricsRepo.save(result)
    return result
  }

  async searchLyrics(query: string): Promise<Array<{ id: number; trackName: string; artistName: string; albumName: string; syncedLyrics?: string; plainLyrics?: string }>> {
    if (!query.trim()) return []
    try {
      const res = await fetch(`https://lrclib.net/api/search?q=${encodeURIComponent(query.trim())}`, {
        headers: { 'User-Agent': 'Sposhify/1.0.0 (Desktop Music Player)' },
        signal: AbortSignal.timeout(6000)
      })
      if (!res.ok) return []
      const items = (await res.json()) as LrcLibResponse[]
      return items.slice(0, 15).map((item) => ({
        id: item.id,
        trackName: item.trackName ?? '',
        artistName: item.artistName ?? '',
        albumName: item.albumName ?? '',
        syncedLyrics: item.syncedLyrics,
        plainLyrics: item.plainLyrics
      }))
    } catch {
      return []
    }
  }
}
