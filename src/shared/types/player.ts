import type { Track } from './track'

export type CrossfadeStyle = 'equal-power' | 'linear' | 's-curve'
export type ShuffleMode = 'none' | 'track'
export type RepeatMode = 'none' | 'all' | 'one'

export interface EqBand {
  frequency: number
  label: string
  gainDb: number // -12 .. +12
}

export interface EqPreset {
  id: string
  name: string
  gains: readonly [number, number, number, number, number, number, number, number, number, number]
}

export interface QueueState {
  items: string[] // ordered track IDs
  shuffledIndexes: number[]
  currentIndex: number
  positionMs: number
  shuffleMode: ShuffleMode
  repeatMode: RepeatMode
  updatedAt: number
}

export interface PlaybackSettings {
  volume: number // 0..1
  muted: boolean
  playbackRate: number // 0.5..2.0
  crossfadeEnabled: boolean
  crossfadeDurationSec: number // 0..12
  crossfadeStyle: CrossfadeStyle
  gaplessEnabled: boolean
  preampDb: number // -12..+12
  compressorEnabled: boolean
  eqPresetId: string
  eqGains: number[] // length 10
}

export interface PlayerBroadcastState {
  currentTrack: Track | null
  isPlaying: boolean
  currentTimeSec: number
  durationSec: number
  volume: number
  muted: boolean
  shuffleMode: ShuffleMode
  repeatMode: RepeatMode
}

export type PlayerCommand =
  | { type: 'play-pause' }
  | { type: 'next' }
  | { type: 'prev' }
  | { type: 'seek'; positionSec: number }
  | { type: 'volume'; volume: number }
