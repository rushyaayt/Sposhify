import type { Track } from '@shared/types/track'
import type { DatabaseAdapter } from '../database'
import { TracksRepository } from './tracks.repo'

export class FavoritesRepository {
  constructor(
    private readonly db: DatabaseAdapter,
    private readonly tracksRepo: TracksRepository
  ) {}

  list(): Track[] {
    const rows = this.db.query<{ track_id: string }>(
      `SELECT track_id FROM favorites ORDER BY added_at DESC`
    )
    return this.tracksRepo.getTracksByIds(rows.map((r) => r.track_id))
  }

  isFavorite(trackId: string): boolean {
    const row = this.db.queryOne<{ track_id: string }>(
      `SELECT track_id FROM favorites WHERE track_id = ?`,
      [trackId]
    )
    return row !== null
  }

  toggle(trackId: string): boolean {
    if (this.isFavorite(trackId)) {
      this.db.run(`DELETE FROM favorites WHERE track_id = ?`, [trackId])
      return false
    }
    this.db.run(`INSERT OR REPLACE INTO favorites (track_id, added_at) VALUES (?, ?)`, [
      trackId,
      Date.now()
    ])
    return true
  }
}
