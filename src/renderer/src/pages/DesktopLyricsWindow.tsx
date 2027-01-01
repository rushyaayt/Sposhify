import React, { useEffect, useMemo, useState } from 'react'
import { X } from 'lucide-react'
import type { LyricsResult } from '@shared/types/lyrics'
import type { PlayerBroadcastState } from '@shared/types/player'
import { findActiveLrcLineIndex } from '@shared/utils/lrc'

export const DesktopLyricsWindow: React.FC = () => {
  const [state, setState] = useState<PlayerBroadcastState | null>(null)
  const [lyrics, setLyrics] = useState<LyricsResult | null>(null)

  useEffect(() => {
    document.body.classList.add('transparent-window')
    return () => document.body.classList.remove('transparent-window')
  }, [])

  useEffect(() => {
    return window.sposhify.playerSync.onStateSync((next) => {
      setState(next)
    })
  }, [])

  const trackId = state?.currentTrack?.id
  useEffect(() => {
    if (!trackId) {
      setLyrics(null)
      return
    }
    void window.sposhify.lyrics.get(trackId).then(setLyrics)
  }, [trackId])

  const activeIdx = useMemo(() => {
    if (!lyrics?.isSynced || !state) return -1
    return findActiveLrcLineIndex(lyrics.lines, state.currentTimeSec * 1000)
  }, [lyrics, state])

  const currentLine = activeIdx >= 0 ? lyrics?.lines[activeIdx]?.text : null
  const nextLine = activeIdx >= 0 ? lyrics?.lines[activeIdx + 1]?.text : null

  return (
    <div className="app-drag flex h-screen w-screen flex-col justify-between rounded-2xl border border-white/15 bg-black/65 p-4 text-white backdrop-blur-xl">
      <div className="flex items-center justify-between text-xs text-slate-400">
        <span className="truncate font-semibold">
          {state?.currentTrack ? `${state.currentTrack.title} — ${state.currentTrack.artistName}` : 'Sposhify Desktop Lyrics'}
        </span>
        <button
          onClick={() => void window.sposhify.window.closeLyricsWindow()}
          className="app-no-drag rounded p-1 hover:bg-white/10 hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center text-center">
        {lyrics?.isSynced ? (
          <>
            <div className="text-xl font-extrabold text-emerald-400 drop-shadow">
              {currentLine || '♪ ♪ ♪'}
            </div>
            {nextLine && <div className="mt-1.5 text-sm text-slate-300/80">{nextLine}</div>}
          </>
        ) : (
          <div className="text-sm text-slate-300">
            {lyrics ? 'Unsynced lyrics available in main window' : 'Waiting for synchronized lyrics...'}
          </div>
        )}
      </div>
    </div>
  )
}
