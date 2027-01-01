import type { Track } from './track'

export type PlaylistSourceOrigin = 'user' | 'spotify_import' | 'radio' | 'm3u_import'

export interface Playlist {
  id: string
  name: string
  description: string
  coverPath: string | null
  sourceOrigin: PlaylistSourceOrigin
  createdAt: number
  updatedAt: number
  trackCount?: number
  totalDurationMs?: number
}

export interface PlaylistWithTracks extends Playlist {
  tracks: Track[]
}

export interface PlaylistImportResult {
  playlist: Playlist
  importedCount: number
  skippedCount: number
}
