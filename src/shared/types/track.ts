export type SourceType = 'local' | 'audius' | 'archive' | 'download'

export interface Artist {
  id: string
  name: string
  sortName: string | null
  genres: string[]
  artworkPath: string | null
  sourceType: SourceType
  createdAt: number
  trackCount?: number
}

export interface Album {
  id: string
  title: string
  artistId: string | null
  artistName: string
  year: number | null
  genre: string | null
  artworkPath: string | null
  sourceType: SourceType
  createdAt: number
  trackCount?: number
}

export interface Track {
  id: string
  title: string
  artistId: string | null
  artistName: string
  albumId: string | null
  albumTitle: string
  genre: string
  moodTags: string[]
  durationMs: number
  trackNumber: number | null
  discNumber: number | null
  year: number | null
  bpm: number | null
  energy: number | null
  bitrate: number | null
  sampleRate: number | null
  codec: string | null
  filePath: string | null
  streamUrl: string | null
  artworkPath: string | null
  sourceType: SourceType
  downloadable: boolean
  license: string | null
  fileMtime: number | null
  fileSize: number | null
  createdAt: number
  updatedAt: number
  isFavorite?: boolean
}

export interface WatchedFolder {
  id: string
  folderPath: string
  enabled: boolean
  lastScanAt: number | null
  trackCount: number
}

export interface ScanProgress {
  folderId: string
  folderPath: string
  scanned: number
  total: number
  currentFile: string
  status: 'scanning' | 'complete' | 'error'
  error?: string
}

export interface LibraryUpdateEvent {
  type: 'add' | 'change' | 'unlink' | 'scan-complete'
  trackIds?: string[]
  folderPath?: string
}
