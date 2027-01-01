import React, { useEffect, useRef, useState } from 'react'
import {
  Heart,
  ListOrdered,
  Mic2,
  Moon,
  Pause,
  PictureInPicture2,
  Play,
  Radio,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Sliders,
  Volume2,
  VolumeX
} from 'lucide-react'
import { formatDurationSec } from '@shared/utils/format'
import { useLibraryStore } from '../../store/libraryStore'
import { usePlayerStore } from '../../store/playerStore'
import { useSettingsStore } from '../../store/settingsStore'
import { getTrackArtworkSrc } from '../../utils/media'

interface PlayerBarProps {
  onOpenQueue: () => void
  onOpenLyrics: () => void
  onOpenEqualizer: () => void
}

export const PlayerBar: React.FC<PlayerBarProps> = ({
  onOpenQueue,
  onOpenLyrics,
  onOpenEqualizer
}) => {
  const {
    currentTrack,
    isPlaying,
    currentTimeSec,
    durationSec,
    shuffleMode,
    repeatMode,
    radioMode,
    sleepTimerEndsAt,
    togglePlayPause,
    next,
    prev,
    seek,
    setShuffleMode,
    cycleRepeatMode,
    startRadio,
    setSleepTimer,
    syncDspFromSettings,
    getAudioEngine
  } = usePlayerStore()

  const { settings, updateSetting } = useSettingsStore()
  const { toggleFavorite } = useLibraryStore()

  const [showSleepMenu, setShowSleepMenu] = useState(false)
  const [sleepRemaining, setSleepRemaining] = useState<string | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  const artSrc = getTrackArtworkSrc(currentTrack)

  // Live spectrum visualizer in player bar
  useEffect(() => {
    let raf: number | null = null
    const buf = new Uint8Array(64)
    const draw = (): void => {
      const canvas = canvasRef.current
      const engine = getAudioEngine()
      if (canvas && engine && settings.visualizerMode !== 'off') {
        const ctx = canvas.getContext('2d')
        if (ctx) {
          ctx.clearRect(0, 0, canvas.width, canvas.height)
          if (isPlaying && engine.getFrequencyData(buf)) {
            const bars = 24
            const barW = canvas.width / bars
            ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--accent') || '#1db954'
            for (let i = 0; i < bars; i++) {
              const val = (buf[i] ?? 0) / 255
              const h = Math.max(2, val * canvas.height)
              ctx.fillRect(i * barW + 1, canvas.height - h, Math.max(2, barW - 2), h)
            }
          }
        }
      }
      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => {
      if (raf !== null) cancelAnimationFrame(raf)
    }
  }, [getAudioEngine, isPlaying, settings.visualizerMode])

  useEffect(() => {
    if (!sleepTimerEndsAt) {
      setSleepRemaining(null)
      return
    }
    const id = window.setInterval(() => {
      const diff = Math.max(0, Math.ceil((sleepTimerEndsAt - Date.now()) / 1000))
      const mins = Math.floor(diff / 60)
      const secs = diff % 60
      setSleepRemaining(`${mins}:${String(secs).padStart(2, '0')}`)
    }, 500)
    return () => window.clearInterval(id)
  }, [sleepTimerEndsAt])

  const handleVolumeChange = async (val: number): Promise<void> => {
    await updateSetting('volume', val)
    if (settings.muted && val > 0) {
      await updateSetting('muted', false)
    }
    syncDspFromSettings()
  }

  const handleMuteToggle = async (): Promise<void> => {
    await updateSetting('muted', !settings.muted)
    syncDspFromSettings()
  }

  const handleSpeedCycle = async (): Promise<void> => {
    const speeds = [0.75, 1.0, 1.25, 1.5, 2.0]
    const idx = speeds.findIndex((s) => Math.abs(s - settings.playbackRate) < 0.05)
    const nextRate = speeds[(idx + 1) % speeds.length]!
    await updateSetting('playbackRate', nextRate)
    syncDspFromSettings()
  }

  return (
    <footer className="glass-elevated relative z-30 flex h-24 shrink-0 items-center justify-between border-t border-white/10 px-4">
      {/* Left: Track Info */}
      <div className="flex w-[30%] min-w-0 items-center gap-3">
        <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-white/10 shadow-lg">
          {artSrc ? (
            <img src={artSrc} alt={currentTrack?.title ?? 'Art'} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-emerald-500/40 to-indigo-600/40 text-xs font-bold">
              VYBEX
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold text-white">
            {currentTrack?.title ?? 'No track selected'}
          </div>
          <div className="truncate text-xs text-slate-400">
            {currentTrack ? `${currentTrack.artistName} • ${currentTrack.albumTitle}` : 'Select a song to start listening'}
          </div>
        </div>
        {currentTrack && (
          <div className="flex items-center gap-1">
            <button
              onClick={() => void toggleFavorite(currentTrack.id)}
              title="Toggle Favorite"
              className={`rounded-full p-1.5 transition hover:bg-white/10 ${
                currentTrack.isFavorite ? 'text-rose-400' : 'text-slate-400'
              }`}
            >
              <Heart className="h-4 w-4" fill={currentTrack.isFavorite ? 'currentColor' : 'none'} />
            </button>
            <button
              onClick={() => void startRadio(currentTrack)}
              title="Start Radio from Track"
              className={`rounded-full p-1.5 transition hover:bg-white/10 ${
                radioMode ? 'text-emerald-400' : 'text-slate-400'
              }`}
            >
              <Radio className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {/* Center: Playback Controls & Seek */}
      <div className="flex w-[40%] max-w-xl flex-col items-center gap-1.5">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShuffleMode(shuffleMode === 'track' ? 'none' : 'track')}
            title="Shuffle"
            className={`rounded-full p-1.5 transition hover:bg-white/10 ${
              shuffleMode === 'track' ? 'text-emerald-400' : 'text-slate-400'
            }`}
          >
            <Shuffle className="h-4 w-4" />
          </button>
          <button
            onClick={() => void prev()}
            title="Previous"
            className="rounded-full p-1.5 text-slate-200 transition hover:bg-white/10 hover:text-white"
          >
            <SkipBack className="h-5 w-5" />
          </button>
          <button
            onClick={() => void togglePlayPause()}
            title={isPlaying ? 'Pause' : 'Play'}
            className="flex h-10 w-10 items-center justify-center rounded-full text-black shadow-lg transition hover:scale-105"
            style={{ background: 'var(--accent)' }}
          >
            {isPlaying ? <Pause className="h-5 w-5" fill="currentColor" /> : <Play className="h-5 w-5 translate-x-0.5" fill="currentColor" />}
          </button>
          <button
            onClick={() => void next(false)}
            title="Next"
            className="rounded-full p-1.5 text-slate-200 transition hover:bg-white/10 hover:text-white"
          >
            <SkipForward className="h-5 w-5" />
          </button>
          <button
            onClick={cycleRepeatMode}
            title={`Repeat: ${repeatMode}`}
            className={`rounded-full p-1.5 transition hover:bg-white/10 ${
              repeatMode !== 'none' ? 'text-emerald-400' : 'text-slate-400'
            }`}
          >
            {repeatMode === 'one' ? <Repeat1 className="h-4 w-4" /> : <Repeat className="h-4 w-4" />}
          </button>
        </div>

        <div className="flex w-full items-center gap-2 text-[11px] text-slate-400">
          <span className="w-10 text-right tabular-nums">{formatDurationSec(currentTimeSec)}</span>
          <input
            type="range"
            min={0}
            max={Math.max(1, durationSec)}
            step={0.1}
            value={Math.min(currentTimeSec, Math.max(1, durationSec))}
            onChange={(e) => seek(Number(e.target.value))}
            className="h-1.5 flex-1 cursor-pointer accent-emerald-400"
          />
          <span className="w-10 tabular-nums">{formatDurationSec(durationSec)}</span>
        </div>
      </div>

      {/* Right: Visualizer, Speed, Sleep Timer, Lyrics, EQ, Queue, Volume */}
      <div className="flex w-[30%] items-center justify-end gap-2">
        <canvas ref={canvasRef} width={72} height={26} className="hidden rounded opacity-80 xl:block" />

        <button
          onClick={() => void handleSpeedCycle()}
          title="Playback Speed"
          className="rounded-md bg-white/10 px-2 py-1 text-[11px] font-semibold text-slate-200 transition hover:bg-white/20"
        >
          {settings.playbackRate}x
        </button>

        <div className="relative">
          <button
            onClick={() => setShowSleepMenu((v) => !v)}
            title="Sleep Timer"
            className={`flex items-center gap-1 rounded-md p-1.5 text-xs transition hover:bg-white/10 ${
              sleepTimerEndsAt ? 'text-amber-300' : 'text-slate-400'
            }`}
          >
            <Moon className="h-4 w-4" />
            {sleepRemaining && <span className="text-[10px] tabular-nums">{sleepRemaining}</span>}
          </button>
          {showSleepMenu && (
            <div className="glass-elevated absolute bottom-10 right-0 z-50 w-40 rounded-xl p-1.5 shadow-2xl">
              <div className="px-2 py-1 text-[10px] font-semibold uppercase text-slate-400">Sleep Timer</div>
              {[15, 30, 45, 60].map((m) => (
                <button
                  key={m}
                  onClick={() => {
                    setSleepTimer(m)
                    setShowSleepMenu(false)
                  }}
                  className="block w-full rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-white/10"
                >
                  {m} minutes
                </button>
              ))}
              {sleepTimerEndsAt && (
                <button
                  onClick={() => {
                    setSleepTimer(null)
                    setShowSleepMenu(false)
                  }}
                  className="block w-full rounded-lg px-2.5 py-1.5 text-left text-xs text-rose-400 hover:bg-white/10"
                >
                  Cancel timer
                </button>
              )}
            </div>
          )}
        </div>

        <button onClick={onOpenLyrics} title="Synced Lyrics" className="rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white">
          <Mic2 className="h-4 w-4" />
        </button>
        <button onClick={onOpenEqualizer} title="Equalizer & Booster" className="rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white">
          <Sliders className="h-4 w-4" />
        </button>
        <button onClick={onOpenQueue} title="Smart Queue" className="rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white">
          <ListOrdered className="h-4 w-4" />
        </button>
        <button
          onClick={() => void window.sposhify.window.toggleMiniPlayer()}
          title="Mini Player"
          className="rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
        >
          <PictureInPicture2 className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-1.5 pl-1">
          <button onClick={() => void handleMuteToggle()} className="text-slate-300 hover:text-white">
            {settings.muted || settings.volume === 0 ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={settings.muted ? 0 : settings.volume}
            onChange={(e) => void handleVolumeChange(Number(e.target.value))}
            className="h-1.5 w-20 cursor-pointer accent-emerald-400"
          />
        </div>
      </div>
    </footer>
  )
}
