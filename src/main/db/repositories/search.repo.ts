import type { DatabaseAdapter } from '../database'

export class SearchHistoryRepository {
  constructor(private readonly db: DatabaseAdapter) {}

  add(query: string): void {
    const trimmed = query.trim()
    if (!trimmed) return
    this.db.run(
      `INSERT OR REPLACE INTO search_history (query, searched_at) VALUES (?, ?)`,
      [trimmed, Date.now()]
    )
  }

  list(limit = 15): string[] {
    const rows = this.db.query<{ query: string }>(
      `SELECT query FROM search_history ORDER BY searched_at DESC LIMIT ?`,
      [limit]
    )
    return rows.map((r) => r.query)
  }

  clear(): void {
    this.db.run(`DELETE FROM search_history`)
  }
}
