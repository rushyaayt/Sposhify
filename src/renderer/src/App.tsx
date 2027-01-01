import React, { useEffect, useMemo, useState } from 'react'
import { Download, Heart, Play, Trash2 } from 'lucide-react'
import { PlayerBar } from './components/player/PlayerBar'
import { RightDrawer } from './components/panels/RightDrawer'
import { Sidebar, type NavRoute } from './components/layout/Sidebar'
import { Titlebar } from './components/layout/Titlebar'
import { TrackRow } from './components/common/TrackRow'
import { MusicUniverse } from './components/universe/MusicUniverse'
import { DesktopLyricsWindow } from './pages/DesktopLyricsWindow'
import { DiscoverPage } from './pages/DiscoverPage'
import { EqualizerPage } from './pages/EqualizerPage'
import { HomePage } from './pages/HomePage'
import { LibraryPage } from './pages/LibraryPage'
import { MiniPlayerWindow } from './pages/MiniPlayerWindow'
import { PlaylistPage } from './pages/PlaylistPage'
import { SearchPage } from './pages/SearchPage'
import { SettingsPage } from './pages/SettingsPage'
import { StatsPage } from './pages/StatsPage'
import { useLibraryStore } from './store/libraryStore'
import { usePlayerStore } from './store/playerStore'
import { useSettingsStore } from './store/settingsStore'

