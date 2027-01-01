import { create } from 'zustand'
import type { LyricsResult } from '@shared/types/lyrics'
import type { RepeatMode, ShuffleMode } from '@shared/types/player'
import type { Track } from '@shared/types/track'
import { AudioEngine } from '../audio/AudioEngine'
import { buildShuffledIndexes } from '../audio/dsp-math'
import { generateRadioQueue } from '../engine/recommendations'
import { extractDominantColor, getTrackArtworkSrc, getTrackAudioSrc } from '../utils/media'
import { useLibraryStore } from './libraryStore'
import { useSettingsStore } from './settingsStore'

interface PlayerState {
  queue: Track[]
  shuffledIndexes: number[]
  currentIndex: number
  currentTrack: Track | null
  isPlaying: boolean
  currentTimeSec: number
  durationSec: number
  shuffleMode: ShuffleMode
  repeatMode: RepeatMode
  radioMode: boolean
  sleepTimerEndsAt: number | null
  lyrics: LyricsResult | null
  lyricsLoading: boolean
  errorMessage: string | null

  initEngine: () => Promise<void>
  playTrack: (track: Track, newQueue?: Track[], startAtSec?: number, useCrossfade?: boolean) => Promise<void>
  togglePlayPause: () => Promise<void>
  next: (useCrossfade?: boolean) => Promise<void>
  prev: () => Promise<void>
  seek: (seconds: number) => void
  setShuffleMode: (mode: ShuffleMode) => void
  cycleRepeatMode: () => void
  addToQueue: (track: Track) => void
  playNextInQueue: (track: Track) => void
  removeFromQueue: (index: number) => void
  reorderQueue: (fromIndex: number, toIndex: number) => void
  startRadio: (seedTrack: Track) => Promise<void>
  setSleepTimer: (minutes: number | null) => void
  loadLyricsForCurrent: (forceTrack?: Track) => Promise<void>
  syncDspFromSettings: () => void
  getAudioEngine: () => AudioEngine | null
}

let engineInstance: AudioEngine | null = null
let sleepInterval: number | null = null
let lastSaveAt = 0
let playStartedAt = 0

function persistQueueState(state: PlayerState): void {
  void window.sposhify.queue.save({
    items: state.queue.map((t) => t.id),
    shuffledIndexes: state.shuffledIndexes,
    currentIndex: state.currentIndex,
    positionMs: Math.round(state.currentTimeSec * 1000),
    shuffleMode: state.shuffleMode,
    repeatMode: state.repeatMode
  })
}

function broadcastToSecondaryWindows(state: PlayerState): void {
  const { settings } = useSettingsStore.getState()
  window.sposhify.playerSync.broadcastState({
    currentTrack: state.currentTrack,
    isPlaying: state.isPlaying,
    currentTimeSec: state.currentTimeSec,
    durationSec: state.durationSec,
    volume: settings.volume,
    muted: settings.muted,
    shuffleMode: state.shuffleMode,
    repeatMode: state.repeatMode
  })
}

