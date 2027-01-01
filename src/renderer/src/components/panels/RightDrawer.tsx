import React, { useEffect, useMemo, useRef } from 'react'
import { ArrowDown, ArrowUp, ExternalLink, FileText, Plus, Trash2, X } from 'lucide-react'
import { findActiveLrcLineIndex } from '@shared/utils/lrc'
import { suggestNextQueueTracks } from '../../engine/recommendations'
import { useLibraryStore } from '../../store/libraryStore'
import { usePlayerStore } from '../../store/playerStore'

interface RightDrawerProps {
  mode: 'queue' | 'lyrics' | null
  onClose: () => void
}

export const RightDrawer: React.FC<RightDrawerProps> = ({ mode, onClose }) => {
  const {
    queue,
    currentIndex,
    currentTrack,
    currentTimeSec,
    lyrics,
    lyricsLoading,
    playTrack,
    addToQueue,
    removeFromQueue,
    reorderQueue,
    seek,
    loadLyricsForCurrent
  } = usePlayerStore()
  const { tracks } = useLibraryStore()
  const activeLineRef = useRef<HTMLButtonElement | null>(null)

  const activeLrcIdx = useMemo(() => {
    if (!lyrics?.isSynced) return -1
    return findActiveLrcLineIndex(lyrics.lines, currentTimeSec * 1000)
  }, [lyrics, currentTimeSec])

  useEffect(() => {
    if (mode === 'lyrics' && activeLineRef.current) {
      activeLineRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }, [activeLrcIdx, mode])

  const smartSuggestions = useMemo(() => {
    const queuedIds = new Set(queue.map((t) => t.id))
    return suggestNextQueueTracks(currentTrack, queuedIds, tracks, 6)
  }, [currentTrack, queue, tracks])

  if (!mode) return null

  const handleImportLrc = async (): Promise<void> => {
    if (!currentTrack) return
    const file = await window.sposhify.dialog.pickLrcFile()
    if (!file) return
    await window.sposhify.lyrics.importLrc(currentTrack.id, file)
    await loadLyricsForCurrent(currentTrack)
  }

  return (
    <aside className="glass-panel flex w-80 shrink-0 flex-col border-l border-white/10">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <h3 className="text-sm font-bold">{mode === 'queue' ? 'Smart Queue' : 'Synchronized Lyrics'}</h3>
        <div className="flex items-center gap-1">
          {mode === 'lyrics' && (
            <>
              <button
                onClick={() => void handleImportLrc()}
                title="Load local .lrc file"
                className="rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <FileText className="h-4 w-4" />
              </button>
              <button
                onClick={() => void window.sposhify.window.toggleLyricsWindow()}
                title="Pop out Floating Desktop Lyrics"
                className="rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <ExternalLink className="h-4 w-4" />
              </button>
            </>
          )}
          <button onClick={onClose} className="rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {mode === 'queue' && (
        <div className="flex-1 space-y-5 overflow-y-auto p-3">
          <div>
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Up Next ({queue.length})
            </div>
            <div className="space-y-1">
              {queue.map((t, idx) => (
                <div
                  key={`${t.id}_${idx}`}
                  className={`flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs ${
                    idx === currentIndex ? 'bg-white/15 text-emerald-400' : 'hover:bg-white/5'
                  }`}
                >
                  <button
                    onClick={() => void playTrack(t, queue)}
                    className="min-w-0 flex-1 truncate text-left font-medium"
                  >
                    {t.title}
                  </button>
                  <button
                    disabled={idx === 0}
                    onClick={() => reorderQueue(idx, idx - 1)}
                    className="p-0.5 text-slate-400 hover:text-white disabled:opacity-30"
                  >
                    <ArrowUp className="h-3 w-3" />
                  </button>
                  <button
                    disabled={idx === queue.length - 1}
                    onClick={() => reorderQueue(idx, idx + 1)}
                    className="p-0.5 text-slate-400 hover:text-white disabled:opacity-30"
                  >
                    <ArrowDown className="h-3 w-3" />
                  </button>
                  <button onClick={() => removeFromQueue(idx)} className="p-0.5 text-slate-400 hover:text-rose-400">
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {smartSuggestions.length > 0 && (
            <div>
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                Smart Suggestions
              </div>
              <div className="space-y-1">
                {smartSuggestions.map((t) => (
                  <div key={t.id} className="flex items-center justify-between rounded-lg bg-white/5 px-2.5 py-1.5 text-xs">
                    <div className="min-w-0 flex-1 truncate">
                      <div className="truncate font-medium">{t.title}</div>
                      <div className="truncate text-[10px] text-slate-400">{t.artistName}</div>
                    </div>
                    <button
                      onClick={() => addToQueue(t)}
                      className="ml-2 rounded-md bg-white/10 p-1 hover:bg-emerald-500 hover:text-black"
                      title="Add to Queue"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {mode === 'lyrics' && (
        <div className="flex-1 overflow-y-auto p-4">
          {!currentTrack ? (
            <div className="text-xs text-slate-400">Play a song to view synchronized lyrics.</div>
          ) : lyricsLoading ? (
            <div className="text-xs text-slate-400">Searching local .lrc and LRCLIB...</div>
          ) : !lyrics ? (
            <div className="space-y-3 text-xs text-slate-400">
              <p>No lyrics found for "{currentTrack.title}".</p>
              <button
                onClick={() => void handleImportLrc()}
                className="rounded-lg bg-white/10 px-3 py-1.5 font-semibold text-white hover:bg-white/20"
              >
                Import Local .lrc File
              </button>
            </div>
          ) : lyrics.isSynced ? (
            <div className="space-y-2.5 py-4">
              {lyrics.lines.map((line, i) => {
                const active = i === activeLrcIdx
                return (
                  <button
                    key={`${line.timeMs}_${i}`}
                    ref={active ? activeLineRef : null}
                    onClick={() => seek(line.timeMs / 1000)}
                    className={`block w-full text-left text-sm transition-all ${
                      active
                        ? 'scale-[1.02] font-bold text-emerald-400'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {line.text || '♪'}
                  </button>
                )
              })}
            </div>
          ) : (
            <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-300">
              {lyrics.rawLrc}
            </pre>
          )}
        </div>
      )}
    </aside>
  )
}
