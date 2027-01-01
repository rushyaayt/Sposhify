import React, { useEffect } from 'react'
import { BarChart3, Clock, Disc, Music2 } from 'lucide-react'
import { useLibraryStore } from '../store/libraryStore'

export const StatsPage: React.FC = () => {
  const { stats, recentlyPlayed, refreshStats } = useLibraryStore()

  useEffect(() => {
    void refreshStats()
  }, [refreshStats])

  const totalMinutes = Math.round((stats?.totalListeningMs ?? 0) / 60_000)

  return (
    <div className="space-y-6 pb-8">
      <div className="flex items-center gap-2.5">
        <BarChart3 className="h-6 w-6 text-emerald-400" />
        <div>
          <h1 className="text-2xl font-bold">Listening Statistics</h1>
          <p className="text-xs text-slate-400">Your personal playback analytics stored locally in SQLite</p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="glass-panel rounded-2xl p-5">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Music2 className="h-4 w-4 text-emerald-400" /> Total Plays
          </div>
          <div className="mt-2 text-3xl font-extrabold">{stats?.totalPlays ?? 0}</div>
        </div>
        <div className="glass-panel rounded-2xl p-5">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Clock className="h-4 w-4 text-indigo-400" /> Listening Time
          </div>
          <div className="mt-2 text-3xl font-extrabold">{totalMinutes} min</div>
        </div>
        <div className="glass-panel rounded-2xl p-5">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Disc className="h-4 w-4 text-pink-400" /> Top Genre
          </div>
          <div className="mt-2 truncate text-2xl font-extrabold">{stats?.topGenres[0]?.genre ?? '—'}</div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="glass-panel rounded-2xl p-5">
          <h2 className="mb-3 text-sm font-bold">Most Played Songs</h2>
          <div className="space-y-2">
            {(stats?.topTracks ?? []).length === 0 ? (
              <div className="text-xs text-slate-400">No play history recorded yet.</div>
            ) : (
              stats!.topTracks.map((t, i) => (
                <div key={t.trackId} className="flex items-center justify-between text-xs">
                  <div className="min-w-0 flex-1 truncate">
                    <span className="mr-2 text-slate-500">{i + 1}.</span>
                    <span className="font-semibold text-white">{t.title}</span>
                    <span className="text-slate-400"> — {t.artistName}</span>
                  </div>
                  <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-semibold">
                    {t.playCount} plays
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-5">
          <h2 className="mb-3 text-sm font-bold">Favorite Artists & Genres</h2>
          <div className="space-y-2.5">
            {(stats?.topArtists ?? []).map((a) => (
              <div key={a.artistName} className="flex items-center justify-between text-xs">
                <span className="font-medium text-white">{a.artistName}</span>
                <span className="text-emerald-400">{a.playCount} plays</span>
              </div>
            ))}
            <div className="my-2 h-px bg-white/10" />
            {(stats?.topGenres ?? []).map((g) => (
              <div key={g.genre} className="flex items-center justify-between text-xs">
                <span className="text-slate-300">{g.genre}</span>
                <span className="text-indigo-300">{g.playCount} plays</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {recentlyPlayed.length > 0 && (
        <div className="glass-panel rounded-2xl p-5">
          <h2 className="mb-3 text-sm font-bold">Recently Played</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            {recentlyPlayed.slice(0, 10).map((t) => (
              <div key={t.id} className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2 text-xs">
                <span className="truncate font-medium">{t.title}</span>
                <span className="ml-2 truncate text-slate-400">{t.artistName}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
