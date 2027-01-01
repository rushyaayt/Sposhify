import React, { useEffect, useState } from 'react'
import { Compass, RefreshCw } from 'lucide-react'
import type { Track } from '@shared/types/track'
import { useLibraryStore } from '../store/libraryStore'
import { TrackRow } from '../components/common/TrackRow'
import type { NavRoute } from '../components/layout/Sidebar'

const GENRES = ['All', 'Electronic', 'Hip-Hop/Rap', 'Rock', 'Pop', 'Ambient', 'Jazz', 'Classical', 'Lo-Fi']

export const DiscoverPage: React.FC<{ onNavigate: (route: NavRoute) => void }> = ({ onNavigate }) => {
  const { trending, newReleases, loadingOnline, refreshOnlineDiscovery } = useLibraryStore()
  const [selectedGenre, setSelectedGenre] = useState('All')
  const [genreTracks, setGenreTracks] = useState<Track[] | null>(null)
  const [tab, setTab] = useState<'trending' | 'new'>('trending')

  useEffect(() => {
    if (trending.length === 0 && !loadingOnline) {
      void refreshOnlineDiscovery()
    }
  }, [trending.length, loadingOnline, refreshOnlineDiscovery])

  const handleGenreSelect = async (genre: string): Promise<void> => {
    setSelectedGenre(genre)
    if (genre === 'All') {
      setGenreTracks(null)
      return
    }
    const list = await window.sposhify.online.byGenre(genre)
    setGenreTracks(list)
  }

  const displayed = genreTracks ?? (tab === 'trending' ? trending : newReleases)

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Compass className="h-6 w-6 text-emerald-400" />
          <div>
            <h1 className="text-2xl font-bold">Online Music Discovery</h1>
            <p className="text-xs text-slate-400">
              Free legal streaming & authorized Creative Commons downloads via Audius & Internet Archive
            </p>
          </div>
        </div>
        <button
          onClick={() => void refreshOnlineDiscovery()}
          disabled={loadingOnline}
          className="flex items-center gap-2 rounded-xl bg-white/10 px-3.5 py-2 text-xs font-semibold hover:bg-white/20 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loadingOnline ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => {
            setTab('trending')
            setSelectedGenre('All')
            setGenreTracks(null)
          }}
          className={`rounded-full px-4 py-1.5 text-xs font-semibold ${
            tab === 'trending' && selectedGenre === 'All' ? 'bg-white text-black' : 'bg-white/10 text-slate-300'
          }`}
        >
          Trending Now
        </button>
        <button
          onClick={() => {
            setTab('new')
            setSelectedGenre('All')
            setGenreTracks(null)
          }}
          className={`rounded-full px-4 py-1.5 text-xs font-semibold ${
            tab === 'new' && selectedGenre === 'All' ? 'bg-white text-black' : 'bg-white/10 text-slate-300'
          }`}
        >
          New Releases & Netlabels
        </button>
        <div className="mx-1 h-4 w-px bg-white/15" />
        {GENRES.map((g) => (
          <button
            key={g}
            onClick={() => void handleGenreSelect(g)}
            className={`rounded-full px-3 py-1 text-xs transition ${
              selectedGenre === g ? 'bg-emerald-500 text-black font-semibold' : 'bg-white/5 text-slate-400 hover:bg-white/10'
            }`}
          >
            {g}
          </button>
        ))}
      </div>

      <div className="glass-panel space-y-1 rounded-2xl p-2">
        {displayed.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-400">
            {loadingOnline
              ? 'Loading legal free streams...'
              : 'No online tracks loaded. Check your internet connection or browse your Local Library.'}
          </div>
        ) : (
          displayed.map((track, idx) => (
            <TrackRow
              key={track.id}
              track={track}
              index={idx}
              queueContext={displayed}
              onArtistClick={(artistName) => onNavigate({ view: 'artist', artistName })}
            />
          ))
        )}
      </div>
    </div>
  )
}
