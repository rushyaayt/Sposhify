import React, { useState } from 'react'
import { Download, Heart, ListPlus, Play, Plus, Radio } from 'lucide-react'
import type { Track } from '@shared/types/track'
import { formatDurationMs } from '@shared/utils/format'
import { useLibraryStore } from '../../store/libraryStore'
import { usePlayerStore } from '../../store/playerStore'
import { getTrackArtworkSrc } from '../../utils/media'

interface TrackRowProps {
  track: Track
  index?: number
  queueContext?: Track[]
  onArtistClick?: (artistName: string) => void
}

export const TrackRow: React.FC<TrackRowProps> = ({
  track,
  index,
  queueContext,
  onArtistClick
}) => {
  const { currentTrack, isPlaying, playTrack, addToQueue, startRadio } = usePlayerStore()
  const { playlists, toggleFavorite, downloadTrack, refreshPlaylists } = useLibraryStore()
  const [showPlaylistMenu, setShowPlaylistMenu] = useState(false)
  const [downloading, setDownloading] = useState(false)

  const active = currentTrack?.id === track.id
  const art = getTrackArtworkSrc(track)

  const handleDownload = async (e: React.MouseEvent): Promise<void> => {
    e.stopPropagation()
    setDownloading(true)
    try {
      await downloadTrack(track)
    } finally {
      setDownloading(false)
    }
  }

  const handleAddToPlaylist = async (playlistId: string): Promise<void> => {
    await window.sposhify.playlists.addTracks(playlistId, [track.id])
    await refreshPlaylists()
    setShowPlaylistMenu(false)
  }

  return (
    <div
      onDoubleClick={() => void playTrack(track, queueContext)}
      className={`group relative flex items-center gap-3 rounded-xl px-3 py-2 transition ${
        active ? 'bg-white/15 ring-1 ring-emerald-400/40' : 'hover:bg-white/5'
      }`}
    >
      <div className="w-6 text-center text-xs text-slate-500">
        <button
          onClick={() => void playTrack(track, queueContext)}
          className="hidden group-hover:inline-flex text-white"
          title="Play"
        >
          <Play className="h-3.5 w-3.5" fill="currentColor" />
        </button>
        <span className={`group-hover:hidden ${active && isPlaying ? 'text-emerald-400 font-bold' : ''}`}>
          {index !== undefined ? index + 1 : '♪'}
        </span>
      </div>

      <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-white/10">
        {art ? (
          <img src={art} alt={track.title} className="h-full w-full object-cover" loading="lazy" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-[10px] font-bold text-slate-400">
            ♪
          </div>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className={`truncate text-sm font-medium ${active ? 'text-emerald-400' : 'text-white'}`}>
          {track.title}
        </div>
        <div className="flex items-center gap-2 truncate text-xs text-slate-400">
          <button
            onClick={() => onArtistClick?.(track.artistName)}
            className="truncate hover:text-white hover:underline"
          >
            {track.artistName}
          </button>
          <span>•</span>
          <span className="truncate">{track.albumTitle}</span>
        </div>
      </div>

      <span className="hidden rounded-full bg-white/5 px-2 py-0.5 text-[10px] uppercase tracking-wide text-slate-400 sm:inline-block">
        {track.sourceType}
      </span>

      <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100">
        <button
          onClick={() => void toggleFavorite(track.id)}
          title="Like"
          className={`rounded-md p-1.5 hover:bg-white/10 ${track.isFavorite ? 'text-rose-400' : 'text-slate-400'}`}
        >
          <Heart className="h-3.5 w-3.5" fill={track.isFavorite ? 'currentColor' : 'none'} />
        </button>

        {track.downloadable && track.sourceType !== 'local' && track.sourceType !== 'download' && (
          <button
            onClick={(e) => void handleDownload(e)}
            disabled={downloading}
            title="Download Authorized Track for Offline Playback"
            className="rounded-md p-1.5 text-emerald-400 hover:bg-white/10 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
          </button>
        )}

        <button
          onClick={() => addToQueue(track)}
          title="Add to Queue"
          className="rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>

        <button
          onClick={() => void startRadio(track)}
          title="Start Radio"
          className="rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-emerald-400"
        >
          <Radio className="h-3.5 w-3.5" />
        </button>

        <div className="relative">
          <button
            onClick={() => setShowPlaylistMenu((v) => !v)}
            title="Add to Playlist"
            className="rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <ListPlus className="h-3.5 w-3.5" />
          </button>
          {showPlaylistMenu && (
            <div className="glass-elevated absolute right-0 top-8 z-50 w-44 rounded-xl p-1.5 shadow-2xl">
              <div className="px-2 py-1 text-[10px] font-semibold uppercase text-slate-400">Add to Playlist</div>
              {playlists.length === 0 ? (
                <div className="px-2 py-1 text-xs text-slate-500">No playlists yet</div>
              ) : (
                playlists.map((pl) => (
                  <button
                    key={pl.id}
                    onClick={() => void handleAddToPlaylist(pl.id)}
                    className="block w-full truncate rounded-lg px-2 py-1.5 text-left text-xs hover:bg-white/10"
                  >
                    {pl.name}
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      <div className="w-12 text-right text-xs tabular-nums text-slate-400">
        {formatDurationMs(track.durationMs)}
      </div>
    </div>
  )
}
