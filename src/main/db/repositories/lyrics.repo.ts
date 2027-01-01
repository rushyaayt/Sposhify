import type { LyricsResult } from '@shared/types/lyrics'
import { parseLrc } from '@shared/utils/lrc'
import type { DatabaseAdapter } from '../database'

interface LyricsRow {
  track_id: string
  provider: 'local_lrc' | 'lrclib' | 'embedded'
  is_synced: number
  raw_lrc: string
  fetched_at: number
}

export class LyricsRepository {
  constructor(private readonly db: DatabaseAdapter) {}

  get(trackId: string): LyricsResult | null {
    const row = this.db.queryOne<LyricsRow>(
      `SELECT * FROM lyrics_cache WHERE track_id = ?`,
      [trackId]
    )
    if (!row) return null
    return {
      trackId: row.track_id,
      provider: row.provider,
      isSynced: row.is_synced === 1,
      rawLrc: row.raw_lrc,
      lines: row.is_synced === 1 ? parseLrc(row.raw_lrc) : [],
      fetchedAt: row.fetched_at
    }
  }

  save(result: LyricsResult): void {
    this.db.run(
      `INSERT OR REPLACE INTO lyrics_cache (track_id, provider, is_synced, raw_lrc, fetched_at)
       VALUES (?, ?, ?, ?, ?)`,
      [
        result.trackId,
        result.provider,
        result.isSynced ? 1 : 0,
        result.rawLrc,
        result.fetchedAt
      ]
    )
  }

  searchByLyricSnippet(snippet: string): string[] {
    const q = `%${snippet.trim()}%`
    const rows = this.db.query<{ track_id: string }>(
      `SELECT track_id FROM lyrics_cache WHERE raw_lrc LIKE ? LIMIT 30`,
      [q]
    )
    return rows.map((r) => r.track_id)
  }
}
