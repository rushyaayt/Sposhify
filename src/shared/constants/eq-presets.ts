import type { EqPreset } from '../types/player'

export const EQ_FREQUENCIES = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000] as const

export const EQ_BAND_LABELS = ['32', '64', '125', '250', '500', '1K', '2K', '4K', '8K', '16K'] as const

export const EQ_FILTER_Q = 1.41

export const EQ_PRESETS: readonly EqPreset[] = [
  {
    id: 'flat',
    name: 'Flat',
    gains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
  },
  {
    id: 'bass-boost',
    name: 'Bass Boost',
    gains: [6, 5, 4, 2, 0, 0, 0, 0, 0, 0]
  },
  {
    id: 'rock',
    name: 'Rock',
    gains: [4, 3, 1, -1, -1, 1, 3, 4, 4, 3]
  },
  {
    id: 'pop',
    name: 'Pop',
    gains: [-1, 1, 3, 4, 3, 0, -1, -1, 1, 2]
  },
  {
    id: 'classical',
    name: 'Classical',
    gains: [3, 2, 1, 0, 0, 0, -1, 1, 2, 3]
  },
  {
    id: 'jazz',
    name: 'Jazz',
    gains: [3, 2, 1, 2, -1, -1, 0, 1, 2, 3]
  },
  {
    id: 'electronic',
    name: 'Electronic',
    gains: [5, 4, 2, 0, -1, 1, 1, 3, 4, 5]
  },
  {
    id: 'vocal',
    name: 'Vocal',
    gains: [-2, -2, -1, 1, 3, 4, 4, 2, 0, -1]
  }
]
