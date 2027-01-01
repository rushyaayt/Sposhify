import React, { useState } from 'react'
import { FolderPlus, Play, RefreshCw } from 'lucide-react'
import { useLibraryStore } from '../store/libraryStore'
import { usePlayerStore } from '../store/playerStore'
import { toRendererMediaUrl } from '../utils/media'
import { TrackRow } from '../components/common/TrackRow'
import type { NavRoute } from '../components/layout/Sidebar'

export const LibraryPage: React.FC<{ onNavigate: (route: NavRoute) => void }> = ({ onNavigate }) => {
  const { tracks, albums, artists, scanProgress, addFolder, rescanAll } = useLibraryStore()
  const { playTrack } = usePlayerStore()
  const [tab, setTab] = useState<'songs' | 'albums' | 'artists'>('songs')

  const handleAddFolder = async (): Promise<void> => {
    const dir = await window.sposhify.dialog.pickFolder()
    if (dir) await addFolder(dir)
  }

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Local Music Library</h1>
          <p className="text-xs text-slate-400">
            {tracks.length} tracks • {albums.length} albums • {artists.length} artists
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => void handleAddFolder()}
            className="flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-black"
            style={{ background: 'var(--accent)' }}
          >
            <FolderPlus className="h-4 w-4" /> Add Folder
          </button>
          <button
            onClick={() => void rescanAll()}
            className="flex items-center gap-1.5 rounded-xl bg-white/10 px-3.5 py-2 text-xs font-semibold hover:bg-white/20"
          >
            <RefreshCw className="h-4 w-4" /> Rescan
          </button>
        </div>
      </div>

      {scanProgress && !scanProgress.done && (
        <div className="glass-panel rounded-xl p-3 text-xs">
          <div className="flex justify-between text-slate-300">
            <span>Scanning: {scanProgress.currentFile}</span>
            <span>
              {scanProgress.scanned} / {scanProgress.total}
            </span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full transition-all"
              style={{
                width: `${scanProgress.total > 0 ? (scanProgress.scanned / scanProgress.total) * 100 : 0}%`,
                background: 'var(--accent)'
              }}
            />
          </div>
        </div>
      )}

      <div className="flex gap-2">
        {(['songs', 'albums', 'artists'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold capitalize ${
              tab === t ? 'bg-white text-black' : 'bg-white/10 text-slate-300'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'songs' && (
        <div className="glass-panel space-y-1 rounded-2xl p-2">
          {tracks.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-400">
              No local tracks yet. Click "Add Folder" to scan `.mp3`, `.flac`, `.wav`, `.ogg`, or `.m4a` files.
            </div>
          ) : (
            tracks.map((track, idx) => (
              <TrackRow
                key={track.id}
                track={track}
                index={idx}
                queueContext={tracks}
                onArtistClick={(artistName) => onNavigate({ view: 'artist', artistName })}
              />
            ))
          )}
        </div>
      )}

      {tab === 'albums' && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {albums.map((alb) => {
            const art = toRendererMediaUrl(alb.artworkPath)
            return (
              <button
                key={alb.id}
                onClick={() =>
                  onNavigate({
                    view: 'album',
                    albumId: alb.id,
                    albumTitle: alb.title,
                    artistName: alb.artistName
                  })
                }
                className="glass-panel group rounded-2xl p-3 text-left transition hover:bg-white/10"
              >
                <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-white/10">
                  {art ? (
                    <img src={art} alt={alb.title} className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-2xl font-bold text-slate-500">
                      ♪
                    </div>
                  )}
                  <div
                    onClick={(e) => {
                      e.stopPropagation()
                      const albTracks = tracks.filter((t) => t.albumTitle === alb.title)
                      if (albTracks[0]) void playTrack(albTracks[0], albTracks)
                    }}
                    className="absolute bottom-2 right-2 flex h-9 w-9 items-center justify-center rounded-full text-black opacity-0 shadow-lg transition group-hover:opacity-100"
                    style={{ background: 'var(--accent)' }}
                  >
                    <Play className="h-4 w-4 translate-x-0.5" fill="currentColor" />
                  </div>
                </div>
                <div className="mt-2.5 truncate text-sm font-semibold">{alb.title}</div>
                <div className="truncate text-xs text-slate-400">{alb.artistName}</div>
              </button>
            )
          })}
        </div>
      )}

      {tab === 'artists' && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {artists.map((art) => {
            const img = toRendererMediaUrl(art.artworkPath)
            return (
              <button
                key={art.id}
                onClick={() => onNavigate({ view: 'artist', artistName: art.name })}
                className="glass-panel rounded-2xl p-4 text-center transition hover:bg-white/10"
              >
                <div className="mx-auto h-24 w-24 overflow-hidden rounded-full bg-white/10">
                  {img ? (
                    <img src={img} alt={art.name} className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-2xl font-bold text-slate-400">
                      {art.name.slice(0, 1).toUpperCase()}
                    </div>
                  )}
                </div>
                <div className="mt-3 truncate text-sm font-semibold">{art.name}</div>
                <div className="text-xs text-slate-400">{art.trackCount ?? 0} tracks</div>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
