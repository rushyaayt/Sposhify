import { app, BrowserWindow, dialog, ipcMain } from 'electron'
import { IPC_CHANNELS } from '@shared/ipc/channels'
import {
  FolderIdSchema,
  FolderPathSchema,
  LibraryQueryMoodSchema,
  LibraryScanSchema,
  PlaylistAddTracksSchema,
  PlaylistCreateSchema,
  PlaylistExportSchema,
  PlaylistIdSchema,
  PlaylistImportFileSchema,
  PlaylistRemoveTrackSchema,
  PlaylistReorderSchema,
  PlaylistSetArtworkSchema,
  PlaylistUpdateSchema,
  QueueSaveSchema,
  SearchQuerySchema,
  SettingsGetSchema,
  SettingsSetManySchema,
  SettingsSetSchema,
  StatsRecordPlaySchema,
  TrackIdSchema
} from '@shared/ipc/contracts'
import type { PlayerBroadcastState, PlayerCommand } from '@shared/types/player'
import type { Track } from '@shared/types/track'
import { DownloadsRepository } from '../db/repositories/downloads.repo'
import { FavoritesRepository } from '../db/repositories/favorites.repo'
import { FoldersRepository } from '../db/repositories/folders.repo'
import { LyricsRepository } from '../db/repositories/lyrics.repo'
import { PlaylistsRepository } from '../db/repositories/playlists.repo'
import { QueueRepository } from '../db/repositories/queue.repo'
import { SearchHistoryRepository } from '../db/repositories/search.repo'
import { SettingsRepository } from '../db/repositories/settings.repo'
import { StatsRepository } from '../db/repositories/stats.repo'
import { TracksRepository } from '../db/repositories/tracks.repo'
import { BackupAndPlaylistService } from '../services/backup'
import { LyricsService } from '../services/lyrics'
import { OnlineDiscoveryService } from '../services/online-discovery'
import { LibraryScanner } from '../services/scanner'
import { FolderWatcherService } from '../services/watcher'
import { WindowManager } from '../windows/window-manager'

export interface MainServices {
  tracksRepo: TracksRepository
  foldersRepo: FoldersRepository
  playlistsRepo: PlaylistsRepository
  favoritesRepo: FavoritesRepository
  queueRepo: QueueRepository
  settingsRepo: SettingsRepository
  statsRepo: StatsRepository
  searchRepo: SearchHistoryRepository
  downloadsRepo: DownloadsRepository
  lyricsRepo: LyricsRepository
  scanner: LibraryScanner
  watcher: FolderWatcherService
  onlineService: OnlineDiscoveryService
  lyricsService: LyricsService
  backupService: BackupAndPlaylistService
  windowManager: WindowManager
}

