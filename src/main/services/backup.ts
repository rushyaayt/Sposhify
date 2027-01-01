import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, extname } from 'node:path'
import type { PlaylistImportResult } from '@shared/types/playlist'
import type { Track } from '@shared/types/track'
import { FavoritesRepository } from '../db/repositories/favorites.repo'
import { PlaylistsRepository } from '../db/repositories/playlists.repo'
import { SettingsRepository } from '../db/repositories/settings.repo'
import { TracksRepository } from '../db/repositories/tracks.repo'
import { FoldersRepository } from '../db/repositories/folders.repo'
import { OnlineDiscoveryService } from './online-discovery'

export interface SposhifyBackupPayload {
  version: 1
  exportedAt: number
  settings: Record<string, unknown>
  watchedFolders: string[]
  favorites: string[]
  playlists: Array<{
    name: string
    description: string
    sourceOrigin: 'user' | 'spotify_import' | 'radio' | 'm3u_import'
    trackFilePaths: string[]
    trackIds: string[]
  }>
}

export class BackupAndPlaylistService {
  constructor(
    private readonly tracksRepo: TracksRepository,
    private readonly playlistsRepo: PlaylistsRepository,
    private readonly favoritesRepo: FavoritesRepository,
    private readonly settingsRepo: SettingsRepository,
    private readonly foldersRepo: FoldersRepository,
    private readonly onlineService: OnlineDiscoveryService
  ) {}

  exportPlaylistM3u(playlistId: string, targetPath: string): void {
    const pl = this.playlistsRepo.getById(playlistId)
    if (!pl) throw new Error('Playlist not found')
    const lines = ['#EXTM3U', `#PLAYLIST:${pl.name}`]
    for (const track of pl.tracks) {
      const durSec = Math.round(track.durationMs / 1000)
      lines.push(`#EXTINF:${durSec},${track.artistName} - ${track.title}`)
      lines.push(track.filePath ?? track.streamUrl ?? track.id)
    }
    writeFileSync(targetPath, lines.join('\n'), 'utf-8')
  }

  importPlaylistM3u(filePath: string, customName?: string): PlaylistImportResult {
    if (!existsSync(filePath)) throw new Error('M3U file not found')
    const raw = readFileSync(filePath, 'utf-8')
    const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
    let name = customName || basename(filePath, extname(filePath))
    const matchedIds: string[] = []
    let skipped = 0

    for (const line of lines) {
      if (line.startsWith('#PLAYLIST:')) {
        if (!customName) name = line.slice('#PLAYLIST:'.length).trim() || name
        continue
      }
      if (line.startsWith('#')) continue
      const track = this.tracksRepo.getTrackByFilePath(line)
      if (track) {
        matchedIds.push(track.id)
      } else {
        skipped++
      }
    }

    const playlist = this.playlistsRepo.create(name, 'Imported from M3U', 'm3u_import')
    this.playlistsRepo.addTracks(playlist.id, matchedIds)
    return {
      playlist: this.playlistsRepo.getById(playlist.id) ?? playlist,
      importedCount: matchedIds.length,
      skippedCount: skipped
    }
  }

  exportPlaylistJson(playlistId: string, targetPath: string): void {
    const pl = this.playlistsRepo.getById(playlistId)
    if (!pl) throw new Error('Playlist not found')
    const payload = {
      format: 'sposhify-playlist-v1',
      name: pl.name,
      description: pl.description,
      exportedAt: Date.now(),
      tracks: pl.tracks.map((t) => ({
        id: t.id,
        title: t.title,
        artistName: t.artistName,
        albumTitle: t.albumTitle,
        filePath: t.filePath,
        streamUrl: t.streamUrl
      }))
    }
    writeFileSync(targetPath, JSON.stringify(payload, null, 2), 'utf-8')
  }

