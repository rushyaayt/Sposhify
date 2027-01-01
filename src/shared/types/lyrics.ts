export interface LrcLine {
  timeMs: number
  text: string
}

export interface LyricsResult {
  trackId: string
  provider: 'local_lrc' | 'lrclib' | 'embedded'
  isSynced: boolean
  rawLrc: string
  lines: LrcLine[]
  fetchedAt: number
}
