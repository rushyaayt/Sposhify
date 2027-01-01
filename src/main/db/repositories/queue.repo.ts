import type { QueueState, RepeatMode, ShuffleMode } from '@shared/types/player'
import type { DatabaseAdapter } from '../database'

interface QueueRow {
  items_json: string
  shuffled_indexes_json: string
  current_index: number
  position_ms: number
  shuffle_mode: ShuffleMode
  repeat_mode: RepeatMode
  updated_at: number
}

export class QueueRepository {
  constructor(private readonly db: DatabaseAdapter) {}

  load(): QueueState {
    const row = this.db.queryOne<QueueRow>(`SELECT * FROM queue_state WHERE id = 1`)
    if (!row) {
      return {
        items: [],
        shuffledIndexes: [],
        currentIndex: -1,
        positionMs: 0,
        shuffleMode: 'none',
        repeatMode: 'none',
        updatedAt: Date.now()
      }
    }
    return {
      items: JSON.parse(row.items_json) as string[],
      shuffledIndexes: JSON.parse(row.shuffled_indexes_json) as number[],
      currentIndex: row.current_index,
      positionMs: row.position_ms,
      shuffleMode: row.shuffle_mode,
      repeatMode: row.repeat_mode,
      updatedAt: row.updated_at
    }
  }

  save(state: Omit<QueueState, 'updatedAt'>): void {
    this.db.run(
      `INSERT OR REPLACE INTO queue_state (
        id, items_json, shuffled_indexes_json, current_index, position_ms, shuffle_mode, repeat_mode, updated_at
      ) VALUES (1, ?, ?, ?, ?, ?, ?, ?)`,
      [
        JSON.stringify(state.items),
        JSON.stringify(state.shuffledIndexes),
        state.currentIndex,
        Math.max(0, Math.round(state.positionMs)),
        state.shuffleMode,
        state.repeatMode,
        Date.now()
      ]
    )
  }
}
