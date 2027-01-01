import { contextBridge, ipcRenderer } from 'electron'
import { IPC_CHANNELS } from '@shared/ipc/channels'
import type { PlayerBroadcastState, PlayerCommand, QueueState } from '@shared/types/player'
import type { AppSettings } from '@shared/types/stats'
import type { Track } from '@shared/types/track'

const sposhifyApi = {
  window: {
    minimize: (): Promise<void> => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_MINIMIZE),
    maximize: (): Promise<boolean> => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_MAXIMIZE),
    close: (): Promise<void> => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_CLOSE),
    isMaximized: (): Promise<boolean> => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_IS_MAXIMIZED),
    onMaximizedChanged: (cb: (maximized: boolean) => void): (() => void) => {
      const listener = (_e: Electron.IpcRendererEvent, val: boolean): void => cb(val)
      ipcRenderer.on(IPC_CHANNELS.WINDOW_MAXIMIZED_CHANGED, listener)
      return () => ipcRenderer.removeListener(IPC_CHANNELS.WINDOW_MAXIMIZED_CHANGED, listener)
    },
    toggleMiniPlayer: (): Promise<boolean> => ipcRenderer.invoke(IPC_CHANNELS.MINI_PLAYER_TOGGLE),
    closeMiniPlayer: (): Promise<void> => ipcRenderer.invoke(IPC_CHANNELS.MINI_PLAYER_CLOSE),
    toggleLyricsWindow: (): Promise<boolean> => ipcRenderer.invoke(IPC_CHANNELS.LYRICS_WINDOW_TOGGLE),
    closeLyricsWindow: (): Promise<void> => ipcRenderer.invoke(IPC_CHANNELS.LYRICS_WINDOW_CLOSE)
  },

  playerSync: {
    broadcastState: (state: PlayerBroadcastState): void => {
      ipcRenderer.send(IPC_CHANNELS.PLAYER_STATE_BROADCAST, state)
    },
    onStateSync: (cb: (state: PlayerBroadcastState) => void): (() => void) => {
      const listener = (_e: Electron.IpcRendererEvent, state: PlayerBroadcastState): void => cb(state)
      ipcRenderer.on(IPC_CHANNELS.PLAYER_STATE_SYNC, listener)
      return () => ipcRenderer.removeListener(IPC_CHANNELS.PLAYER_STATE_SYNC, listener)
    },
    sendCommand: (cmd: PlayerCommand): void => {
      ipcRenderer.send(IPC_CHANNELS.PLAYER_COMMAND, cmd)
    },
    onCommand: (cb: (cmd: PlayerCommand) => void): (() => void) => {
      const listener = (_e: Electron.IpcRendererEvent, cmd: PlayerCommand): void => cb(cmd)
      ipcRenderer.on(IPC_CHANNELS.PLAYER_COMMAND, listener)
      return () => ipcRenderer.removeListener(IPC_CHANNELS.PLAYER_COMMAND, listener)
    },
    onSystemMediaAction: (cb: (action: 'play-pause' | 'next' | 'prev') => void): (() => void) => {
      const listener = (_e: Electron.IpcRendererEvent, action: 'play-pause' | 'next' | 'prev'): void => cb(action)
      ipcRenderer.on(IPC_CHANNELS.SYSTEM_MEDIA_ACTION, listener)
      return () => ipcRenderer.removeListener(IPC_CHANNELS.SYSTEM_MEDIA_ACTION, listener)
    }
  },

  dialog: {
    pickFolder: (): Promise<string | null> => ipcRenderer.invoke(IPC_CHANNELS.DIALOG_PICK_FOLDER),
    pickImage: (): Promise<string | null> => ipcRenderer.invoke(IPC_CHANNELS.DIALOG_PICK_IMAGE),
    pickPlaylistFile: (): Promise<string | null> => ipcRenderer.invoke(IPC_CHANNELS.DIALOG_PICK_PLAYLIST_FILE),
    savePlaylistFile: (defaultName: string): Promise<string | null> =>
      ipcRenderer.invoke(IPC_CHANNELS.DIALOG_SAVE_PLAYLIST_FILE, defaultName),
    pickBackupFile: (): Promise<string | null> => ipcRenderer.invoke(IPC_CHANNELS.DIALOG_PICK_BACKUP_FILE),
    saveBackupFile: (): Promise<string | null> => ipcRenderer.invoke(IPC_CHANNELS.DIALOG_SAVE_BACKUP_FILE),
    pickLrcFile: (): Promise<string | null> => ipcRenderer.invoke(IPC_CHANNELS.DIALOG_PICK_LRC_FILE)
  },

  library: {
    addFolder: (folderPath: string) => ipcRenderer.invoke(IPC_CHANNELS.LIBRARY_ADD_FOLDER, { folderPath }),
    removeFolder: (folderId: string) => ipcRenderer.invoke(IPC_CHANNELS.LIBRARY_REMOVE_FOLDER, { folderId }),
    getFolders: () => ipcRenderer.invoke(IPC_CHANNELS.LIBRARY_GET_FOLDERS),
    scan: (folderId?: string) => ipcRenderer.invoke(IPC_CHANNELS.LIBRARY_SCAN, folderId ? { folderId } : undefined),
    getTracks: () => ipcRenderer.invoke(IPC_CHANNELS.LIBRARY_GET_TRACKS),
    getAlbums: () => ipcRenderer.invoke(IPC_CHANNELS.LIBRARY_GET_ALBUMS),
    getArtists: () => ipcRenderer.invoke(IPC_CHANNELS.LIBRARY_GET_ARTISTS),
    queryMood: (genres: string[]) => ipcRenderer.invoke(IPC_CHANNELS.LIBRARY_QUERY_MOOD, { genres }),
    onScanProgress: (cb: (progress: { folderId: string; scanned: number; total: number; currentFile: string; done: boolean }) => void): (() => void) => {
      const listener = (_e: Electron.IpcRendererEvent, data: { folderId: string; scanned: number; total: number; currentFile: string; done: boolean }): void => cb(data)
      ipcRenderer.on(IPC_CHANNELS.LIBRARY_SCAN_PROGRESS, listener)
      return () => ipcRenderer.removeListener(IPC_CHANNELS.LIBRARY_SCAN_PROGRESS, listener)
    },
    onTracksUpdated: (cb: () => void): (() => void) => {
      const listener = (): void => cb()
      ipcRenderer.on(IPC_CHANNELS.LIBRARY_TRACKS_UPDATED, listener)
      return () => ipcRenderer.removeListener(IPC_CHANNELS.LIBRARY_TRACKS_UPDATED, listener)
    }
  },

  online: {
    trending: (genre?: string) => ipcRenderer.invoke(IPC_CHANNELS.ONLINE_TRENDING, genre),
    newReleases: () => ipcRenderer.invoke(IPC_CHANNELS.ONLINE_NEW_RELEASES),
    search: (query: string) => ipcRenderer.invoke(IPC_CHANNELS.ONLINE_SEARCH, query),
    byGenre: (genre: string) => ipcRenderer.invoke(IPC_CHANNELS.ONLINE_BY_GENRE, genre)
  },

  downloads: {
    downloadTrack: (track: Track) => ipcRenderer.invoke(IPC_CHANNELS.DOWNLOAD_TRACK, track),
    list: () => ipcRenderer.invoke(IPC_CHANNELS.DOWNLOAD_LIST),
    remove: (trackId: string) => ipcRenderer.invoke(IPC_CHANNELS.DOWNLOAD_REMOVE, { trackId })
  },

  lyrics: {
    get: (trackId: string) => ipcRenderer.invoke(IPC_CHANNELS.LYRICS_GET, { trackId }),
    search: (query: string) => ipcRenderer.invoke(IPC_CHANNELS.LYRICS_SEARCH, query),
    importLrc: (trackId: string, filePath: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.LYRICS_IMPORT_LRC, { trackId, filePath })
  },

  playlists: {
    list: () => ipcRenderer.invoke(IPC_CHANNELS.PLAYLIST_LIST),
    get: (id: string) => ipcRenderer.invoke(IPC_CHANNELS.PLAYLIST_GET, { id }),
    create: (name: string, description = '') =>
      ipcRenderer.invoke(IPC_CHANNELS.PLAYLIST_CREATE, { name, description }),
    update: (id: string, patch: { name?: string; description?: string }) =>
      ipcRenderer.invoke(IPC_CHANNELS.PLAYLIST_UPDATE, { id, ...patch }),
    delete: (id: string) => ipcRenderer.invoke(IPC_CHANNELS.PLAYLIST_DELETE, { id }),
    addTracks: (playlistId: string, trackIds: string[]) =>
      ipcRenderer.invoke(IPC_CHANNELS.PLAYLIST_ADD_TRACKS, { playlistId, trackIds }),
    removeTrack: (playlistId: string, trackId: string, position: number) =>
      ipcRenderer.invoke(IPC_CHANNELS.PLAYLIST_REMOVE_TRACK, { playlistId, trackId, position }),
    reorderTracks: (playlistId: string, fromIndex: number, toIndex: number) =>
      ipcRenderer.invoke(IPC_CHANNELS.PLAYLIST_REORDER_TRACKS, { playlistId, fromIndex, toIndex }),
    setArtwork: (playlistId: string, imagePath: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.PLAYLIST_SET_ARTWORK, { playlistId, imagePath }),
    exportM3u: (playlistId: string, targetPath: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.PLAYLIST_EXPORT_M3U, { playlistId, targetPath }),
    importM3u: (filePath: string, name?: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.PLAYLIST_IMPORT_M3U, { filePath, name }),
    exportJson: (playlistId: string, targetPath: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.PLAYLIST_EXPORT_JSON, { playlistId, targetPath }),
    importJson: (filePath: string, name?: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.PLAYLIST_IMPORT_JSON, { filePath, name }),
    importSpotifyMetadata: (payload: { playlistName?: string; rawText?: string; spotifyUrl?: string }) =>
      ipcRenderer.invoke(IPC_CHANNELS.SPOTIFY_IMPORT_METADATA, payload)
  },

  favorites: {
    list: () => ipcRenderer.invoke(IPC_CHANNELS.FAVORITES_LIST),
    toggle: (trackId: string) => ipcRenderer.invoke(IPC_CHANNELS.FAVORITES_TOGGLE, { trackId })
  },

  queue: {
    load: (): Promise<QueueState> => ipcRenderer.invoke(IPC_CHANNELS.QUEUE_LOAD),
    save: (state: Omit<QueueState, 'updatedAt'>): Promise<void> =>
      ipcRenderer.invoke(IPC_CHANNELS.QUEUE_SAVE, state)
  },

  settings: {
    getAll: (): Promise<AppSettings> => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_GET_ALL),
    get: <K extends keyof AppSettings>(key: K): Promise<AppSettings[K]> =>
      ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_GET, { key }),
    set: (key: string, value: unknown): Promise<void> =>
      ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_SET, { key, value }),
    setMany: (entries: Record<string, unknown>): Promise<void> =>
      ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_SET_MANY, { entries })
  },

  stats: {
    recordPlay: (trackId: string, durationPlayedMs: number, completed: boolean, skipped: boolean) =>
      ipcRenderer.invoke(IPC_CHANNELS.STATS_RECORD_PLAY, { trackId, durationPlayedMs, completed, skipped }),
    getSummary: () => ipcRenderer.invoke(IPC_CHANNELS.STATS_GET_SUMMARY),
    recentlyPlayed: (limit = 20) => ipcRenderer.invoke(IPC_CHANNELS.STATS_RECENTLY_PLAYED, limit),
    history: (limit = 200) => ipcRenderer.invoke(IPC_CHANNELS.STATS_HISTORY, limit)
  },

  search: {
    query: (query: string) => ipcRenderer.invoke(IPC_CHANNELS.SEARCH_QUERY, { query }),
    getHistory: (): Promise<string[]> => ipcRenderer.invoke(IPC_CHANNELS.SEARCH_HISTORY_GET),
    clearHistory: (): Promise<void> => ipcRenderer.invoke(IPC_CHANNELS.SEARCH_HISTORY_CLEAR)
  },

  backup: {
    export: (targetPath: string): Promise<void> => ipcRenderer.invoke(IPC_CHANNELS.BACKUP_EXPORT, targetPath),
    restore: (filePath: string): Promise<{ playlistsRestored: number; favoritesRestored: number }> =>
      ipcRenderer.invoke(IPC_CHANNELS.BACKUP_RESTORE, filePath)
  },

  getVersion: (): Promise<string> => ipcRenderer.invoke('app:get-version')
}

contextBridge.exposeInMainWorld('sposhify', sposhifyApi)

export type SposhifyApi = typeof sposhifyApi