  importPlaylistJson(filePath: string, customName?: string): PlaylistImportResult {
    if (!existsSync(filePath)) throw new Error('JSON file not found')
    const parsed = JSON.parse(readFileSync(filePath, 'utf-8')) as {
      name?: string
      description?: string
      tracks?: Array<{ id?: string; title?: string; artistName?: string; filePath?: string }>
    }
    const name = customName || parsed.name || basename(filePath, extname(filePath))
    const allTracks = this.tracksRepo.listTracks()
    const matchedIds: string[] = []
    let skipped = 0

    for (const item of parsed.tracks ?? []) {
      const match =
        (item.id && this.tracksRepo.getTrackById(item.id)) ||
        (item.filePath && this.tracksRepo.getTrackByFilePath(item.filePath)) ||
        allTracks.find(
          (t) =>
            item.title &&
            t.title.toLowerCase() === item.title.toLowerCase() &&
            (!item.artistName || t.artistName.toLowerCase() === item.artistName.toLowerCase())
        )
      if (match) {
        matchedIds.push(match.id)
      } else {
        skipped++
      }
    }

    const playlist = this.playlistsRepo.create(name, parsed.description ?? '', 'user')
    this.playlistsRepo.addTracks(playlist.id, matchedIds)
    return {
      playlist: this.playlistsRepo.getById(playlist.id) ?? playlist,
      importedCount: matchedIds.length,
      skippedCount: skipped
    }
  }

  /**
   * Metadata-only Spotify Playlist Import:
   * Parses Spotify CSV/JSON export or public Spotify playlist URL metadata (no DRM bypass or audio ripping).
   * Matches track title + artist against local library first, then legal Audius/Archive streams.
   */
  async importSpotifyMetadata(input: {
    playlistName?: string
    rawText?: string
    spotifyUrl?: string
  }): Promise<PlaylistImportResult> {
    let playlistName = input.playlistName?.trim() || 'Spotify Imported Playlist'
    const entries: Array<{ title: string; artist: string }> = []

    if (input.spotifyUrl?.trim()) {
      try {
        const res = await fetch(input.spotifyUrl.trim(), {
          headers: { 'User-Agent': 'Mozilla/5.0 Sposhify/1.0' },
          signal: AbortSignal.timeout(7000)
        })
        if (res.ok) {
          const html = await res.text()
          const titleMatch = /<title>([^<]+)<\/title>/i.exec(html)
          if (titleMatch?.[1]) {
            playlistName = titleMatch[1].replace(/\s*[-|]\s*playlist by.*$/i, '').trim()
          }
          const trackMatches = html.matchAll(/content="([^"]+)"\s+name="music:song"/gi)
          for (const m of trackMatches) {
            if (m[1]) entries.push({ title: m[1], artist: '' })
          }
        }
      } catch {
        // fall through to rawText if provided
      }
    }

    if (input.rawText?.trim()) {
      const text = input.rawText.trim()
      if (text.startsWith('{') || text.startsWith('[')) {
        try {
          const json = JSON.parse(text) as unknown
          const items = Array.isArray(json)
            ? json
            : ((json as { tracks?: unknown[]; items?: unknown[] }).tracks ??
              (json as { items?: unknown[] }).items ??
              [])
          for (const item of items) {
            const obj = (item as { track?: Record<string, unknown> }).track ?? (item as Record<string, unknown>)
            const title = String(obj.name ?? obj.title ?? obj.trackName ?? '').trim()
            const artists = Array.isArray(obj.artists)
              ? obj.artists.map((a) => (typeof a === 'string' ? a : String((a as { name?: string }).name ?? ''))).join(', ')
              : String(obj.artist ?? obj.artistName ?? '').trim()
            if (title) entries.push({ title, artist: artists })
          }
        } catch {
          // ignore malformed JSON
        }
      } else {
        // Line-based or CSV ("Title - Artist" or "Track Name,Artist Name")
        const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
        for (const line of lines) {
          if (/^track name,artist/i.test(line)) continue
          if (line.includes(',')) {
            const parts = line.split(',').map((p) => p.replace(/^"|"$/g, '').trim())
            if (parts[0]) entries.push({ title: parts[0], artist: parts[1] ?? '' })
          } else if (line.includes(' - ')) {
            const [artist, title] = line.split(' - ', 2)
            if (title) entries.push({ title: title.trim(), artist: (artist ?? '').trim() })
          } else {
            entries.push({ title: line, artist: '' })
          }
        }
      }
    }

    const localTracks = this.tracksRepo.listTracks()
    const matchedIds: string[] = []
    let skipped = 0

