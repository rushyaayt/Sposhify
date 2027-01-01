import { randomUUID } from 'node:crypto'
import type { Playlist, PlaylistSourceOrigin, PlaylistWithTracks } from '@shared/types/playlist'
import type { DatabaseAdapter } from '../database'
import { TracksRepository } from './tracks.repo'

interface PlaylistRow {
  id: string
  name: string
  description: string
  cover_path: string | null
  source_origin: PlaylistSourceOrigin
  created_at: number
  updated_at: number
  track_count?: number
  total_duration_ms?: number
}

function mapPlaylistRow(row: PlaylistRow): Playlist {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    coverPath: row.cover_path,
    sourceOrigin: row.source_origin,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    trackCount: row.track_count ?? 0,
    totalDurationMs: row.total_duration_ms ?? 0
  }
}

export class PlaylistsRepository {
  constructor(
    private readonly db: DatabaseAdapter,
    private readonly tracksRepo: TracksRepository
  ) {}

  list(): Playlist[] {
    const rows = this.db.query<PlaylistRow>(
      `SELECT p.*,
        COUNT(pt.track_id) AS track_count,
        COALESCE(SUM(t.duration_ms), 0) AS total_duration_ms
       FROM playlists p
       LEFT JOIN playlist_tracks pt ON pt.playlist_id = p.id
       LEFT JOIN tracks t ON t.id = pt.track_id
       GROUP BY p.id
       ORDER BY p.updated_at DESC`
    )
    return rows.map(mapPlaylistRow)
  }

  getById(id: string): PlaylistWithTracks | null {
    const row = this.db.queryOne<PlaylistRow>(
      `SELECT p.*,
        COUNT(pt.track_id) AS track_count,
        COALESCE(SUM(t.duration_ms), 0) AS total_duration_ms
       FROM playlists p
       LEFT JOIN playlist_tracks pt ON pt.playlist_id = p.id
       LEFT JOIN tracks t ON t.id = pt.track_id
       WHERE p.id = ?
       GROUP BY p.id`,
      [id]
    )
    if (!row) return null

    const trackIdRows = this.db.query<{ track_id: string }>(
      `SELECT track_id FROM playlist_tracks WHERE playlist_id = ? ORDER BY position ASC`,
      [id]
    )
    const tracks = this.tracksRepo.getTracksByIds(trackIdRows.map((r) => r.track_id))
    return {
      ...mapPlaylistRow(row),
      tracks
    }
  }

  create(name: string, description = '', sourceOrigin: PlaylistSourceOrigin = 'user', coverPath: string | null = null): Playlist {
    const now = Date.now()
    const id = randomUUID()
    this.db.run(
      `INSERT INTO playlists (id, name, description, cover_path, source_origin, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [id, name, description, coverPath, sourceOrigin, now, now]
    )
    return {
      id,
      name,
      description,
      coverPath,
      sourceOrigin,
      createdAt: now,
      updatedAt: now,
      trackCount: 0,
      totalDurationMs: 0
    }
  }

  update(id: string, patch: { name?: string; description?: string }): Playlist | null {
    const existing = this.db.queryOne<PlaylistRow>(`SELECT * FROM playlists WHERE id = ?`, [id])
    if (!existing) return null
    const now = Date.now()
    const name = patch.name ?? existing.name
    const description = patch.description ?? existing.description
    this.db.run(
      `UPDATE playlists SET name = ?, description = ?, updated_at = ? WHERE id = ?`,
      [name, description, now, id]
    )
    return this.getById(id)
  }

  setArtwork(id: string, coverPath: string | null): void {
    this.db.run(`UPDATE playlists SET cover_path = ?, updated_at = ? WHERE id = ?`, [coverPath, Date.now(), id])
  }

  delete(id: string): void {
    this.db.run(`DELETE FROM playlists WHERE id = ?`, [id])
  }

  addTracks(playlistId: string, trackIds: string[]): void {
    if (trackIds.length === 0) return
    const now = Date.now()
    this.db.transaction(() => {
      const maxRow = this.db.queryOne<{ max_pos: number | null }>(
        `SELECT MAX(position) AS max_pos FROM playlist_tracks WHERE playlist_id = ?`,
        [playlistId]
      )
      let pos = (maxRow?.max_pos ?? -1) + 1
      for (const trackId of trackIds) {
        this.db.run(
          `INSERT INTO playlist_tracks (playlist_id, track_id, position, added_at)
           VALUES (?, ?, ?, ?)`,
          [playlistId, trackId, pos++, now]
        )
      }
      this.db.run(`UPDATE playlists SET updated_at = ? WHERE id = ?`, [now, playlistId])
    })
  }

  removeTrack(playlistId: string, trackId: string, position: number): void {
    this.db.transaction(() => {
      this.db.run(
        `DELETE FROM playlist_tracks WHERE playlist_id = ? AND track_id = ? AND position = ?`,
        [playlistId, trackId, position]
      )
      const remaining = this.db.query<{ track_id: string; position: number; added_at: number }>(
        `SELECT track_id, position, added_at FROM playlist_tracks WHERE playlist_id = ? ORDER BY position ASC`,
        [playlistId]
      )
      this.db.run(`DELETE FROM playlist_tracks WHERE playlist_id = ?`, [playlistId])
      remaining.forEach((row, idx) => {
        this.db.run(
          `INSERT INTO playlist_tracks (playlist_id, track_id, position, added_at) VALUES (?, ?, ?, ?)`,
          [playlistId, row.track_id, idx, row.added_at]
        )
      })
      this.db.run(`UPDATE playlists SET updated_at = ? WHERE id = ?`, [Date.now(), playlistId])
    })
  }

  reorderTracks(playlistId: string, fromIndex: number, toIndex: number): void {
    this.db.transaction(() => {
      const rows = this.db.query<{ track_id: string; added_at: number }>(
        `SELECT track_id, added_at FROM playlist_tracks WHERE playlist_id = ? ORDER BY position ASC`,
        [playlistId]
      )
      if (fromIndex < 0 || fromIndex >= rows.length || toIndex < 0 || toIndex >= rows.length) {
        return
      }
      const [moved] = rows.splice(fromIndex, 1)
      if (!moved) return
      rows.splice(toIndex, 0, moved)

      this.db.run(`DELETE FROM playlist_tracks WHERE playlist_id = ?`, [playlistId])
      rows.forEach((row, idx) => {
        this.db.run(
          `INSERT INTO playlist_tracks (playlist_id, track_id, position, added_at) VALUES (?, ?, ?, ?)`,
          [playlistId, row.track_id, idx, row.added_at]
        )
      })
      this.db.run(`UPDATE playlists SET updated_at = ? WHERE id = ?`, [Date.now(), playlistId])
    })
  }
}
