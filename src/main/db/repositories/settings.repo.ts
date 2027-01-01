import { DEFAULT_APP_SETTINGS, type AppSettings } from '@shared/types/stats'
import type { DatabaseAdapter } from '../database'

export class SettingsRepository {
  constructor(private readonly db: DatabaseAdapter) {}

  getAll(): AppSettings {
    const rows = this.db.query<{ key: string; value_json: string }>(
      `SELECT key, value_json FROM app_settings`
    )
    const merged: Record<string, unknown> = { ...DEFAULT_APP_SETTINGS }
    for (const row of rows) {
      try {
        merged[row.key] = JSON.parse(row.value_json)
      } catch {
        // ignore malformed setting
      }
    }
    return merged as unknown as AppSettings
  }

  get<K extends keyof AppSettings>(key: K): AppSettings[K] {
    const row = this.db.queryOne<{ value_json: string }>(
      `SELECT value_json FROM app_settings WHERE key = ?`,
      [String(key)]
    )
    if (!row) return DEFAULT_APP_SETTINGS[key]
    try {
      return JSON.parse(row.value_json) as AppSettings[K]
    } catch {
      return DEFAULT_APP_SETTINGS[key]
    }
  }

  set(key: string, value: unknown): void {
    this.db.run(
      `INSERT OR REPLACE INTO app_settings (key, value_json, updated_at) VALUES (?, ?, ?)`,
      [key, JSON.stringify(value), Date.now()]
    )
  }

  setMany(entries: Record<string, unknown>): void {
    const now = Date.now()
    this.db.transaction(() => {
      for (const [key, value] of Object.entries(entries)) {
        this.db.run(
          `INSERT OR REPLACE INTO app_settings (key, value_json, updated_at) VALUES (?, ?, ?)`,
          [key, JSON.stringify(value), now]
        )
      }
    })
  }
}
