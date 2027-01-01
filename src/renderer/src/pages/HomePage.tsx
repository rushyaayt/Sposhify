import React, { useMemo, useState } from 'react'
import { Play, Sparkles, Wand2 } from 'lucide-react'
import { MOOD_DEFINITIONS } from '@shared/constants/moods'
import { generatePersonalizedRecommendations } from '../engine/recommendations'
import { useLibraryStore } from '../store/libraryStore'
import { usePlayerStore } from '../store/playerStore'
import { TrackRow } from '../components/common/TrackRow'
import type { NavRoute } from '../components/layout/Sidebar'

interface HomePageProps {
  onNavigate: (route: NavRoute) => void
}

export const HomePage: React.FC<HomePageProps> = ({ onNavigate }) => {
  const { tracks, trending, recentlyPlayed, refreshLibrary } = useLibraryStore()
  const { playTrack } = usePlayerStore()
  const [selectedMood, setSelectedMood] = useState<string>('chill')

  const allCatalog = useMemo(() => {
    const map = new Map(tracks.map((t) => [t.id, t]))
    for (const t of trending) {
      if (!map.has(t.id)) map.set(t.id, t)
    }
    return Array.from(map.values())
  }, [tracks, trending])

  const aiRecommendations = useMemo(() => {
    return generatePersonalizedRecommendations(allCatalog, [], selectedMood, 12)
  }, [allCatalog, selectedMood])

  const handleQuickAddFolder = async (): Promise<void> => {
    const folder = await window.sposhify.dialog.pickFolder()
    if (folder) {
      await useLibraryStore.getState().addFolder(folder)
      await refreshLibrary()
    }
  }

  return (
    <div className="space-y-8 pb-8">
      {/* Hero Banner */}
      <section
        className="relative overflow-hidden rounded-3xl border border-white/10 p-7 shadow-2xl"
        style={{
          background:
            'linear-gradient(135deg, rgba(29,185,84,0.28) 0%, rgba(99,102,241,0.24) 55%, rgba(15,23,42,0.85) 100%)'
        }}
      >
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-emerald-300">
              <Sparkles className="h-3.5 w-3.5" /> VYBEX Audio Engine Active
            </div>
            <h1 className="mt-3 text-3xl font-extrabold tracking-tight">Welcome to Sposhify</h1>
            <p className="mt-1 max-w-xl text-sm text-slate-300">
              Your local lossless library, legal free streaming, AI mood mixes, 10-band DSP equalizer, and interactive Music Universe — all in one place.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {aiRecommendations[0] && (
              <button
                onClick={() => void playTrack(aiRecommendations[0]!, aiRecommendations)}
                className="flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold text-black shadow-lg transition hover:scale-105"
                style={{ background: 'var(--accent)' }}
              >
                <Play className="h-4 w-4" fill="currentColor" /> Play AI Mix
              </button>
            )}
            <button
              onClick={() => void handleQuickAddFolder()}
              className="rounded-full bg-white/10 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur hover:bg-white/20"
            >
              + Add Music Folder
            </button>
            <button
              onClick={() => onNavigate({ view: 'universe' })}
              className="rounded-full bg-white/10 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur hover:bg-white/20"
            >
              Explore Universe
            </button>
          </div>
        </div>
      </section>

      {/* Mood Selector */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold">Mood Selector</h2>
          <span className="text-xs text-slate-400">Pick a vibe to tailor recommendations</span>
        </div>
        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5 lg:grid-cols-9">
          {MOOD_DEFINITIONS.map((mood) => {
            const active = selectedMood === mood.id
            return (
              <button
                key={mood.id}
                onClick={() => setSelectedMood(mood.id)}
                className={`rounded-2xl border p-3 text-left transition ${
                  active
                    ? 'border-white/30 bg-white/15 shadow-lg scale-[1.02]'
                    : 'border-white/10 bg-white/5 hover:bg-white/10'
                }`}
                style={active ? { boxShadow: `0 0 24px ${mood.accent}44` } : undefined}
              >
                <div className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: mood.accent }} />
                <div className="mt-2 text-sm font-semibold">{mood.label}</div>
                <div className="truncate text-[10px] text-slate-400">{mood.genres[0]}</div>
              </button>
            )
          })}
        </div>
      </section>

      {/* AI Personalized Recommendations */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Wand2 className="h-5 w-5 text-emerald-400" />
            <h2 className="text-lg font-bold">AI Mix for "{MOOD_DEFINITIONS.find((m) => m.id === selectedMood)?.label}"</h2>
          </div>
          {aiRecommendations.length > 0 && (
            <button
              onClick={() => void playTrack(aiRecommendations[0]!, aiRecommendations)}
              className="text-xs font-semibold text-emerald-400 hover:underline"
            >
              Play All
            </button>
          )}
        </div>
        {aiRecommendations.length === 0 ? (
          <div className="glass-panel rounded-2xl p-6 text-center text-sm text-slate-400">
            Add a local music folder or visit Discover to load tracks for personalized AI mixes.
          </div>
        ) : (
          <div className="glass-panel space-y-1 rounded-2xl p-2">
            {aiRecommendations.map((track, idx) => (
              <TrackRow
                key={track.id}
                track={track}
                index={idx}
                queueContext={aiRecommendations}
                onArtistClick={(artistName) => onNavigate({ view: 'artist', artistName })}
              />
            ))}
          </div>
        )}
      </section>

      {/* Recently Played */}
      {recentlyPlayed.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-bold">Recently Played</h2>
          <div className="glass-panel space-y-1 rounded-2xl p-2">
            {recentlyPlayed.slice(0, 8).map((track, idx) => (
              <TrackRow
                key={track.id}
                track={track}
                index={idx}
                queueContext={recentlyPlayed}
                onArtistClick={(artistName) => onNavigate({ view: 'artist', artistName })}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
