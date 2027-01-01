import React, { useEffect, useState } from 'react'
import { Pause, Play, SkipBack, SkipForward, Volume2, X } from 'lucide-react'
import type { PlayerBroadcastState } from '@shared/types/player'
import { getTrackArtworkSrc } from '../utils/media'

export const MiniPlayerWindow: React.FC = () => {
  const [state, setState] = useState<PlayerBroadcastState | null>(null)

  useEffect(() => {
    return window.sposhify.playerSync.onStateSync(setState)
  }, [])

  const art = getTrackArtworkSrc(state?.currentTrack)

  return (
    <div className="glass-elevated flex h-screen w-screen flex-col justify-between p-3 text-white">
      <div className="app-drag flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-white/10">
            {art ? (
              <img src={art} alt="Art" className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-[10px] font-bold">VYBEX</div>
            )}
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-bold">{state?.currentTrack?.title ?? 'Sposhify Mini'}</div>
            <div className="truncate text-xs text-slate-400">
              {state?.currentTrack?.artistName ?? 'Waiting for playback'}
            </div>
          </div>
        </div>
        <button
          onClick={() => void window.sposhify.window.closeMiniPlayer()}
          className="app-no-drag rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="app-no-drag flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => window.sposhify.playerSync.sendCommand({ type: 'prev' })}
            className="rounded-full p-1.5 hover:bg-white/10"
          >
            <SkipBack className="h-4 w-4" />
          </button>
          <button
            onClick={() => window.sposhify.playerSync.sendCommand({ type: 'play-pause' })}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500 text-black"
          >
            {state?.isPlaying ? <Pause className="h-4 w-4" fill="currentColor" /> : <Play className="h-4 w-4 translate-x-0.5" fill="currentColor" />}
          </button>
          <button
            onClick={() => window.sposhify.playerSync.sendCommand({ type: 'next' })}
            className="rounded-full p-1.5 hover:bg-white/10"
          >
            <SkipForward className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <Volume2 className="h-3.5 w-3.5 text-slate-400" />
          <input
            type="range"
            min={0}
            max={1}
            step={0.02}
            value={state?.volume ?? 0.8}
            onChange={(e) =>
              window.sposhify.playerSync.sendCommand({ type: 'volume', volume: Number(e.target.value) })
            }
            className="h-1 w-20 cursor-pointer accent-emerald-400"
          />
        </div>
      </div>
    </div>
  )
}
