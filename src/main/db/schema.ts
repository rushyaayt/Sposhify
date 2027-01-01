export const SCHEMA_VERSION = 1

export const SCHEMA_DDL = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY,
  applied_at INTEGER NOT NULL
);

-- 1. Artists
CREATE TABLE IF NOT EXISTS artists (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  sort_name TEXT,
  genres_json TEXT NOT NULL DEFAULT '[]',
  artwork_path TEXT,
  source_type TEXT NOT NULL DEFAULT 'local',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_artists_name ON artists(name);

-- 2. Albums
CREATE TABLE IF NOT EXISTS albums (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  artist_id TEXT REFERENCES artists(id) ON DELETE SET NULL,
  artist_name TEXT NOT NULL,
  year INTEGER,
  genre TEXT,
  artwork_path TEXT,
  source_type TEXT NOT NULL DEFAULT 'local',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_albums_title ON albums(title);
CREATE INDEX IF NOT EXISTS idx_albums_artist ON albums(artist_id);

-- 3. Tracks
CREATE TABLE IF NOT EXISTS tracks (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  artist_id TEXT REFERENCES artists(id) ON DELETE SET NULL,
  artist_name TEXT NOT NULL,
  album_id TEXT REFERENCES albums(id) ON DELETE SET NULL,
  album_title TEXT NOT NULL DEFAULT 'Unknown Album',
  genre TEXT NOT NULL DEFAULT 'Unknown',
  mood_tags_json TEXT NOT NULL DEFAULT '[]',
  duration_ms INTEGER NOT NULL DEFAULT 0,
  track_number INTEGER,
  disc_number INTEGER,
  year INTEGER,
  bpm REAL,
  energy REAL,
  bitrate INTEGER,
  sample_rate INTEGER,
  codec TEXT,
  file_path TEXT,
  stream_url TEXT,
  artwork_path TEXT,
  source_type TEXT NOT NULL DEFAULT 'local',
  downloadable INTEGER NOT NULL DEFAULT 0,
  license TEXT,
  file_mtime INTEGER,
  file_size INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tracks_title ON tracks(title);
CREATE INDEX IF NOT EXISTS idx_tracks_artist ON tracks(artist_name);
CREATE INDEX IF NOT EXISTS idx_tracks_genre ON tracks(genre);
CREATE INDEX IF NOT EXISTS idx_tracks_source ON tracks(source_type);
CREATE UNIQUE INDEX IF NOT EXISTS idx_tracks_filepath ON tracks(file_path) WHERE file_path IS NOT NULL;

-- 4. Playlists
CREATE TABLE IF NOT EXISTS playlists (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  cover_path TEXT,
  source_origin TEXT NOT NULL DEFAULT 'user',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

-- 5. Playlist Tracks
CREATE TABLE IF NOT EXISTS playlist_tracks (
  playlist_id TEXT NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
  track_id TEXT NOT NULL REFERENCES tracks(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  added_at INTEGER NOT NULL,
  PRIMARY KEY (playlist_id, track_id, position)
);
CREATE INDEX IF NOT EXISTS idx_playlist_tracks_order ON playlist_tracks(playlist_id, position);

-- 6. Favorites
CREATE TABLE IF NOT EXISTS favorites (
  track_id TEXT PRIMARY KEY REFERENCES tracks(id) ON DELETE CASCADE,
  added_at INTEGER NOT NULL
);

-- 7. Listening History
CREATE TABLE IF NOT EXISTS listening_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  track_id TEXT NOT NULL REFERENCES tracks(id) ON DELETE CASCADE,
  played_at INTEGER NOT NULL,
  duration_played_ms INTEGER NOT NULL DEFAULT 0,
  completed INTEGER NOT NULL DEFAULT 0,
  skipped INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_history_played_at ON listening_history(played_at);
CREATE INDEX IF NOT EXISTS idx_history_track ON listening_history(track_id);

-- 8. Queue State (Singleton row id = 1)
CREATE TABLE IF NOT EXISTS queue_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  items_json TEXT NOT NULL DEFAULT '[]',
  shuffled_indexes_json TEXT NOT NULL DEFAULT '[]',
  current_index INTEGER NOT NULL DEFAULT -1,
  position_ms INTEGER NOT NULL DEFAULT 0,
  shuffle_mode TEXT NOT NULL DEFAULT 'none',
  repeat_mode TEXT NOT NULL DEFAULT 'none',
  updated_at INTEGER NOT NULL
);

-- 9. App Settings (Key-Value JSON)
CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

-- 10. Watched Folders
CREATE TABLE IF NOT EXISTS watched_folders (
  id TEXT PRIMARY KEY,
  folder_path TEXT NOT NULL UNIQUE,
  enabled INTEGER NOT NULL DEFAULT 1,
  last_scan_at INTEGER,
  track_count INTEGER NOT NULL DEFAULT 0
);

-- 11. Offline Downloads
CREATE TABLE IF NOT EXISTS offline_downloads (
  track_id TEXT PRIMARY KEY REFERENCES tracks(id) ON DELETE CASCADE,
  local_file_path TEXT NOT NULL,
  file_size INTEGER NOT NULL DEFAULT 0,
  license TEXT NOT NULL,
  source_url TEXT NOT NULL,
  downloaded_at INTEGER NOT NULL
);

-- 12. Search History
CREATE TABLE IF NOT EXISTS search_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  query TEXT NOT NULL UNIQUE,
  searched_at INTEGER NOT NULL
);

-- 13. Lyrics Cache
CREATE TABLE IF NOT EXISTS lyrics_cache (
  track_id TEXT PRIMARY KEY REFERENCES tracks(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,
  is_synced INTEGER NOT NULL DEFAULT 0,
  raw_lrc TEXT NOT NULL,
  fetched_at INTEGER NOT NULL
);
`
