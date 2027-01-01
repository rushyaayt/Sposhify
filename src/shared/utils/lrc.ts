import type { LrcLine } from '../types/lyrics'

const LRC_TIME_TAG_RE = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g

/**
 * Parses standard LRC text into sorted timestamped lyric lines.
 * Supports multiple time tags per line (e.g. `[00:12.00][01:04.50]Chorus line`).
 */
export function parseLrc(rawLrc: string): LrcLine[] {
  const lines: LrcLine[] = []
  const rawLines = rawLrc.split(/\r?\n/)

  for (const rawLine of rawLines) {
    const timestamps: number[] = []
    let match: RegExpExecArray | null
    LRC_TIME_TAG_RE.lastIndex = 0

    while ((match = LRC_TIME_TAG_RE.exec(rawLine)) !== null) {
      const minutes = Number(match[1])
      const seconds = Number(match[2])
      const fracRaw = match[3] ?? '0'
      // 2 digits = centiseconds (x10 ms), 3 digits = milliseconds, 1 digit = deciseconds (x100 ms)
      const ms =
        fracRaw.length === 3
          ? Number(fracRaw)
          : fracRaw.length === 2
            ? Number(fracRaw) * 10
            : Number(fracRaw) * 100

      timestamps.push(minutes * 60_000 + seconds * 1000 + ms)
    }

    if (timestamps.length === 0) continue

    const text = rawLine.replace(LRC_TIME_TAG_RE, '').trim()
    for (const timeMs of timestamps) {
      lines.push({ timeMs, text })
    }
  }

  lines.sort((a, b) => a.timeMs - b.timeMs)
  return lines
}

/**
 * Binary search for the active lyric line index at `positionMs`.
 * Returns -1 if `positionMs` is before the first line.
 */
export function findActiveLrcLineIndex(lines: readonly LrcLine[], positionMs: number): number {
  if (lines.length === 0) return -1
  const first = lines[0]
  if (!first || positionMs < first.timeMs) return -1

  let lo = 0
  let hi = lines.length - 1
  let result = 0

  while (lo <= hi) {
    const mid = (lo + hi) >>> 1
    const midLine = lines[mid]
    if (!midLine) break
    if (midLine.timeMs <= positionMs) {
      result = mid
      lo = mid + 1
    } else {
      hi = mid - 1
    }
  }

  return result
}
