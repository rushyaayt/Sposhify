import { create } from 'zustand'
import type { Playlist, PlaylistWithTracks } from '@shared/types/playlist'
import type { ListeningStatsSummary } from '@shared/types/stats'
import type { Album, Artist, Track, WatchedFolder } from '@shared/types/track'

export interface DownloadItem {
  trackId: string
  localFilePath: string
  fileSize: number
  license: string
  sourceUrl: string
  downloadedAt: number
}

interface LibraryState {
  tracks: Track[]
  albums: Album[]
  artists: Artist[]
  playlists: Playlist[]
  favorites: Track[]
  folders: WatchedFolder[]
  downloads: DownloadItem[]
  trending: Track[]
  newReleases: Track[]
  recentlyPlayed: Track[]
  stats: ListeningStatsSummary | null
  searchHistory: string[]
  scanProgress: { folderId: string; scanned: number; total: number; currentFile: string; done: boolean } | null
  loadingOnline: boolean

  refreshLibrary: () => Promise<void>
  refreshPlaylists: () => Promise<void>
  refreshFavorites: () => Promise<void>
  refreshStats: () => Promise<void>
  refreshOnlineDiscovery: () => Promise<void>
  addFolder: (folderPath: string) => Promise<void>
  removeFolder: (folderId: string) => Promise<void>
  rescanAll: () => Promise<void>
  toggleFavorite: (trackId: string) => Promise<void>
  downloadTrack: (track: Track) => Promise<void>
  removeDownload: (trackId: string) => Promise<void>
  getPlaylistDetails: (id: string) => Promise<PlaylistWithTracks | null>
  setScanProgress: (p: LibraryState['scanProgress']) => void
}

export const useLibraryStore = create<LibraryState>((set, get) => ({
  tracks: [],
  albums: [],
  artists: [],
  playlists: [],
  favorites: [],
  folders: [],
  downloads: [],
  trending: [],
  newReleases: [],
  recentlyPlayed: [],
  stats: null,
  searchHistory: [],
  scanProgress: null,
  loadingOnline: false,

  refreshLibrary: async () => {
    const [tracks, albums, artists, folders, downloads] = await Promise.all([
      window.sposhify.library.getTracks(),
      window.sposhify.library.getAlbums(),
      window.sposhify.library.getArtists(),
      window.sposhify.library.getFolders(),
      window.sposhify.downloads.list()
    ])
    set({ tracks, albums, artists, folders, downloads })
  },

  refreshPlaylists: async () => {
    const playlists = await window.sposhify.playlists.list()
    set({ playlists })
  },

  refreshFavorites: async () => {
    const favorites = await window.sposhify.favorites.list()
    set({ favorites })
  },

  refreshStats: async () => {
    const [stats, recentlyPlayed, searchHistory] = await Promise.all([
      window.sposhify.stats.getSummary(),
      window.sposhify.stats.recentlyPlayed(20),
      window.sposhify.search.getHistory()
    ])
    set({ stats, recentlyPlayed, searchHistory })
  },

  refreshOnlineDiscovery: async () => {
    set({ loadingOnline: true })
    try {
      const [trending, newReleases] = await Promise.all([
        window.sposhify.online.trending(),
        window.sposhify.online.newReleases()
      ])
      set({ trending, newReleases, loadingOnline: false })
    } catch {
      set({ loadingOnline: false })
    }
  },

  addFolder: async (folderPath) => {
    const folders = await window.sposhify.library.addFolder(folderPath)
    set({ folders })
    await get().refreshLibrary()
  },

  removeFolder: async (folderId) => {
    const folders = await window.sposhify.library.removeFolder(folderId)
    set({ folders })
    await get().refreshLibrary()
  },

  rescanAll: async () => {
    await window.sposhify.library.scan()
    await get().refreshLibrary()
  },

  toggleFavorite: async (trackId) => {
    const isFav = await window.sposhify.favorites.toggle(trackId)
    set((state) => ({
      tracks: state.tracks.map((t) => (t.id === trackId ? { ...t, isFavorite: isFav } : t)),
      trending: state.trending.map((t) => (t.id === trackId ? { ...t, isFavorite: isFav } : t)),
      newReleases: state.newReleases.map((t) => (t.id === trackId ? { ...t, isFavorite: isFav } : t))
    }))
    await get().refreshFavorites()
  },

  downloadTrack: async (track) => {
    await window.sposhify.downloads.downloadTrack(track)
    await get().refreshLibrary()
  },

  removeDownload: async (trackId) => {
    await window.sposhify.downloads.remove(trackId)
    await get().refreshLibrary()
  },

  getPlaylistDetails: (id) => window.sposhify.playlists.get(id),

  setScanProgress: (scanProgress) => set({ scanProgress })
}))