const MainApp: React.FC = () => {
  const [route, setRoute] = useState<NavRoute>({ view: 'home' })
  const [drawer, setDrawer] = useState<'queue' | 'lyrics' | null>(null)

  const { loadSettings } = useSettingsStore()
  const {
    tracks,
    favorites,
    downloads,
    playlists,
    trending,
    refreshLibrary,
    refreshPlaylists,
    refreshFavorites,
    refreshStats,
    removeDownload,
    setScanProgress
  } = useLibraryStore()
  const { initEngine, playTrack, errorMessage } = usePlayerStore()

  useEffect(() => {
    const boot = async (): Promise<void> => {
      await loadSettings()
      await Promise.all([refreshLibrary(), refreshPlaylists(), refreshFavorites(), refreshStats()])
      await initEngine()
    }
    void boot()

    const unsubProgress = window.sposhify.library.onScanProgress((p) => {
      setScanProgress(p)
    })
    const unsubTracks = window.sposhify.library.onTracksUpdated(() => {
      void refreshLibrary()
    })

    return () => {
      unsubProgress()
      unsubTracks()
    }
  }, [initEngine, loadSettings, refreshFavorites, refreshLibrary, refreshPlaylists, refreshStats, setScanProgress])

  const universeCatalog = useMemo(() => {
    const map = new Map(tracks.map((t) => [t.id, t]))
    for (const t of trending) {
      if (!map.has(t.id)) map.set(t.id, t)
    }
    return Array.from(map.values())
  }, [tracks, trending])

  const handleCreatePlaylist = async (name: string): Promise<void> => {
    const created = await window.sposhify.playlists.create(name)
    await refreshPlaylists()
    setRoute({ view: 'playlist', id: created.id })
  }

  return (
    <div
      className="flex h-screen w-screen flex-col overflow-hidden"
      style={{
        background:
          'radial-gradient(circle at 15% 15%, var(--accent-soft), transparent 45%), radial-gradient(circle at 85% 20%, rgba(99, 102, 241, 0.14), transparent 40%), var(--bg-app)'
      }}
    >
      <Titlebar />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <Sidebar
          route={route}
          onNavigate={setRoute}
          playlists={playlists}
          onCreatePlaylist={handleCreatePlaylist}
        />

        <main className="min-w-0 flex-1 overflow-y-auto p-6">
          {errorMessage && (
            <div className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/15 px-4 py-2 text-xs text-rose-200">
              {errorMessage}
            </div>
          )}

          {route.view === 'home' && <HomePage onNavigate={setRoute} />}
          {route.view === 'discover' && <DiscoverPage onNavigate={setRoute} />}
          {route.view === 'universe' && (
            <div className="h-[calc(100vh-11rem)]">
              <MusicUniverse
                tracks={universeCatalog}
                onOpenArtist={(artistName) => setRoute({ view: 'artist', artistName })}
              />
            </div>
          )}
          {route.view === 'search' && <SearchPage onNavigate={setRoute} />}
          {route.view === 'library' && <LibraryPage onNavigate={setRoute} />}
          {route.view === 'equalizer' && <EqualizerPage />}
          {route.view === 'stats' && <StatsPage />}
          {route.view === 'settings' && <SettingsPage />}
          {route.view === 'playlist' && <PlaylistPage playlistId={route.id} onNavigate={setRoute} />}

          {route.view === 'favorites' && (
            <div className="space-y-5 pb-8">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/20 text-rose-400">
                    <Heart className="h-6 w-6" fill="currentColor" />
                  </div>
                  <div>
                    <h1 className="text-2xl font-bold">Liked Songs</h1>
                    <p className="text-xs text-slate-400">{favorites.length} favorite tracks</p>
                  </div>
                </div>
                {favorites[0] && (
                  <button
                    onClick={() => void playTrack(favorites[0]!, favorites)}
                    className="flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-bold text-black"
                    style={{ background: 'var(--accent)' }}
                  >
                    <Play className="h-3.5 w-3.5" fill="currentColor" /> Play All
                  </button>
                )}
              </div>
              <div className="glass-panel space-y-1 rounded-2xl p-2">
                {favorites.length === 0 ? (
                  <div className="p-8 text-center text-sm text-slate-400">No liked songs yet.</div>
                ) : (
                  favorites.map((t, i) => (
                    <TrackRow
                      key={t.id}
                      track={t}
                      index={i}
                      queueContext={favorites}
                      onArtistClick={(artistName) => setRoute({ view: 'artist', artistName })}
                    />
                  ))
                )}
              </div>
            </div>
          )}

          {route.view === 'downloads' && (
            <div className="space-y-5 pb-8">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-400">
                  <Download className="h-6 w-6" />
                </div>
                <div>
                  <h1 className="text-2xl font-bold">Offline Downloads</h1>
                  <p className="text-xs text-slate-400">
                    Authorized Creative Commons & free-to-download tracks stored locally for offline playback
                  </p>
                </div>
              </div>
              <div className="glass-panel space-y-1 rounded-2xl p-2">
                {downloads.length === 0 ? (
                  <div className="p-8 text-center text-sm text-slate-400">
                    No offline downloads yet. Look for the download icon on authorized tracks in Discover.
                  </div>
                ) : (
                  downloads.map((d) => {
                    const trk = tracks.find((t) => t.id === d.trackId)
                    return (
                      <div key={d.trackId} className="flex items-center justify-between rounded-xl px-3 py-2 hover:bg-white/5">
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-semibold">{trk?.title ?? d.trackId}</div>
                          <div className="truncate text-xs text-slate-400">
                            {trk?.artistName ?? 'Offline Track'} • {(d.fileSize / 1024 / 1024).toFixed(2)} MB • {d.license}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {trk && (
                            <button
                              onClick={() => void playTrack(trk, [trk])}
                              className="rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold hover:bg-white/20"
                            >
                              Play
                            </button>
                          )}
                          <button
                            onClick={() => void removeDownload(d.trackId)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                            title="Remove Download"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            </div>
          )}

          {route.view === 'artist' && (
            <div className="space-y-5 pb-8">
              {(() => {
                const artistTracks = universeCatalog.filter(
                  (t) => t.artistName.toLowerCase() === route.artistName.toLowerCase()
                )
                return (
                  <>
                    <div className="glass-panel flex items-center justify-between rounded-3xl p-6">
                      <div>
                        <div className="text-xs font-semibold uppercase tracking-wider text-emerald-400">Artist</div>
                        <h1 className="text-3xl font-extrabold">{route.artistName}</h1>
                        <p className="text-xs text-slate-400">{artistTracks.length} tracks</p>
                      </div>
                      {artistTracks[0] && (
                        <button
                          onClick={() => void playTrack(artistTracks[0]!, artistTracks)}
                          className="flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-bold text-black"
                          style={{ background: 'var(--accent)' }}
                        >
                          <Play className="h-4 w-4" fill="currentColor" /> Play Artist
                        </button>
                      )}
                    </div>
                    <div className="glass-panel space-y-1 rounded-2xl p-2">
                      {artistTracks.map((t, i) => (
                        <TrackRow key={t.id} track={t} index={i} queueContext={artistTracks} />
                      ))}
                    </div>
                  </>
                )
              })()}
            </div>
          )}

          {route.view === 'album' && (
            <div className="space-y-5 pb-8">
              {(() => {
                const albumTracks = tracks.filter((t) => t.albumTitle === route.albumTitle)
                return (
                  <>
                    <div className="glass-panel flex items-center justify-between rounded-3xl p-6">
                      <div>
                        <div className="text-xs font-semibold uppercase tracking-wider text-indigo-400">Album</div>
                        <h1 className="text-3xl font-extrabold">{route.albumTitle}</h1>
                        <p className="text-xs text-slate-400">
                          {route.artistName} • {albumTracks.length} tracks
                        </p>
                      </div>
                      {albumTracks[0] && (
                        <button
                          onClick={() => void playTrack(albumTracks[0]!, albumTracks)}
                          className="flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-bold text-black"
                          style={{ background: 'var(--accent)' }}
                        >
                          <Play className="h-4 w-4" fill="currentColor" /> Play Album
                        </button>
                      )}
                    </div>
                    <div className="glass-panel space-y-1 rounded-2xl p-2">
                      {albumTracks.map((t, i) => (
                        <TrackRow
                          key={t.id}
                          track={t}
                          index={i}
                          queueContext={albumTracks}
                          onArtistClick={(artistName) => setRoute({ view: 'artist', artistName })}
                        />
                      ))}
                    </div>
                  </>
                )
              })()}
            </div>
          )}
        </main>

        <RightDrawer mode={drawer} onClose={() => setDrawer(null)} />
      </div>

      <PlayerBar
        onOpenQueue={() => setDrawer((d) => (d === 'queue' ? null : 'queue'))}
        onOpenLyrics={() => setDrawer((d) => (d === 'lyrics' ? null : 'lyrics'))}
        onOpenEqualizer={() => setRoute({ view: 'equalizer' })}
      />
    </div>
  )
}

export const App: React.FC = () => {
  const hash = window.location.hash
  if (hash === '#/mini') return <MiniPlayerWindow />
  if (hash === '#/lyrics') return <DesktopLyricsWindow />
  return <MainApp />
}
