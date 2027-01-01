import type { ListeningStatsSummary } from '@shared/types/stats'
import type { Track } from '@shared/types/track'
import type { DatabaseAdapter } from '../database'
import { TracksRepository } from './tracks.repo'

export class StatsRepository {
  constructor(
    private readonly db: DatabaseAdapter,
    private readonly tracksRepo: TracksRepository
  ) {}

  recordPlay(trackId: string, durationPlayedMs: number, completed: boolean, skipped: boolean): void {
    this.db.run(
      `INSERT INTO listening_history (track_id, played_at, duration_played_ms, completed, skipped)
       VALUES (?, ?, ?, ?, ?)`,
      [trackId, Date.now(), Math.max(0, Math.round(durationPlayedMs)), completed ? 1 : 0, skipped ? 1 : 0]
    )
  }

  getSummary(): ListeningStatsSummary {
    const totals = this.db.queryOne<{ total_plays: number; total_ms: number }>(
      `SELECT COUNT(*) AS total_plays, COALESCE(SUM(duration_played_ms), 0) AS total_ms FROM listening_history`
    )

    const topTracks = this.db.query<{
      track_id: string
      title: string
      artist_name: string
      artwork_path: string | null
      play_count: number
    }>(
      `SELECT lh.track_id, t.title, t.artist_name, t.artwork_path, COUNT(*) AS play_count
       FROM listening_history lh
       JOIN tracks t ON t.id = lh.track_id
       GROUP BY lh.track_id
       ORDER BY play_count DESC
       LIMIT 10`
    )

    const topArtists = this.db.query<{ artist_name: string; play_count: number }>(
      `SELECT t.artist_name, COUNT(*) AS play_count
       FROM listening_history lh
       JOIN tracks t ON t.id = lh.track_id
       GROUP BY t.artist_name
       ORDER BY play_count DESC
       LIMIT 10`
    )

    const topGenres = this.db.query<{ genre: string; play_count: number }>(
      `SELECT t.genre, COUNT(*) AS play_count
       FROM listening_history lh
       JOIN tracks t ON t.id = lh.track_id
       GROUP BY t.genre
       ORDER BY play_count DESC
       LIMIT 10`
    )

    return {
      totalPlays: totals?.total_plays ?? 0,
      totalListeningMs: totals?.total_ms ?? 0,
      topTracks: topTracks.map((r) => ({
        trackId: r.track_id,
        title: r.title,
        artistName: r.artist_name,
        artworkPath: r.artwork_path,
        playCount: r.play_count
      })),
      topArtists: topArtists.map((r) => ({
        artistName: r.artist_name,
        playCount: r.play_count
      })),
      topGenres: topGenres.map((r) => ({
        genre: r.genre,
        playCount: r.play_count
      }))
    }
  }

  getRecentlyPlayed(limit = 20): Track[] {
    const rows = this.db.query<{ track_id: string }>(
      `SELECT track_id, MAX(played_at) AS last_played
       FROM listening_history
       GROUP BY track_id
       ORDER BY last_played DESC
       LIMIT ?`,
      [limit]
    )
    return this.tracksRepo.getTracksByIds(rows.map((r) => r.track_id))
  }

  getHistoryRows(limit = 200): Array<{ trackId: string; playedAt: number; durationPlayedMs: number; completed: boolean; skipped: boolean }> {
    const rows = this.db.query<{
      track_id: string
      played_at: number
      duration_played_ms: number
      completed: number
      skipped: number
    }>(
      `SELECT track_id, played_at, duration_played_ms, completed, skipped
       FROM listening_history
       ORDER BY played_at DESC
       LIMIT ?`,
      [limit]
    )
    return rows.map((r) => ({
      trackId: r.track_id,
      playedAt: r.played_at,
      durationPlayedMs: r.duration_played_ms,
      completed: r.completed === 1,
      skipped: r.skipped === 1
    }))
  }
}
