import React, { useState } from 'react'
import {
  BarChart3,
  Compass,
  Download,
  Heart,
  Home,
  Library,
  ListMusic,
  Plus,
  Search,
  Settings,
  Sliders,
  Sparkles
} from 'lucide-react'
import type { Playlist } from '@shared/types/playlist'

export type NavRoute =
  | { view: 'home' }
  | { view: 'discover' }
  | { view: 'universe' }
  | { view: 'search' }
  | { view: 'library' }
  | { view: 'favorites' }
  | { view: 'downloads' }
  | { view: 'equalizer' }
  | { view: 'stats' }
  | { view: 'settings' }
  | { view: 'playlist'; id: string }
  | { view: 'artist'; artistName: string }
  | { view: 'album'; albumId: string; albumTitle: string; artistName: string }

interface SidebarProps {
  route: NavRoute
  onNavigate: (route: NavRoute) => void
  playlists: Playlist[]
  onCreatePlaylist: (name: string) => Promise<void>
}

export const Sidebar: React.FC<SidebarProps> = ({ route, onNavigate, playlists, onCreatePlaylist }) => {
  const [creating, setCreating] = useState(false)
  const [newName, setNewName] = useState('')

  const navItems: Array<{ label: string; view: NavRoute['view']; icon: React.ReactNode }> = [
    { label: 'Home', view: 'home', icon: <Home className="h-4 w-4" /> },
    { label: 'Discover', view: 'discover', icon: <Compass className="h-4 w-4" /> },
    { label: 'Music Universe', view: 'universe', icon: <Sparkles className="h-4 w-4" /> },
    { label: 'Smart Search', view: 'search', icon: <Search className="h-4 w-4" /> },
    { label: 'Local Library', view: 'library', icon: <Library className="h-4 w-4" /> },
    { label: 'Liked Songs', view: 'favorites', icon: <Heart className="h-4 w-4" /> },
    { label: 'Offline Downloads', view: 'downloads', icon: <Download className="h-4 w-4" /> },
    { label: 'Equalizer & DSP', view: 'equalizer', icon: <Sliders className="h-4 w-4" /> },
    { label: 'Statistics', view: 'stats', icon: <BarChart3 className="h-4 w-4" /> },
    { label: 'Settings', view: 'settings', icon: <Settings className="h-4 w-4" /> }
  ]

  const handleCreate = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    if (!newName.trim()) return
    await onCreatePlaylist(newName.trim())
    setNewName('')
    setCreating(false)
  }

  return (
    <aside className="glass-panel flex w-60 shrink-0 flex-col border-r border-white/10 p-3">
      <nav className="space-y-1">
        {navItems.map((item) => {
          const active = route.view === item.view
          return (
            <button
              key={item.view}
              onClick={() => onNavigate({ view: item.view } as NavRoute)}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition ${
                active
                  ? 'bg-white/15 text-white shadow-sm'
                  : 'text-slate-400 hover:bg-white/5 hover:text-white'
              }`}
              style={active ? { borderLeft: '3px solid var(--accent)' } : undefined}
            >
              <span style={active ? { color: 'var(--accent)' } : undefined}>{item.icon}</span>
              <span className="truncate">{item.label}</span>
            </button>
          )
        })}
      </nav>

      <div className="my-3 h-px bg-white/10" />

      <div className="flex items-center justify-between px-2 pb-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Playlists</span>
        <button
          onClick={() => setCreating((v) => !v)}
          title="Create Playlist"
          className="rounded-md p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      {creating && (
        <form onSubmit={handleCreate} className="mb-2 flex gap-1.5 px-1">
          <input
            autoFocus
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Playlist name..."
            className="w-full rounded-lg border border-white/15 bg-black/30 px-2.5 py-1 text-xs text-white outline-none focus:border-emerald-400"
          />
          <button
            type="submit"
            className="rounded-lg px-2.5 py-1 text-xs font-semibold text-black"
            style={{ background: 'var(--accent)' }}
          >
            Add
          </button>
        </form>
      )}

      <div className="flex-1 space-y-1 overflow-y-auto pr-1">
        {playlists.map((pl) => {
          const active = route.view === 'playlist' && route.id === pl.id
          return (
            <button
              key={pl.id}
              onClick={() => onNavigate({ view: 'playlist', id: pl.id })}
              className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-sm transition ${
                active ? 'bg-white/15 text-white' : 'text-slate-400 hover:bg-white/5 hover:text-white'
              }`}
            >
              <ListMusic className="h-4 w-4 shrink-0 opacity-75" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-medium">{pl.name}</div>
                <div className="text-[10px] text-slate-500">{pl.trackCount ?? 0} tracks</div>
              </div>
            </button>
          )
        })}
      </div>
    </aside>
  )
}