export const usePlayerStore = create<PlayerState>((set, get) => ({
  queue: [],
  shuffledIndexes: [],
  currentIndex: -1,
  currentTrack: null,
  isPlaying: false,
  currentTimeSec: 0,
  durationSec: 0,
  shuffleMode: 'none',
  repeatMode: 'none',
  radioMode: false,
  sleepTimerEndsAt: null,
  lyrics: null,
  lyricsLoading: false,
  errorMessage: null,

  getAudioEngine: () => engineInstance,

  syncDspFromSettings: () => {
    if (!engineInstance) return
    const { settings } = useSettingsStore.getState()
    engineInstance.setVolume(settings.volume, settings.muted)
    engineInstance.setPlaybackRate(settings.playbackRate)
    engineInstance.setCrossfade(settings.crossfadeEnabled, settings.crossfadeDurationSec, settings.crossfadeStyle)
    engineInstance.setGapless(settings.gaplessEnabled)
    engineInstance.setPreampDb(settings.preampDb)
    engineInstance.setEqGains(settings.eqGains)
    engineInstance.setCompressorEnabled(settings.compressorEnabled)
  },

  initEngine: async () => {
    if (!engineInstance) {
      engineInstance = new AudioEngine({
        onTimeUpdate: (currentTimeSec, durationSec) => {
          set({ currentTimeSec, durationSec })
          broadcastToSecondaryWindows(get())
          const now = Date.now()
          if (now - lastSaveAt > 3000) {
            lastSaveAt = now
            persistQueueState(get())
          }
        },
        onEnded: () => {
          const st = get()
          if (st.currentTrack) {
            void window.sposhify.stats.recordPlay(
              st.currentTrack.id,
              Math.max(0, Date.now() - playStartedAt),
              true,
              false
            )
          }
          if (st.repeatMode === 'one' && st.currentTrack) {
            void st.playTrack(st.currentTrack, st.queue, 0, false)
          } else {
            void st.next(false)
          }
        },
        onCrossfadeTrigger: () => {
          const st = get()
          if (st.repeatMode === 'one') return
          void st.next(true)
        },
        onError: (msg) => {
          set({ errorMessage: msg, isPlaying: false })
        }
      })
    }

    get().syncDspFromSettings()

    // Restore persisted queue & last playback position
    try {
      const saved = await window.sposhify.queue.load()
      const allTracks = useLibraryStore.getState().tracks
      const trackMap = new Map(allTracks.map((t) => [t.id, t]))
      const restoredQueue = saved.items.map((id) => trackMap.get(id)).filter((t): t is Track => Boolean(t))
      const idx = saved.currentIndex >= 0 && saved.currentIndex < restoredQueue.length ? saved.currentIndex : -1
      const track = idx >= 0 ? (restoredQueue[idx] ?? null) : null
      set({
        queue: restoredQueue,
        shuffledIndexes: saved.shuffledIndexes,
        currentIndex: idx,
        currentTrack: track,
        currentTimeSec: saved.positionMs / 1000,
        durationSec: track ? track.durationMs / 1000 : 0,
        shuffleMode: saved.shuffleMode,
        repeatMode: saved.repeatMode
      })
      if (track) {
        void get().loadLyricsForCurrent(track)
      }
    } catch {
      // ignore initial restore error
    }

    // Listen to media keys & mini player commands
    window.sposhify.playerSync.onSystemMediaAction((action) => {
      if (action === 'play-pause') void get().togglePlayPause()
      if (action === 'next') void get().next(false)
      if (action === 'prev') void get().prev()
    })

    window.sposhify.playerSync.onCommand((cmd) => {
      if (cmd.type === 'play-pause') void get().togglePlayPause()
      if (cmd.type === 'next') void get().next(false)
      if (cmd.type === 'prev') void get().prev()
      if (cmd.type === 'seek') get().seek(cmd.positionSec)
      if (cmd.type === 'volume') {
        void useSettingsStore.getState().updateSetting('volume', cmd.volume)
        get().syncDspFromSettings()
      }
    })
  },

  playTrack: async (track, newQueue, startAtSec = 0, useCrossfade = false) => {
    const src = getTrackAudioSrc(track)
    if (!src) {
      set({ errorMessage: 'No playable audio source for this track.' })
      return
    }

    let queue = newQueue ?? get().queue
    let currentIndex = queue.findIndex((t) => t.id === track.id)
    if (currentIndex === -1) {
      queue = [track, ...queue]
      currentIndex = 0
    }

    const shuffledIndexes =
      get().shuffleMode === 'track' ? buildShuffledIndexes(queue.length, currentIndex) : []

    set({
      queue,
      shuffledIndexes,
      currentIndex,
      currentTrack: track,
      isPlaying: true,
      errorMessage: null,
      currentTimeSec: startAtSec,
      durationSec: track.durationMs / 1000
    })

    playStartedAt = Date.now()
    get().syncDspFromSettings()

    try {
      await engineInstance?.playSource(src, track.codec, startAtSec, useCrossfade)
      persistQueueState(get())
      broadcastToSecondaryWindows(get())
      void get().loadLyricsForCurrent(track)

      // Dynamic accent from album art
      const artUrl = getTrackArtworkSrc(track)
      if (artUrl) {
        void extractDominantColor(artUrl).then((hex) => {
          useSettingsStore.getState().setDynamicAccent(hex)
        })
      } else {
        useSettingsStore.getState().setDynamicAccent(null)
      }

      // Windows MediaSession integration
      if ('mediaSession' in navigator) {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: track.title,
          artist: track.artistName,
          album: track.albumTitle,
          artwork: artUrl ? [{ src: artUrl, sizes: '512x512', type: 'image/jpeg' }] : []
        })
        navigator.mediaSession.setActionHandler('play', () => void get().togglePlayPause())
        navigator.mediaSession.setActionHandler('pause', () => void get().togglePlayPause())
        navigator.mediaSession.setActionHandler('nexttrack', () => void get().next(false))
        navigator.mediaSession.setActionHandler('previoustrack', () => void get().prev())
      }
    } catch (err) {
      set({
        isPlaying: false,
        errorMessage: err instanceof Error ? err.message : 'Playback failed'
      })
    }
  },

  togglePlayPause: async () => {
    const st = get()
    if (!st.currentTrack) {
      if (st.queue.length > 0) {
        await st.playTrack(st.queue[0]!, st.queue)
      }
      return
    }
    if (st.isPlaying) {
      engineInstance?.pause()
      set({ isPlaying: false })
      persistQueueState(get())
      broadcastToSecondaryWindows(get())
    } else {
      const src = getTrackAudioSrc(st.currentTrack)
      if (src) {
        // If audio element has no src loaded yet (e.g., after restart), load at saved position
        await engineInstance?.playSource(src, st.currentTrack.codec, st.currentTimeSec, false)
        set({ isPlaying: true })
        broadcastToSecondaryWindows(get())
      }
    }
  },

  next: async (useCrossfade = false) => {
    const st = get()
    if (st.queue.length === 0) return

    // Record skip if manually skipped early
    if (!useCrossfade && st.currentTrack && st.currentTimeSec < st.durationSec * 0.65) {
      void window.sposhify.stats.recordPlay(
        st.currentTrack.id,
        Math.max(0, Date.now() - playStartedAt),
        false,
        true
      )
    }

    let nextIdx = st.currentIndex + 1
    if (st.shuffleMode === 'track' && st.shuffledIndexes.length === st.queue.length) {
      const posInShuffle = st.shuffledIndexes.indexOf(st.currentIndex)
      const nextPos = posInShuffle + 1
      if (nextPos < st.shuffledIndexes.length) {
        nextIdx = st.shuffledIndexes[nextPos]!
      } else if (st.repeatMode === 'all') {
        nextIdx = st.shuffledIndexes[0]!
      } else {
        nextIdx = st.queue.length
      }
    }

    if (nextIdx >= st.queue.length) {
      if (st.radioMode && st.currentTrack) {
        const catalog = [...useLibraryStore.getState().tracks, ...useLibraryStore.getState().trending]
        const more = generateRadioQueue(st.currentTrack, catalog, 12)
        if (more.length > 0) {
          const expanded = [...st.queue, ...more]
          await st.playTrack(more[0]!, expanded, 0, useCrossfade)
          return
        }
      }
      if (st.repeatMode === 'all') {
        nextIdx = 0
      } else {
        engineInstance?.pause()
        set({ isPlaying: false })
        return
      }
    }

    const nextTrack = st.queue[nextIdx]
    if (nextTrack) {
      await st.playTrack(nextTrack, st.queue, 0, useCrossfade)
    }
  },

  prev: async () => {
    const st = get()
    if (st.queue.length === 0) return
    if (st.currentTimeSec > 3) {
      get().seek(0)
      return
    }
    let prevIdx = st.currentIndex - 1
    if (prevIdx < 0) {
      prevIdx = st.repeatMode === 'all' ? st.queue.length - 1 : 0
    }
    const prevTrack = st.queue[prevIdx]
    if (prevTrack) {
      await st.playTrack(prevTrack, st.queue, 0, false)
    }
  },

  seek: (seconds) => {
    engineInstance?.seek(seconds)
    set({ currentTimeSec: seconds })
    broadcastToSecondaryWindows(get())
  },

  setShuffleMode: (mode) => {
    const st = get()
    const shuffledIndexes =
      mode === 'track' ? buildShuffledIndexes(st.queue.length, st.currentIndex) : []
    set({ shuffleMode: mode, shuffledIndexes })
    persistQueueState(get())
    broadcastToSecondaryWindows(get())
  },

  cycleRepeatMode: () => {
    const order: RepeatMode[] = ['none', 'all', 'one']
    const next = order[(order.indexOf(get().repeatMode) + 1) % order.length]!
    set({ repeatMode: next })
    persistQueueState(get())
    broadcastToSecondaryWindows(get())
  },

  addToQueue: (track) => {
    set((s) => ({ queue: [...s.queue, track] }))
    persistQueueState(get())
  },

  playNextInQueue: (track) => {
    set((s) => {
      const idx = Math.max(0, s.currentIndex + 1)
      const next = [...s.queue]
      next.splice(idx, 0, track)
      return { queue: next }
    })
    persistQueueState(get())
  },

  removeFromQueue: (index) => {
    set((s) => {
      const next = s.queue.filter((_, i) => i !== index)
      let nextCurrent = s.currentIndex
      if (index < s.currentIndex) nextCurrent--
      if (nextCurrent >= next.length) nextCurrent = next.length - 1
      return { queue: next, currentIndex: nextCurrent }
    })
    persistQueueState(get())
  },

  reorderQueue: (fromIndex, toIndex) => {
    set((s) => {
      const next = [...s.queue]
      const [moved] = next.splice(fromIndex, 1)
      if (!moved) return s
      next.splice(toIndex, 0, moved)
      const currentId = s.currentTrack?.id
      const currentIndex = currentId ? next.findIndex((t) => t.id === currentId) : s.currentIndex
      return { queue: next, currentIndex }
    })
    persistQueueState(get())
  },

  startRadio: async (seedTrack) => {
    const catalog = [...useLibraryStore.getState().tracks, ...useLibraryStore.getState().trending]
    const radioTracks = generateRadioQueue(seedTrack, catalog, 24)
    const fullQueue = [seedTrack, ...radioTracks]
    set({ radioMode: true })
    await get().playTrack(seedTrack, fullQueue, 0, false)
  },

  setSleepTimer: (minutes) => {
    if (sleepInterval !== null) {
      window.clearInterval(sleepInterval)
      sleepInterval = null
    }
    if (minutes === null || minutes <= 0) {
      set({ sleepTimerEndsAt: null })
      return
    }
    const endsAt = Date.now() + minutes * 60_000
    set({ sleepTimerEndsAt: endsAt })
    sleepInterval = window.setInterval(() => {
      const target = get().sleepTimerEndsAt
      if (target && Date.now() >= target) {
        if (sleepInterval !== null) window.clearInterval(sleepInterval)
        sleepInterval = null
        engineInstance?.pause()
        set({ isPlaying: false, sleepTimerEndsAt: null })
        broadcastToSecondaryWindows(get())
      }
    }, 1000)
  },

  loadLyricsForCurrent: async (forceTrack) => {
    const track = forceTrack ?? get().currentTrack
    if (!track) {
      set({ lyrics: null, lyricsLoading: false })
      return
    }
    set({ lyricsLoading: true })
    try {
      const lyrics = await window.sposhify.lyrics.get(track.id)
      if (get().currentTrack?.id === track.id) {
        set({ lyrics, lyricsLoading: false })
      }
    } catch {
      set({ lyrics: null, lyricsLoading: false })
    }
  }
}))