export function registerIpcHandlers(services: MainServices): void {
  const {
    tracksRepo,
    foldersRepo,
    playlistsRepo,
    favoritesRepo,
    queueRepo,
    settingsRepo,
    statsRepo,
    searchRepo,
    lyricsRepo,
    scanner,
    watcher,
    onlineService,
    lyricsService,
    backupService,
    windowManager
  } = services

  const notifyTracksUpdated = (): void => {
    const win = windowManager.getMainWindow()
    if (win && !win.isDestroyed()) {
      win.webContents.send(IPC_CHANNELS.LIBRARY_TRACKS_UPDATED)
    }
  }

  // Window controls
  ipcMain.handle(IPC_CHANNELS.WINDOW_MINIMIZE, (e) => {
    BrowserWindow.fromWebContents(e.sender)?.minimize()
  })
  ipcMain.handle(IPC_CHANNELS.WINDOW_MAXIMIZE, (e) => {
    const win = BrowserWindow.fromWebContents(e.sender)
    if (!win) return false
    if (win.isMaximized()) {
      win.unmaximize()
      return false
    }
    win.maximize()
    return true
  })
  ipcMain.handle(IPC_CHANNELS.WINDOW_CLOSE, (e) => {
    BrowserWindow.fromWebContents(e.sender)?.close()
  })
  ipcMain.handle(IPC_CHANNELS.WINDOW_IS_MAXIMIZED, (e) => {
    return BrowserWindow.fromWebContents(e.sender)?.isMaximized() ?? false
  })

  // Secondary windows & cross-window player sync
  ipcMain.handle(IPC_CHANNELS.MINI_PLAYER_TOGGLE, () => windowManager.toggleMiniPlayer())
  ipcMain.handle(IPC_CHANNELS.MINI_PLAYER_CLOSE, () => windowManager.closeMiniPlayer())
  ipcMain.handle(IPC_CHANNELS.LYRICS_WINDOW_TOGGLE, () => windowManager.toggleLyricsWindow())
  ipcMain.handle(IPC_CHANNELS.LYRICS_WINDOW_CLOSE, () => windowManager.closeLyricsWindow())

  ipcMain.on(IPC_CHANNELS.PLAYER_STATE_BROADCAST, (_e, state: PlayerBroadcastState) => {
    windowManager.broadcastPlayerState(state)
  })
  ipcMain.on(IPC_CHANNELS.PLAYER_COMMAND, (_e, command: PlayerCommand) => {
    const main = windowManager.getMainWindow()
    if (main && !main.isDestroyed()) {
      main.webContents.send(IPC_CHANNELS.PLAYER_COMMAND, command)
    }
  })

  // Dialogs
  ipcMain.handle(IPC_CHANNELS.DIALOG_PICK_FOLDER, async () => {
    const res = await dialog.showOpenDialog({ properties: ['openDirectory'] })
    return res.canceled ? null : (res.filePaths[0] ?? null)
  })
  ipcMain.handle(IPC_CHANNELS.DIALOG_PICK_IMAGE, async () => {
    const res = await dialog.showOpenDialog({
      properties: ['openFile'],
      filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp'] }]
    })
    return res.canceled ? null : (res.filePaths[0] ?? null)
  })
  ipcMain.handle(IPC_CHANNELS.DIALOG_PICK_PLAYLIST_FILE, async () => {
    const res = await dialog.showOpenDialog({
      properties: ['openFile'],
      filters: [{ name: 'Playlists', extensions: ['m3u', 'm3u8', 'json'] }]
    })
    return res.canceled ? null : (res.filePaths[0] ?? null)
  })
  ipcMain.handle(IPC_CHANNELS.DIALOG_SAVE_PLAYLIST_FILE, async (_e, defaultName: string) => {
    const res = await dialog.showSaveDialog({
      defaultPath: defaultName || 'playlist.json',
      filters: [
        { name: 'Sposhify JSON Playlist', extensions: ['json'] },
        { name: 'M3U Playlist', extensions: ['m3u'] }
      ]
    })
    return res.canceled ? null : (res.filePath ?? null)
  })
  ipcMain.handle(IPC_CHANNELS.DIALOG_PICK_BACKUP_FILE, async () => {
    const res = await dialog.showOpenDialog({
      properties: ['openFile'],
      filters: [{ name: 'Sposhify Backup', extensions: ['json'] }]
    })
    return res.canceled ? null : (res.filePaths[0] ?? null)
  })
  ipcMain.handle(IPC_CHANNELS.DIALOG_SAVE_BACKUP_FILE, async () => {
    const res = await dialog.showSaveDialog({
      defaultPath: `sposhify-backup-${new Date().toISOString().slice(0, 10)}.json`,
      filters: [{ name: 'Sposhify Backup', extensions: ['json'] }]
    })
    return res.canceled ? null : (res.filePath ?? null)
  })
  ipcMain.handle(IPC_CHANNELS.DIALOG_PICK_LRC_FILE, async () => {
    const res = await dialog.showOpenDialog({
      properties: ['openFile'],
      filters: [{ name: 'LRC Lyrics', extensions: ['lrc', 'txt'] }]
    })
    return res.canceled ? null : (res.filePaths[0] ?? null)
  })

  // Library & Scanner
  ipcMain.handle(IPC_CHANNELS.LIBRARY_ADD_FOLDER, async (_e, raw) => {
    const { folderPath } = FolderPathSchema.parse(raw)
    const folder = foldersRepo.addFolder(folderPath)
    watcher.watchFolder(folder.folderPath)
    const win = windowManager.getMainWindow()
    await scanner.scanFolder(folder.id, folder.folderPath, (p) => {
      if (win && !win.isDestroyed()) win.webContents.send(IPC_CHANNELS.LIBRARY_SCAN_PROGRESS, p)
    })
    notifyTracksUpdated()
    return foldersRepo.listFolders()
  })

  ipcMain.handle(IPC_CHANNELS.LIBRARY_REMOVE_FOLDER, async (_e, raw) => {
    const { folderId } = FolderIdSchema.parse(raw)
    const existing = foldersRepo.listFolders().find((f) => f.id === folderId)
    if (existing) {
      await watcher.unwatchFolder(existing.folderPath)
      tracksRepo.deleteTracksInFolderPrefix(existing.folderPath)
      foldersRepo.removeFolder(folderId)
      notifyTracksUpdated()
    }
    return foldersRepo.listFolders()
  })

  ipcMain.handle(IPC_CHANNELS.LIBRARY_GET_FOLDERS, () => foldersRepo.listFolders())

  ipcMain.handle(IPC_CHANNELS.LIBRARY_SCAN, async (_e, raw) => {
    const parsed = LibraryScanSchema.parse(raw)
    const win = windowManager.getMainWindow()
    const sendProgress = (p: unknown): void => {
      if (win && !win.isDestroyed()) win.webContents.send(IPC_CHANNELS.LIBRARY_SCAN_PROGRESS, p)
    }
    let count = 0
    if (parsed?.folderId) {
      const folder = foldersRepo.listFolders().find((f) => f.id === parsed.folderId)
      if (folder) count = await scanner.scanFolder(folder.id, folder.folderPath, sendProgress)
    } else {
      count = await scanner.scanAllFolders(sendProgress)
    }
    notifyTracksUpdated()
    return count
  })

  ipcMain.handle(IPC_CHANNELS.LIBRARY_GET_TRACKS, () => tracksRepo.listTracks())
  ipcMain.handle(IPC_CHANNELS.LIBRARY_GET_ALBUMS, () => tracksRepo.listAlbums())
  ipcMain.handle(IPC_CHANNELS.LIBRARY_GET_ARTISTS, () => tracksRepo.listArtists())
  ipcMain.handle(IPC_CHANNELS.LIBRARY_QUERY_MOOD, (_e, raw) => {
    const { genres } = LibraryQueryMoodSchema.parse(raw)
    return tracksRepo.queryByMoodGenres(genres)
  })

  // Online Discovery & Downloads
  ipcMain.handle(IPC_CHANNELS.ONLINE_TRENDING, (_e, genre?: string) => onlineService.getTrending(genre))
  ipcMain.handle(IPC_CHANNELS.ONLINE_NEW_RELEASES, () => onlineService.getNewReleases())
  ipcMain.handle(IPC_CHANNELS.ONLINE_SEARCH, (_e, query: string) => onlineService.search(query))
  ipcMain.handle(IPC_CHANNELS.ONLINE_BY_GENRE, (_e, genre: string) => onlineService.getByGenre(genre))

  ipcMain.handle(IPC_CHANNELS.DOWNLOAD_TRACK, async (_e, track: Track) => {
    const record = await onlineService.downloadAuthorizedTrack(track)
    notifyTracksUpdated()
    return record
  })
  ipcMain.handle(IPC_CHANNELS.DOWNLOAD_LIST, () => onlineService.listDownloads())
  ipcMain.handle(IPC_CHANNELS.DOWNLOAD_REMOVE, (_e, raw) => {
    const { trackId } = TrackIdSchema.parse(raw)
    onlineService.removeDownload(trackId)
    notifyTracksUpdated()
  })

  // Lyrics
  ipcMain.handle(IPC_CHANNELS.LYRICS_GET, (_e, raw) => {
    const { trackId } = TrackIdSchema.parse(raw)
    return lyricsService.getForTrack(trackId)
  })
  ipcMain.handle(IPC_CHANNELS.LYRICS_SEARCH, (_e, query: string) => lyricsService.searchLyrics(query))
  ipcMain.handle(IPC_CHANNELS.LYRICS_IMPORT_LRC, (_e, payload: { trackId: string; filePath: string }) => {
    return lyricsService.importLocalLrc(payload.trackId, payload.filePath)
  })

  // Playlists
  ipcMain.handle(IPC_CHANNELS.PLAYLIST_LIST, () => playlistsRepo.list())
  ipcMain.handle(IPC_CHANNELS.PLAYLIST_GET, (_e, raw) => {
    const { id } = PlaylistIdSchema.parse(raw)
    return playlistsRepo.getById(id)
  })
  ipcMain.handle(IPC_CHANNELS.PLAYLIST_CREATE, (_e, raw) => {
    const { name, description } = PlaylistCreateSchema.parse(raw)
    return playlistsRepo.create(name, description)
  })
  ipcMain.handle(IPC_CHANNELS.PLAYLIST_UPDATE, (_e, raw) => {
    const { id, name, description } = PlaylistUpdateSchema.parse(raw)
    return playlistsRepo.update(id, { name, description })
  })
  ipcMain.handle(IPC_CHANNELS.PLAYLIST_DELETE, (_e, raw) => {
    const { id } = PlaylistIdSchema.parse(raw)
    playlistsRepo.delete(id)
  })
  ipcMain.handle(IPC_CHANNELS.PLAYLIST_ADD_TRACKS, (_e, raw) => {
    const { playlistId, trackIds } = PlaylistAddTracksSchema.parse(raw)
    playlistsRepo.addTracks(playlistId, trackIds)
    return playlistsRepo.getById(playlistId)
  })
  ipcMain.handle(IPC_CHANNELS.PLAYLIST_REMOVE_TRACK, (_e, raw) => {
    const { playlistId, trackId, position } = PlaylistRemoveTrackSchema.parse(raw)
    playlistsRepo.removeTrack(playlistId, trackId, position)
    return playlistsRepo.getById(playlistId)
  })
  ipcMain.handle(IPC_CHANNELS.PLAYLIST_REORDER_TRACKS, (_e, raw) => {
    const { playlistId, fromIndex, toIndex } = PlaylistReorderSchema.parse(raw)
    playlistsRepo.reorderTracks(playlistId, fromIndex, toIndex)
    return playlistsRepo.getById(playlistId)
  })
  ipcMain.handle(IPC_CHANNELS.PLAYLIST_SET_ARTWORK, (_e, raw) => {
    const { playlistId, imagePath } = PlaylistSetArtworkSchema.parse(raw)
    playlistsRepo.setArtwork(playlistId, imagePath)
    return playlistsRepo.getById(playlistId)
  })
  ipcMain.handle(IPC_CHANNELS.PLAYLIST_EXPORT_M3U, (_e, raw) => {
    const { playlistId, targetPath } = PlaylistExportSchema.parse(raw)
    backupService.exportPlaylistM3u(playlistId, targetPath)
  })
  ipcMain.handle(IPC_CHANNELS.PLAYLIST_IMPORT_M3U, (_e, raw) => {
    const { filePath, name } = PlaylistImportFileSchema.parse(raw)
    return backupService.importPlaylistM3u(filePath, name)
  })
  ipcMain.handle(IPC_CHANNELS.PLAYLIST_EXPORT_JSON, (_e, raw) => {
    const { playlistId, targetPath } = PlaylistExportSchema.parse(raw)
    backupService.exportPlaylistJson(playlistId, targetPath)
  })
  ipcMain.handle(IPC_CHANNELS.PLAYLIST_IMPORT_JSON, (_e, raw) => {
    const { filePath, name } = PlaylistImportFileSchema.parse(raw)
    return backupService.importPlaylistJson(filePath, name)
  })
  ipcMain.handle(
    IPC_CHANNELS.SPOTIFY_IMPORT_METADATA,
    async (_e, payload: { playlistName?: string; rawText?: string; spotifyUrl?: string }) => {
      const result = await backupService.importSpotifyMetadata(payload)
      notifyTracksUpdated()
      return result
    }
  )

  // Favorites
  ipcMain.handle(IPC_CHANNELS.FAVORITES_LIST, () => favoritesRepo.list())
  ipcMain.handle(IPC_CHANNELS.FAVORITES_TOGGLE, (_e, raw) => {
    const { trackId } = TrackIdSchema.parse(raw)
    return favoritesRepo.toggle(trackId)
  })

  // Queue
  ipcMain.handle(IPC_CHANNELS.QUEUE_LOAD, () => queueRepo.load())
  ipcMain.handle(IPC_CHANNELS.QUEUE_SAVE, (_e, raw) => {
    const state = QueueSaveSchema.parse(raw)
    queueRepo.save(state)
  })

  // Settings
  ipcMain.handle(IPC_CHANNELS.SETTINGS_GET_ALL, () => settingsRepo.getAll())
  ipcMain.handle(IPC_CHANNELS.SETTINGS_GET, (_e, raw) => {
    const { key } = SettingsGetSchema.parse(raw)
    return settingsRepo.get(key as never)
  })
  ipcMain.handle(IPC_CHANNELS.SETTINGS_SET, (_e, raw) => {
    const { key, value } = SettingsSetSchema.parse(raw)
    settingsRepo.set(key, value)
  })
  ipcMain.handle(IPC_CHANNELS.SETTINGS_SET_MANY, (_e, raw) => {
    const { entries } = SettingsSetManySchema.parse(raw)
    settingsRepo.setMany(entries)
  })

  // Stats
  ipcMain.handle(IPC_CHANNELS.STATS_RECORD_PLAY, (_e, raw) => {
    const { trackId, durationPlayedMs, completed, skipped } = StatsRecordPlaySchema.parse(raw)
    statsRepo.recordPlay(trackId, durationPlayedMs, completed, skipped)
  })
  ipcMain.handle(IPC_CHANNELS.STATS_GET_SUMMARY, () => statsRepo.getSummary())
  ipcMain.handle(IPC_CHANNELS.STATS_RECENTLY_PLAYED, (_e, limit?: number) =>
    statsRepo.getRecentlyPlayed(limit ?? 20)
  )
  ipcMain.handle(IPC_CHANNELS.STATS_HISTORY, (_e, limit?: number) =>
    statsRepo.getHistoryRows(limit ?? 200)
  )

  // Search (includes partial lyric snippet matching!)
  ipcMain.handle(IPC_CHANNELS.SEARCH_QUERY, (_e, raw) => {
    const { query } = SearchQuerySchema.parse(raw)
    if (query.trim()) searchRepo.add(query.trim())
    const tracks = tracksRepo.searchTracks(query)
    const lyricTrackIds = query.trim().length >= 3 ? lyricsRepo.searchByLyricSnippet(query) : []
    const existingIds = new Set(tracks.map((t) => t.id))
    const lyricMatches = tracksRepo.getTracksByIds(lyricTrackIds.filter((id) => !existingIds.has(id)))
    return {
      tracks: [...tracks, ...lyricMatches],
      lyricMatchedTrackIds: lyricTrackIds
    }
  })
  ipcMain.handle(IPC_CHANNELS.SEARCH_HISTORY_GET, () => searchRepo.list())
  ipcMain.handle(IPC_CHANNELS.SEARCH_HISTORY_CLEAR, () => searchRepo.clear())

  // Backup & Restore
  ipcMain.handle(IPC_CHANNELS.BACKUP_EXPORT, (_e, targetPath: string) => {
    backupService.exportBackup(targetPath)
  })
  ipcMain.handle(IPC_CHANNELS.BACKUP_RESTORE, (_e, filePath: string) => {
    const res = backupService.restoreBackup(filePath)
    notifyTracksUpdated()
    return res
  })

  // App info
  ipcMain.handle('app:get-version', () => app.getVersion())
}
