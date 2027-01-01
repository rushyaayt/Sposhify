import React, { useEffect, useState } from 'react'
import { ArrowDown, ArrowUp, Download, Image as ImageIcon, Play, Share2, Trash2, Upload } from 'lucide-react'
import type { PlaylistWithTracks } from '@shared/types/playlist'
import { useLibraryStore } from '../store/libraryStore'
import { usePlayerStore } from '../store/playerStore'
import { toRendererMediaUrl } from '../utils/media'
import { TrackRow } from '../components/common/TrackRow'
import type { NavRoute } from '../components/layout/Sidebar'

interface PlaylistPageProps {
  playlistId: string
  onNavigate: (route: NavRoute) => void
}

export const PlaylistPage: React.FC<PlaylistPageProps> = ({ playlistId, onNavigate }) => {
  const { refreshPlaylists } = useLibraryStore()
  const { playTrack } = usePlayerStore()
  const [playlist, setPlaylist] = useState<PlaylistWithTracks | null>(null)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
  const [showSpotifyModal, setShowSpotifyModal] = useState(false)
  const [spotifyUrl, setSpotifyUrl] = useState('')
  const [spotifyRaw, setSpotifyRaw] = useState('')
  const [spotifyName, setSpotifyName] = useState('')

  const load = async (): Promise<void> => {
    const data = await window.sposhify.playlists.get(playlistId)
    setPlaylist(data)
  }

  useEffect(() => {
    void load()
  }, [playlistId])

  if (!playlist) {
    return <div className="p-8 text-sm text-slate-400">Loading playlist...</div>
  }

  const cover = toRendererMediaUrl(playlist.coverPath)

  const handleSetArtwork = async (): Promise<void> => {
    const img = await window.sposhify.dialog.pickImage()
    if (!img) return
    const updated = await window.sposhify.playlists.setArtwork(playlist.id, img)
    setPlaylist(updated)
    await refreshPlaylists()
  }

  const handleExport = async (): Promise<void> => {
    const target = await window.sposhify.dialog.savePlaylistFile(`${playlist.name}.json`)
    if (!target) return
    if (target.toLowerCase().endsWith('.m3u')) {
      await window.sposhify.playlists.exportM3u(playlist.id, target)
    } else {
      await window.sposhify.playlists.exportJson(playlist.id, target)
    }
    setStatusMsg('Playlist exported successfully.')
  }

  const handleImportFile = async (): Promise<void> => {
    const file = await window.sposhify.dialog.pickPlaylistFile()
    if (!file) return
    const res = file.toLowerCase().endsWith('.m3u') || file.toLowerCase().endsWith('.m3u8')
      ? await window.sposhify.playlists.importM3u(file)
      : await window.sposhify.playlists.importJson(file)
    await refreshPlaylists()
    onNavigate({ view: 'playlist', id: res.playlist.id })
  }

  const handleCopyShareLink = async (): Promise<void> => {
    const shareData = {
      sposhifyPlaylist: playlist.name,
      tracks: playlist.tracks.map((t) => `${t.artistName} - ${t.title}`)
    }
    await navigator.clipboard.writeText(JSON.stringify(shareData, null, 2))
    setStatusMsg('Playlist share data copied to clipboard!')
  }

  const handleSpotifyImport = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    const res = await window.sposhify.playlists.importSpotifyMetadata({
      playlistName: spotifyName || undefined,
      spotifyUrl: spotifyUrl || undefined,
      rawText: spotifyRaw || undefined
    })
    setShowSpotifyModal(false)
    await refreshPlaylists()
    onNavigate({ view: 'playlist', id: res.playlist.id })
  }

  const handleMove = async (from: number, to: number): Promise<void> => {
    const updated = await window.sposhify.playlists.reorderTracks(playlist.id, from, to)
    setPlaylist(updated)
  }

  const handleRemove = async (trackId: string, pos: number): Promise<void> => {
    const updated = await window.sposhify.playlists.removeTrack(playlist.id, trackId, pos)
    setPlaylist(updated)
    await refreshPlaylists()
  }

  const handleDeletePlaylist = async (): Promise<void> => {
    await window.sposhify.playlists.delete(playlist.id)
    await refreshPlaylists()
    onNavigate({ view: 'home' })
  }

  return (
    <div className="space-y-6 pb-8">
      <div className="glass-panel flex flex-col gap-5 rounded-3xl p-6 sm:flex-row sm:items-end">
        <button
          onClick={() => void handleSetArtwork()}
          title="Change Playlist Artwork"
          className="group relative h-40 w-40 shrink-0 overflow-hidden rounded-2xl bg-white/10 shadow-xl"
        >
          {cover ? (
            <img src={cover} alt={playlist.name} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-emerald-500/30 to-indigo-500/30 text-3xl font-bold">
              ♪
            </div>
          )}
          <div className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 transition group-hover:opacity-100">
            <ImageIcon className="h-6 w-6 text-white" />
          </div>
        </button>

        <div className="flex-1 space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
            {playlist.sourceOrigin.replace('_', ' ')} Playlist
          </div>
          <h1 className="text-3xl font-extrabold">{playlist.name}</h1>
          <p className="text-xs text-slate-400">{playlist.tracks.length} tracks</p>

          <div className="flex flex-wrap gap-2 pt-2">
            {playlist.tracks[0] && (
              <button
                onClick={() => void playTrack(playlist.tracks[0]!, playlist.tracks)}
                className="flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-bold text-black"
                style={{ background: 'var(--accent)' }}
              >
                <Play className="h-3.5 w-3.5" fill="currentColor" /> Play
              </button>
            )}
            <button onClick={() => void handleExport()} className="flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-2 text-xs hover:bg-white/20">
              <Download className="h-3.5 w-3.5" /> Export M3U/JSON
            </button>
            <button onClick={() => void handleImportFile()} className="flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-2 text-xs hover:bg-white/20">
              <Upload className="h-3.5 w-3.5" /> Import File
            </button>
            <button onClick={() => setShowSpotifyModal(true)} className="flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3.5 py-2 text-xs text-emerald-300 hover:bg-emerald-500/30">
              Spotify Metadata Import
            </button>
            <button onClick={() => void handleCopyShareLink()} className="flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-2 text-xs hover:bg-white/20">
              <Share2 className="h-3.5 w-3.5" /> Share
            </button>
            <button onClick={() => void handleDeletePlaylist()} className="flex items-center gap-1.5 rounded-full bg-rose-500/20 px-3.5 py-2 text-xs text-rose-300 hover:bg-rose-500/30">
              <Trash2 className="h-3.5 w-3.5" /> Delete
            </button>
          </div>
          {statusMsg && <div className="text-xs text-emerald-400">{statusMsg}</div>}
        </div>
      </div>

      <div className="glass-panel space-y-1 rounded-2xl p-2">
        {playlist.tracks.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-400">
            This playlist is empty. Add songs from your Library or Discover!
          </div>
        ) : (
          playlist.tracks.map((track, idx) => (
            <div key={`${track.id}_${idx}`} className="flex items-center gap-1">
              <div className="flex-1">
                <TrackRow
                  track={track}
                  index={idx}
                  queueContext={playlist.tracks}
                  onArtistClick={(artistName) => onNavigate({ view: 'artist', artistName })}
                />
              </div>
              <button
                disabled={idx === 0}
                onClick={() => void handleMove(idx, idx - 1)}
                className="rounded p-1 text-slate-400 hover:bg-white/10 disabled:opacity-30"
                title="Move Up"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button
                disabled={idx === playlist.tracks.length - 1}
                onClick={() => void handleMove(idx, idx + 1)}
                className="rounded p-1 text-slate-400 hover:bg-white/10 disabled:opacity-30"
                title="Move Down"
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => void handleRemove(track.id, idx)}
                className="rounded p-1 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                title="Remove"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))
        )}
      </div>

      {showSpotifyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <form onSubmit={handleSpotifyImport} className="glass-elevated w-full max-w-lg space-y-4 rounded-2xl p-6">
            <h2 className="text-lg font-bold">Spotify Playlist Metadata Import</h2>
            <p className="text-xs text-slate-400">
              Imports playlist metadata (track titles & artists) from a public Spotify playlist URL or exported CSV/JSON/text list and matches them to your local library and legal free streams. No DRM or protected audio is bypassed.
            </p>
            <input
              value={spotifyName}
              onChange={(e) => setSpotifyName(e.target.value)}
              placeholder="Playlist Name (optional)"
              className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-sm outline-none"
            />
            <input
              value={spotifyUrl}
              onChange={(e) => setSpotifyUrl(e.target.value)}
              placeholder="Public Spotify Playlist URL (optional)"
              className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-sm outline-none"
            />
            <textarea
              rows={5}
              value={spotifyRaw}
              onChange={(e) => setSpotifyRaw(e.target.value)}
              placeholder={'Paste CSV, JSON, or lines like:\nArtist - Song Title'}
              className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowSpotifyModal(false)}
                className="rounded-xl bg-white/10 px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl px-4 py-2 text-xs font-bold text-black"
                style={{ background: 'var(--accent)' }}
              >
                Import Metadata
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
