export const IPC_CHANNELS = {
  // Window controls
  WINDOW_MINIMIZE: 'window:minimize',
  WINDOW_MAXIMIZE: 'window:maximize',
  WINDOW_CLOSE: 'window:close',
  WINDOW_IS_MAXIMIZED: 'window:is-maximized',
  WINDOW_MAXIMIZED_CHANGED: 'window:maximized-changed',

  // Dialogs
  DIALOG_PICK_FOLDER: 'dialog:pick-folder',
  DIALOG_PICK_IMAGE: 'dialog:pick-image',
  DIALOG_PICK_PLAYLIST_FILE: 'dialog:pick-playlist-file',
  DIALOG_SAVE_PLAYLIST_FILE: 'dialog:save-playlist-file',
  DIALOG_PICK_BACKUP_FILE: 'dialog:pick-backup-file',
  DIALOG_SAVE_BACKUP_FILE: 'dialog:save-backup-file',
  DIALOG_PICK_LRC_FILE: 'dialog:pick-lrc-file',

  // Library & Scanner
  LIBRARY_ADD_FOLDER: 'library:add-folder',
  LIBRARY_REMOVE_FOLDER: 'library:remove-folder',
  LIBRARY_GET_FOLDERS: 'library:get-folders',
  LIBRARY_SCAN: 'library:scan',
  LIBRARY_GET_TRACKS: 'library:get-tracks',
  LIBRARY_GET_ALBUMS: 'library:get-albums',
  LIBRARY_GET_ARTISTS: 'library:get-artists',
  LIBRARY_QUERY_MOOD: 'library:query-mood',
  LIBRARY_SCAN_PROGRESS: 'library:scan-progress',
  LIBRARY_TRACKS_UPDATED: 'library:tracks-updated',

  // Online Discovery & Legal Streaming
  ONLINE_SEARCH: 'online:search',
  ONLINE_TRENDING: 'online:trending',
  ONLINE_NEW_RELEASES: 'online:new-releases',
  ONLINE_BY_GENRE: 'online:by-genre',

  // Authorized Offline Downloads
  DOWNLOAD_TRACK: 'download:track',
  DOWNLOAD_LIST: 'download:list',
  DOWNLOAD_REMOVE: 'download:remove',
  DOWNLOAD_PROGRESS: 'download:progress',

  // Lyrics
  LYRICS_GET: 'lyrics:get',
  LYRICS_SEARCH: 'lyrics:search',
  LYRICS_IMPORT_LRC: 'lyrics:import-lrc',

  // Playlists
  PLAYLIST_LIST: 'playlist:list',
  PLAYLIST_GET: 'playlist:get',
  PLAYLIST_CREATE: 'playlist:create',
  PLAYLIST_UPDATE: 'playlist:update',
  PLAYLIST_DELETE: 'playlist:delete',
  PLAYLIST_ADD_TRACKS: 'playlist:add-tracks',
  PLAYLIST_REMOVE_TRACK: 'playlist:remove-track',
  PLAYLIST_REORDER_TRACKS: 'playlist:reorder-tracks',
  PLAYLIST_SET_ARTWORK: 'playlist:set-artwork',
  PLAYLIST_EXPORT_M3U: 'playlist:export-m3u',
  PLAYLIST_IMPORT_M3U: 'playlist:import-m3u',
  PLAYLIST_EXPORT_JSON: 'playlist:export-json',
  PLAYLIST_IMPORT_JSON: 'playlist:import-json',
  SPOTIFY_IMPORT_METADATA: 'playlist:spotify-import-metadata',

  // Favorites
  FAVORITES_LIST: 'favorites:list',
  FAVORITES_TOGGLE: 'favorites:toggle',

  // Queue & Playback Persistence
  QUEUE_LOAD: 'queue:load',
  QUEUE_SAVE: 'queue:save',

  // Settings
  SETTINGS_GET_ALL: 'settings:get-all',
  SETTINGS_GET: 'settings:get',
  SETTINGS_SET: 'settings:set',
  SETTINGS_SET_MANY: 'settings:set-many',

  // Stats
  STATS_RECORD_PLAY: 'stats:record-play',
  STATS_GET_SUMMARY: 'stats:get-summary',
  STATS_RECENTLY_PLAYED: 'stats:recently-played',
  STATS_HISTORY: 'stats:history',

  // Search
  SEARCH_QUERY: 'search:query',
  SEARCH_HISTORY_GET: 'search:history-get',
  SEARCH_HISTORY_CLEAR: 'search:history-clear',

  // Backup & Restore
  BACKUP_EXPORT: 'backup:export',
  BACKUP_RESTORE: 'backup:restore',

  // Secondary Windows & Cross-Window Player Sync
  MINI_PLAYER_TOGGLE: 'window:mini-player-toggle',
  MINI_PLAYER_CLOSE: 'window:mini-player-close',
  LYRICS_WINDOW_TOGGLE: 'window:lyrics-window-toggle',
  LYRICS_WINDOW_CLOSE: 'window:lyrics-window-close',
  PLAYER_STATE_BROADCAST: 'player:state-broadcast',
  PLAYER_STATE_SYNC: 'player:state-sync',
  PLAYER_COMMAND: 'player:command',

  // System events
  SYSTEM_MEDIA_ACTION: 'system:media-action'
} as const
