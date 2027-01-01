import React, { useEffect, useState } from 'react'
import { Disc3, Maximize2, Minimize2, Minus, PictureInPicture2, Subtitles, X } from 'lucide-react'

export const Titlebar: React.FC = () => {
  const [maximized, setMaximized] = useState(false)

  useEffect(() => {
    void window.sposhify.window.isMaximized().then(setMaximized)
    return window.sposhify.window.onMaximizedChanged(setMaximized)
  }, [])

  return (
    <header className="app-drag flex h-10 shrink-0 items-center justify-between border-b border-white/10 bg-black/40 px-4 backdrop-blur-xl">
      <div className="flex items-center gap-2.5">
        <div
          className="flex h-6 w-6 items-center justify-center rounded-lg shadow-lg"
          style={{ background: 'linear-gradient(135deg, var(--accent), #6366f1)' }}
        >
          <Disc3 className="h-4 w-4 text-white" />
        </div>
        <span className="text-sm font-bold tracking-wide">Sposhify</span>
        <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
          VYBEX
        </span>
      </div>

      <div className="app-no-drag flex items-center gap-1">
        <button
          onClick={() => void window.sposhify.window.toggleLyricsWindow()}
          title="Floating Desktop Lyrics"
          className="rounded-md p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
        >
          <Subtitles className="h-4 w-4" />
        </button>
        <button
          onClick={() => void window.sposhify.window.toggleMiniPlayer()}
          title="Mini Player"
          className="rounded-md p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
        >
          <PictureInPicture2 className="h-4 w-4" />
        </button>
        <div className="mx-1 h-4 w-px bg-white/10" />
        <button
          onClick={() => void window.sposhify.window.minimize()}
          title="Minimize"
          className="rounded-md p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
        >
          <Minus className="h-4 w-4" />
        </button>
        <button
          onClick={() => void window.sposhify.window.maximize()}
          title={maximized ? 'Restore' : 'Maximize'}
          className="rounded-md p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
        >
          {maximized ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
        </button>
        <button
          onClick={() => void window.sposhify.window.close()}
          title="Close"
          className="rounded-md p-1.5 text-slate-300 transition hover:bg-rose-500/80 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </header>
  )
}
