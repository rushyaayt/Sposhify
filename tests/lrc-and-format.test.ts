import { describe, expect, it } from 'vitest'
import { formatDurationMs, formatDurationSec } from '@shared/utils/format'
import { findActiveLrcLineIndex, parseLrc } from '@shared/utils/lrc'

describe('LRC parser and time sync', () => {
  it('parses synced LRC timestamps and sorts lines', () => {
    const raw = `[00:25.50] Second line\n[00:10.00] First line\n[01:02.250] Third line`
    const lines = parseLrc(raw)
    expect(lines).toHaveLength(3)
    expect(lines[0]).toEqual({ timeMs: 10000, text: 'First line' })
    expect(lines[1]).toEqual({ timeMs: 25500, text: 'Second line' })
    expect(lines[2]).toEqual({ timeMs: 62250, text: 'Third line' })
  })

  it('finds active line index for current playback position', () => {
    const lines = parseLrc('[00:05.00] A\n[00:15.00] B\n[00:30.00] C')
    expect(findActiveLrcLineIndex(lines, 2000)).toBe(-1)
    expect(findActiveLrcLineIndex(lines, 5000)).toBe(0)
    expect(findActiveLrcLineIndex(lines, 18500)).toBe(1)
    expect(findActiveLrcLineIndex(lines, 45000)).toBe(2)
  })

  it('formats durations cleanly', () => {
    expect(formatDurationMs(125000)).toBe('2:05')
    expect(formatDurationSec(65)).toBe('1:05')
  })
})
