import type { Album, Artist, SourceType, Track } from '@shared/types/track'
import type { DatabaseAdapter } from '../database'

interface TrackRow {
  id: string
  title: string
  artist_id: string | null
  artist_name: string
  album_id: string | null
  album_title: string
  genre: string
  mood_tags_json: string
  duration_ms: number
  track_number: number | null
  disc_number: number | null
  year: number | null
  bpm: number | null
  energy: number | null
  bitrate: number | null
  sample_rate: number | null
  codec: string | null
  file_path: string | null
  stream_url: string | null
  artwork_path: string | null
  source_type: SourceType
  downloadable: number
  license: string | null
  file_mtime: number | null
  file_size: number | null
  created_at: number
  updated_at: number
  is_fav: number | null
}

function safeJsonArray(raw: string): string[] {
  try {
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

export function mapTrackRow(row: TrackRow): Track {
  return {
    id: row.id,
    title: row.title,
    artistId: row.artist_id,
    artistName: row.artist_name,
    albumId: row.album_id,
    albumTitle: row.album_title,
    genre: row.genre,
    moodTags: safeJsonArray(row.mood_tags_json),
    durationMs: row.duration_ms,
    trackNumber: row.track_number,
    discNumber: row.disc_number,
    year: row.year,
    bpm: row.bpm,
    energy: row.energy,
    bitrate: row.bitrate,
    sampleRate: row.sample_rate,
    codec: row.codec,
    filePath: row.file_path,
    streamUrl: row.stream_url,
    artworkPath: row.artwork_path,
    sourceType: row.source_type,
    downloadable: row.downloadable === 1,
    license: row.license,
    fileMtime: row.file_mtime,
    fileSize: row.file_size,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    isFavorite: row.is_fav === 1
  }
}

const TRACK_SELECT = `
  SELECT t.*, CASE WHEN f.track_id IS NOT NULL THEN 1 ELSE 0 END AS is_fav
  FROM tracks t
  LEFT JOIN favorites f ON f.track_id = t.id
`

export class TracksRepository {
  constructor(private readonly db: DatabaseAdapter) {}

  listTracks(): Track[] {
    const rows = this.db.query<TrackRow>(
      `${TRACK_SELECT} ORDER BY t.artist_name COLLATE NOCASE ASC, t.album_title COLLATE NOCASE ASC, COALESCE(t.disc_number, 1) ASC, COALESCE(t.track_number, 0) ASC, t.title COLLATE NOCASE ASC`
    )
    return rows.map(mapTrackRow)
  }

  getTrackById(id: string): Track | null {
    const row = this.db.queryOne<TrackRow>(`${TRACK_SELECT} WHERE t.id = ?`, [id])
    return row ? mapTrackRow(row) : null
  }

  getTrackByFilePath(filePath: string): Track | null {
    const row = this.db.queryOne<TrackRow>(`${TRACK_SELECT} WHERE t.file_path = ?`, [filePath])
    return row ? mapTrackRow(row) : null
  }

  getTracksByIds(ids: string[]): Track[] {
    if (ids.length === 0) return []
    const placeholders = ids.map(() => '?').join(',')
    const rows = this.db.query<TrackRow>(`${TRACK_SELECT} WHERE t.id IN (${placeholders})`, ids)
    const map = new Map(rows.map((r) => [r.id, mapTrackRow(r)]))
    return ids.map((id) => map.get(id)).filter((t): t is Track => t !== undefined)
  }

  upsertArtist(artist: {
    id: string
    name: string
    sortName?: string | null
    genres?: string[]
    artworkPath?: string | null
    sourceType?: SourceType
  }): void {
    const now = Date.now()
    this.db.run(
      `INSERT INTO artists (id, name, sort_name, genres_json, artwork_path, source_type, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         name = excluded.name,
         sort_name = COALESCE(excluded.sort_name, artists.sort_name),
         artwork_path = COALESCE(excluded.artwork_path, artists.artwork_path)`,
      [
        artist.id,
        artist.name,
        artist.sortName ?? null,
        JSON.stringify(artist.genres ?? []),
        artist.artworkPath ?? null,
        artist.sourceType ?? 'local',
        now
      ]
    )
  }

  upsertAlbum(album: {
    id: string
    title: string
    artistId: string | null
    artistName: string
    year?: number | null
    genre?: string | null
    artworkPath?: string | null
    sourceType?: SourceType
  }): void {
    const now = Date.now()
    this.db.run(
      `INSERT INTO albums (id, title, artist_id, artist_name, year, genre, artwork_path, source_type, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         title = excluded.title,
         artist_id = COALESCE(excluded.artist_id, albums.artist_id),
         artist_name = excluded.artist_name,
         year = COALESCE(excluded.year, albums.year),
         genre = COALESCE(excluded.genre, albums.genre),
         artwork_path = COALESCE(excluded.artwork_path, albums.artwork_path)`,
      [
        album.id,
        album.title,
        album.artistId,
        album.artistName,
        album.year ?? null,
        album.genre ?? null,
        album.artworkPath ?? null,
        album.sourceType ?? 'local',
        now
      ]
    )
  }

  upsertTrack(track: Omit<Track, 'isFavorite'>): void {
    if (track.artistId) {
      this.upsertArtist({
        id: track.artistId,
        name: track.artistName,
        genres: track.genre ? [track.genre] : [],
        artworkPath: track.artworkPath,
        sourceType: track.sourceType
      })
    }
    if (track.albumId) {
      this.upsertAlbum({
        id: track.albumId,
        title: track.albumTitle,
        artistId: track.artistId,
        artistName: track.artistName,
        year: track.year,
        genre: track.genre,
        artworkPath: track.artworkPath,
        sourceType: track.sourceType
      })
    }
    this.db.run(
      `INSERT INTO tracks (
        id, title, artist_id, artist_name, album_id, album_title, genre, mood_tags_json,
        duration_ms, track_number, disc_number, year, bpm, energy, bitrate, sample_rate,
        codec, file_path, stream_url, artwork_path, source_type, downloadable, license,
        file_mtime, file_size, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        title = excluded.title,
        artist_id = excluded.artist_id,
        artist_name = excluded.artist_name,
        album_id = excluded.album_id,
        album_title = excluded.album_title,
        genre = excluded.genre,
        mood_tags_json = excluded.mood_tags_json,
        duration_ms = excluded.duration_ms,
        track_number = excluded.track_number,
        disc_number = excluded.disc_number,
        year = excluded.year,
        bpm = excluded.bpm,
        energy = excluded.energy,
        bitrate = excluded.bitrate,
        sample_rate = excluded.sample_rate,
        codec = excluded.codec,
        file_path = excluded.file_path,
        stream_url = excluded.stream_url,
        artwork_path = COALESCE(excluded.artwork_path, tracks.artwork_path),
        source_type = excluded.source_type,
        downloadable = excluded.downloadable,
        license = excluded.license,
        file_mtime = excluded.file_mtime,
        file_size = excluded.file_size,
        updated_at = excluded.updated_at`,
      [
        track.id,
        track.title,
        track.artistId,
        track.artistName,
        track.albumId,
        track.albumTitle,
        track.genre,
        JSON.stringify(track.moodTags),
        track.durationMs,
        track.trackNumber,
        track.discNumber,
        track.year,
        track.bpm,
        track.energy,
        track.bitrate,
        track.sampleRate,
        track.codec,
        track.filePath,
        track.streamUrl,
        track.artworkPath,
        track.sourceType,
        track.downloadable ? 1 : 0,
        track.license,
        track.fileMtime,
        track.fileSize,
        track.createdAt,
        track.updatedAt
      ]
    )
  }

  deleteTrackByFilePath(filePath: string): void {
    this.db.run('DELETE FROM tracks WHERE file_path = ?', [filePath])
  }

  deleteTrackById(id: string): void {
    this.db.run('DELETE FROM tracks WHERE id = ?', [id])
  }

  deleteTracksInFolderPrefix(folderPrefix: string): void {
    const normalized = folderPrefix.endsWith('\\') || folderPrefix.endsWith('/') ? folderPrefix : `${folderPrefix}%`
    this.db.run(`DELETE FROM tracks WHERE source_type = 'local' AND file_path LIKE ?`, [
      normalized.endsWith('%') ? normalized : `${normalized}%`
    ])
  }

  listAlbums(): Album[] {
    interface AlbumRow {
      id: string
      title: string
      artist_id: string | null
      artist_name: string
      year: number | null
      genre: string | null
      artwork_path: string | null
      source_type: SourceType
      created_at: number
      track_count: number
    }
    const rows = this.db.query<AlbumRow>(`
      SELECT a.*, COUNT(t.id) AS track_count
      FROM albums a
      INNER JOIN tracks t ON t.album_id = a.id
      GROUP BY a.id
      ORDER BY a.title COLLATE NOCASE ASC
    `)
    return rows.map((r) => ({
      id: r.id,
      title: r.title,
      artistId: r.artist_id,
      artistName: r.artist_name,
      year: r.year,
      genre: r.genre,
      artworkPath: r.artwork_path,
      sourceType: r.source_type,
      createdAt: r.created_at,
      trackCount: r.track_count
    }))
  }

  listArtists(): Artist[] {
    interface ArtistRow {
      id: string
      name: string
      sort_name: string | null
      genres_json: string
      artwork_path: string | null
      source_type: SourceType
      created_at: number
      track_count: number
    }
    const rows = this.db.query<ArtistRow>(`
      SELECT ar.*, COUNT(t.id) AS track_count
      FROM artists ar
      INNER JOIN tracks t ON t.artist_id = ar.id
      GROUP BY ar.id
      ORDER BY ar.name COLLATE NOCASE ASC
    `)
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      sortName: r.sort_name,
      genres: safeJsonArray(r.genres_json),
      artworkPath: r.artwork_path,
      sourceType: r.source_type,
      createdAt: r.created_at,
      trackCount: r.track_count
    }))
  }

  queryByMoodGenres(genres: string[]): Track[] {
    if (genres.length === 0) return []
    const conditions = genres.map(() => 'LOWER(t.genre) LIKE ?').join(' OR ')
    const params = genres.map((g) => `%${g.toLowerCase()}%`)
    const rows = this.db.query<TrackRow>(`${TRACK_SELECT} WHERE ${conditions} LIMIT 100`, params)
    return rows.map(mapTrackRow)
  }

  searchTracks(query: string): Track[] {
    const trimmed = query.trim()
    if (!trimmed) return []
    const like = `%${trimmed.toLowerCase()}%`
    const rows = this.db.query<TrackRow>(
      `${TRACK_SELECT}
       WHERE LOWER(t.title) LIKE ?
          OR LOWER(t.artist_name) LIKE ?
          OR LOWER(t.album_title) LIKE ?
          OR LOWER(t.genre) LIKE ?
       LIMIT 100`,
      [like, like, like, like]
    )
    return rows.map(mapTrackRow)
  }
}
