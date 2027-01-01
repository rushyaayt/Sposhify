import React, { useEffect, useState } from 'react'
import { Clock, Search, Trash2 } from 'lucide-react'
import type { Track } from '@shared/types/track'
import { useLibraryStore } from '../store/libraryStore'
import { TrackRow } from '../components/common/TrackRow'
import type { NavRoute } from '../components/layout/Sidebar'

export const SearchPage: React.FC<{ onNavigate: (route: NavRoute) => void }> = ({ onNavigate }) => {
  const { searchHistory, refreshStats } = useLibraryStore()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<'all' | 'local' | 'online' | 'lyrics'>('all')
  const [localResults, setLocalResults] = useState<Track[]>([])
  const [lyricMatchIds, setLyricMatchIds] = useState<Set<string>>(new Set())
  const [onlineResults, setOnlineResults] = useState<Track[]>([])
  const [searching, setSearching] = useState(false)

  useEffect(() => {
    void refreshStats()
  }, [refreshStats])

  const runSearch = async (q: string): Promise<void> => {
    setQuery(q)
    const trimmed = q.trim()
    if (!trimmed) {
      setLocalResults([])
      setOnlineResults([])
      return
    }
    setSearching(true)
    try {
      const [localRes, onlineRes] = await Promise.all([
        window.sposhify.search.query(trimmed),
        window.sposhify.online.search(trimmed)
      ])
      setLocalResults(localRes.tracks)
      setLyricMatchIds(new Set(localRes.lyricMatchedTrackIds))
      setOnlineResults(onlineRes)
      await refreshStats()
    } finally {
      setSearching(false)
    }
  }

  const combined =
    filter === 'local'
      ? localResults
      : filter === 'online'
        ? onlineResults
        : filter === 'lyrics'
          ? localResults.filter((t) => lyricMatchIds.has(t.id))
          : [...localResults, ...onlineResults]

  return (
    <div className="space-y-6 pb-8">
      <div className="glass-elevated flex items-center gap-3 rounded-2xl px-4 py-3">
        <Search className="h-5 w-5 text-slate-400" />
        <input
          autoFocus
          value={query}
          onChange={(e) => void runSearch(e.target.value)}
          placeholder="Search songs, artists, albums, genres, or partial lyrics..."
          className="w-full bg-transparent text-sm text-white outline-none placeholder:text-slate-500"
        />
        {searching && <span className="text-xs text-emerald-400">Searching...</span>}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {(['all', 'local', 'online', 'lyrics'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`rounded-full px-3.5 py-1 text-xs font-semibold capitalize ${
              filter === f ? 'bg-white text-black' : 'bg-white/10 text-slate-300'
            }`}
          >
            {f === 'lyrics' ? 'Lyrics Matches' : f}
          </button>
        ))}
      </div>

      {!query.trim() && searchHistory.length > 0 && (
        <section>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold text-slate-300">
              <Clock className="h-4 w-4" /> Recent Searches
            </h2>
            <button
              onClick={() => void window.sposhify.search.clearHistory().then(refreshStats)}
              className="flex items-center gap-1 text-xs text-slate-400 hover:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" /> Clear
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {searchHistory.map((item) => (
              <button
                key={item}
                onClick={() => void runSearch(item)}
                className="rounded-full bg-white/10 px-3 py-1.5 text-xs hover:bg-white/20"
              >
                {item}
              </button>
            ))}
          </div>
        </section>
      )}

      {query.trim() && (
        <div className="glass-panel space-y-1 rounded-2xl p-2">
          {combined.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-400">No matches found for "{query}".</div>
          ) : (
            combined.map((track, idx) => (
              <TrackRow
                key={`${track.id}_${idx}`}
                track={track}
                index={idx}
                queueContext={combined}
                onArtistClick={(artistName) => onNavigate({ view: 'artist', artistName })}
              />
            ))
          )}
        </div>
      )}
    </div>
  )
}
