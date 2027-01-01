import type { CrossfadeStyle } from '@shared/types/player'

export const EQ_FREQUENCIES = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000] as const

export function computeCrossfadeGains(
  progress: number,
  style: CrossfadeStyle
): { outgoing: number; incoming: number } {
  const t = Math.min(1, Math.max(0, progress))
  switch (style) {
    case 'linear':
      return { outgoing: 1 - t, incoming: t }
    case 's-curve': {
      const s = t * t * (3 - 2 * t)
      return { outgoing: 1 - s, incoming: s }
    }
    case 'equal-power':
    default:
      return {
        outgoing: Math.cos(t * Math.PI * 0.5),
        incoming: Math.sin(t * Math.PI * 0.5)
      }
  }
}

export function computeGaplessPaddingSec(codec: string | null | undefined): number {
  const c = (codec ?? '').toLowerCase()
  if (c.includes('flac') || c.includes('wav') || c.includes('pcm')) {
    return 0.065
  }
  return 0.116
}

export function buildShuffledIndexes(length: number, currentIndex: number): number[] {
  const indexes = Array.from({ length }, (_, i) => i)
  for (let i = indexes.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const tmp = indexes[i]!
    indexes[i] = indexes[j]!
    indexes[j] = tmp
  }
  if (currentIndex >= 0 && currentIndex < length) {
    const pos = indexes.indexOf(currentIndex)
    if (pos > 0) {
      const tmp = indexes[0]!
      indexes[0] = indexes[pos]!
      indexes[pos] = tmp
    }
  }
  return indexes
}

export function dbToLinear(db: number): number {
  return Math.pow(10, db / 20)
}
