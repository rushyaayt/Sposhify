import { describe, expect, it } from 'vitest'
import { EQ_BAND_LABELS, EQ_PRESETS } from '@shared/constants/eq-presets'
import {
  buildShuffledIndexes,
  computeCrossfadeGains,
  computeGaplessPaddingSec,
  dbToLinear,
  EQ_FREQUENCIES
} from '../src/renderer/src/audio/dsp-math'

describe('Web Audio DSP math', () => {
  it('computes equal-power crossfade preserving energy', () => {
    const mid = computeCrossfadeGains(0.5, 'equal-power')
    expect(mid.outgoing ** 2 + mid.incoming ** 2).toBeCloseTo(1, 5)
    expect(computeCrossfadeGains(0, 'linear')).toEqual({ outgoing: 1, incoming: 0 })
    expect(computeCrossfadeGains(1, 's-curve')).toEqual({ outgoing: 0, incoming: 1 })
  })

  it('selects tighter gapless padding for lossless codecs', () => {
    expect(computeGaplessPaddingSec('FLAC')).toBe(0.065)
    expect(computeGaplessPaddingSec('MP3')).toBe(0.116)
  })

  it('shuffles indexes while keeping currentIndex at position 0', () => {
    const shuffled = buildShuffledIndexes(10, 4)
    expect(shuffled).toHaveLength(10)
    expect(shuffled[0]).toBe(4)
    expect(new Set(shuffled).size).toBe(10)
  })

  it('defines 10 EQ bands and valid presets', () => {
    expect(EQ_FREQUENCIES).toHaveLength(10)
    expect(EQ_BAND_LABELS).toHaveLength(10)
    for (const preset of EQ_PRESETS) {
      expect(preset.gains).toHaveLength(10)
    }
    expect(dbToLinear(0)).toBe(1)
    expect(dbToLinear(6)).toBeCloseTo(1.995, 2)
  })
})