    for (const entry of entries) {
      const qTitle = entry.title.toLowerCase()
      const qArtist = entry.artist.toLowerCase()
      const localMatch = localTracks.find(
        (t) =>
          t.title.toLowerCase().includes(qTitle) &&
          (!qArtist || t.artistName.toLowerCase().includes(qArtist))
      )
      if (localMatch) {
        matchedIds.push(localMatch.id)
        continue
      }

      // Try matching against legal free streaming sources
      const online = await this.onlineService.search(`${entry.title} ${entry.artist}`.trim())
      const first: Track | undefined = online[0]
      if (first) {
        this.tracksRepo.upsertTrack({
          id: first.id,
          title: first.title,
          artistId: first.artistId,
          artistName: first.artistName,
          albumId: first.albumId,
          albumTitle: first.albumTitle,
          genre: first.genre,
          moodTags: first.moodTags,
          durationMs: first.durationMs,
          trackNumber: null,
          discNumber: null,
          year: first.year,
          bpm: null,
          energy: null,
          bitrate: first.bitrate,
          sampleRate: first.sampleRate,
          codec: first.codec,
          filePath: null,
          streamUrl: first.streamUrl,
          artworkPath: first.artworkPath,
          sourceType: first.sourceType,
          downloadable: first.downloadable,
          license: first.license,
          fileMtime: null,
          fileSize: null,
          createdAt: first.createdAt,
          updatedAt: first.updatedAt
        })
        matchedIds.push(first.id)
      } else {
        skipped++
      }
    }

    const playlist = this.playlistsRepo.create(
      playlistName,
      'Imported metadata from Spotify (matched to local & legal free streams)',
      'spotify_import'
    )
    this.playlistsRepo.addTracks(playlist.id, matchedIds)
    return {
      playlist: this.playlistsRepo.getById(playlist.id) ?? playlist,
      importedCount: matchedIds.length,
      skippedCount: skipped
    }
  }

  exportBackup(targetPath: string): void {
    const settings = this.settingsRepo.getAll() as unknown as Record<string, unknown>
    const folders = this.foldersRepo.listFolders().map((f) => f.folderPath)
    const favorites = this.favoritesRepo.list().map((t) => t.id)
    const playlists = this.playlistsRepo.list().map((p) => {
      const full = this.playlistsRepo.getById(p.id)
      return {
        name: p.name,
        description: p.description,
        sourceOrigin: p.sourceOrigin,
        trackFilePaths: (full?.tracks ?? []).map((t) => t.filePath ?? '').filter(Boolean),
        trackIds: (full?.tracks ?? []).map((t) => t.id)
      }
    })

    const payload: SposhifyBackupPayload = {
      version: 1,
      exportedAt: Date.now(),
      settings,
      watchedFolders: folders,
      favorites,
      playlists
    }
    writeFileSync(targetPath, JSON.stringify(payload, null, 2), 'utf-8')
  }

  restoreBackup(filePath: string): { playlistsRestored: number; favoritesRestored: number } {
    if (!existsSync(filePath)) throw new Error('Backup file not found')
    const payload = JSON.parse(readFileSync(filePath, 'utf-8')) as SposhifyBackupPayload
    if (payload.version !== 1) throw new Error('Unsupported backup version')

    if (payload.settings) {
      this.settingsRepo.setMany(payload.settings)
    }

    for (const folderPath of payload.watchedFolders ?? []) {
      if (existsSync(folderPath)) {
        this.foldersRepo.addFolder(folderPath)
      }
    }

    let favoritesRestored = 0
    for (const trackId of payload.favorites ?? []) {
      if (this.tracksRepo.getTrackById(trackId) && !this.favoritesRepo.isFavorite(trackId)) {
        this.favoritesRepo.toggle(trackId)
        favoritesRestored++
      }
    }

    let playlistsRestored = 0
    for (const pl of payload.playlists ?? []) {
      const created = this.playlistsRepo.create(pl.name, pl.description, pl.sourceOrigin)
      const validIds: string[] = []
      for (const id of pl.trackIds ?? []) {
        if (this.tracksRepo.getTrackById(id)) validIds.push(id)
      }
      for (const fp of pl.trackFilePaths ?? []) {
        const byPath = this.tracksRepo.getTrackByFilePath(fp)
        if (byPath && !validIds.includes(byPath.id)) validIds.push(byPath.id)
      }
      this.playlistsRepo.addTracks(created.id, validIds)
      playlistsRestored++
    }

    return { playlistsRestored, favoritesRestored }
  }
}
