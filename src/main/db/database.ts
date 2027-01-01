import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import initSqlJs, { type Database as SqlJsDatabase, type SqlJsStatic } from 'sql.js'
import { SCHEMA_DDL, SCHEMA_VERSION } from './schema'

export type SqlValue = string | number | null | Uint8Array

export interface DatabaseAdapter {
  query<T = Record<string, unknown>>(sql: string, params?: SqlValue[]): T[]
  queryOne<T = Record<string, unknown>>(sql: string, params?: SqlValue[]): T | null
  run(sql: string, params?: SqlValue[]): void
  transaction<T>(fn: () => T): T
  flushSync(): void
  close(): void
}

export interface SqlJsAdapterOptions {
  dbPath: string | null // null for pure in-memory (tests)
  wasmPath?: string
  flushDebounceMs?: number
}

function resolveDefaultWasmPath(): string {
  const candidates = [
    join(__dirname, 'sql-wasm.wasm'),
    join(process.cwd(), 'node_modules/sql.js/dist/sql-wasm.wasm')
  ]
  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate
    }
  }
  try {
    const req = createRequire(import.meta.url)
    return req.resolve('sql.js/dist/sql-wasm.wasm')
  } catch {
    return candidates[1]!
  }
}

export class SqlJsAdapter implements DatabaseAdapter {
  private db: SqlJsDatabase
  private readonly dbPath: string | null
  private readonly flushDebounceMs: number
  private dirty = false
  private flushTimer: NodeJS.Timeout | null = null
  private closed = false

  private constructor(db: SqlJsDatabase, dbPath: string | null, flushDebounceMs: number) {
    this.db = db
    this.dbPath = dbPath
    this.flushDebounceMs = flushDebounceMs
  }

  static async create(options: SqlJsAdapterOptions): Promise<SqlJsAdapter> {
    const wasmPath = options.wasmPath ?? resolveDefaultWasmPath()
    const wasmBinary = readFileSync(wasmPath)
    const SQL: SqlJsStatic = await initSqlJs({
      wasmBinary: wasmBinary.buffer.slice(
        wasmBinary.byteOffset,
        wasmBinary.byteOffset + wasmBinary.byteLength
      )
    })

    let db: SqlJsDatabase
    if (options.dbPath && existsSync(options.dbPath)) {
      const fileBytes = readFileSync(options.dbPath)
      db = new SQL.Database(fileBytes)
    } else {
      db = new SQL.Database()
    }

    const adapter = new SqlJsAdapter(db, options.dbPath, options.flushDebounceMs ?? 500)
    adapter.initializeSchema()
    return adapter
  }

  private initializeSchema(): void {
    this.db.run(SCHEMA_DDL)
    const existing = this.queryOne<{ version: number }>(
      'SELECT version FROM schema_migrations WHERE version = ?',
      [SCHEMA_VERSION]
    )
    if (!existing) {
      this.db.run('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)', [
        SCHEMA_VERSION,
        Date.now()
      ])
      this.markDirty()
      this.flushSync()
    }
  }

  query<T = Record<string, unknown>>(sql: string, params: SqlValue[] = []): T[] {
    const stmt = this.db.prepare(sql)
    try {
      stmt.bind(params)
      const rows: T[] = []
      while (stmt.step()) {
        rows.push(stmt.getAsObject() as T)
      }
      return rows
    } finally {
      stmt.free()
    }
  }

  queryOne<T = Record<string, unknown>>(sql: string, params: SqlValue[] = []): T | null {
    const rows = this.query<T>(sql, params)
    return rows[0] ?? null
  }

  run(sql: string, params: SqlValue[] = []): void {
    this.db.run(sql, params)
    this.markDirty()
  }

  transaction<T>(fn: () => T): T {
    this.db.run('BEGIN TRANSACTION')
    try {
      const result = fn()
      this.db.run('COMMIT')
      this.markDirty()
      return result
    } catch (error) {
      try {
        this.db.run('ROLLBACK')
      } catch {
        // ignore rollback error if transaction wasn't active
      }
      throw error
    }
  }

  private markDirty(): void {
    if (!this.dbPath || this.closed) return
    this.dirty = true
    if (this.flushTimer) {
      clearTimeout(this.flushTimer)
    }
    this.flushTimer = setTimeout(() => {
      this.flushTimer = null
      this.flushSync()
    }, this.flushDebounceMs)
  }

  flushSync(): void {
    if (!this.dbPath || !this.dirty || this.closed) return
    if (this.flushTimer) {
      clearTimeout(this.flushTimer)
      this.flushTimer = null
    }
    const dir = dirname(this.dbPath)
    mkdirSync(dir, { recursive: true })
    const tmpPath = `${this.dbPath}.tmp`
    const data = this.db.export()
    writeFileSync(tmpPath, Buffer.from(data))
    renameSync(tmpPath, this.dbPath)
    this.dirty = false
  }

  close(): void {
    if (this.closed) return
    this.flushSync()
    if (this.flushTimer) {
      clearTimeout(this.flushTimer)
      this.flushTimer = null
    }
    this.db.close()
    this.closed = true
  }
}
