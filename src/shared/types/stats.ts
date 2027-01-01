export type ThemeMode = 'dark' | 'light'

export interface AppSettings {
  theme: ThemeMode
  accentColor: string
  dynamicAccentFromArt: boolean
  glassmorphism: boolean
  minimizeToTray: boolean
  closeToTray: boolean
  volume: number
  muted: boolean
  playbackRate: number
  crossfadeEnabled: boolean
  crossfadeDurationSec: number
  crossfadeStyle: 'equal-power' | 'linear' | 's-curve'
  gaplessEnabled: boolean
  preampDb: number
  compressorEnabled: boolean
  eqPresetId: string
  eqGains: number[]
  visualizerMode: 'bars' | 'wave' | 'off'
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  theme: 'dark',
  accentColor: '#1db954',
  dynamicAccentFromArt: true,
  glassmorphism: true,
  minimizeToTray: false,
  closeToTray: false,
  volume: 0.8,
  muted: false,
  playbackRate: 1.0,
  crossfadeEnabled: true,
  crossfadeDurationSec: 4,
  crossfadeStyle: 'equal-power',
  gaplessEnabled: true,
  preampDb: 0,
  compressorEnabled: true,
  eqPresetId: 'flat',
  eqGains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  visualizerMode: 'bars'
}

export interface ListeningStatsSummary {
  totalPlays: number
  totalListeningMs: number
  topTracks: Array<{ trackId: string; title: string; artistName: string; artworkPath: string | null; playCount: number }>
  topArtists: Array<{ artistName: string; playCount: number }>
  topGenres: Array<{ genre: string; playCount: number }>
}
