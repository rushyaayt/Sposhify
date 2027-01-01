import { createHash } from 'node:crypto'
import type { WatchedFolder } from '@shared/types/track'
import type { DatabaseAdapter } from '../database'

interface FolderRow {
  id: string
  folder_path: string
  enabled: number
  last_scan_at: number | null
  track_count: number
}

function mapFolder(row: FolderRow): WatchedFolder {
  return {
    id: row.id,
    folderPath: row.folder_path,
    enabled: row.enabled === 1,
    lastScanAt: row.last_scan_at,
    trackCount: row.track_count
  }
}

export class FoldersRepository {
  constructor(private readonly db: DatabaseAdapter) {}

  listFolders(): WatchedFolder[] {
    const rows = this.db.query<FolderRow>('SELECT * FROM watched_folders ORDER BY folder_path ASC')
    return rows.map(mapFolder)
  }

  addFolder(folderPath: string): WatchedFolder {
    const existing = this.db.queryOne<FolderRow>(
      'SELECT * FROM watched_folders WHERE folder_path = ?',
      [folderPath]
    )
    if (existing) return mapFolder(existing)

    const id = createHash('sha256').update(folderPath).digest('hex').slice(0, 16)
    this.db.run(
      'INSERT INTO watched_folders (id, folder_path, enabled, last_scan_at, track_count) VALUES (?, ?, 1, NULL, 0)',
      [id, folderPath]
    )
    return {
      id,
      folderPath,
      enabled: true,
      lastScanAt: null,
      trackCount: 0
    }
  }

  removeFolder(folderId: string): WatchedFolder | null {
    const row = this.db.queryOne<FolderRow>('SELECT * FROM watched_folders WHERE id = ?', [
      folderId
    ])
    if (!row) return null
    this.db.run('DELETE FROM watched_folders WHERE id = ?', [folderId])
    return mapFolder(row)
  }

  updateFolderScanStats(folderId: string, trackCount: number): void {
    this.db.run('UPDATE watched_folders SET last_scan_at = ?, track_count = ? WHERE id = ?', [
      Date.now(),
      trackCount,
      folderId
    ])
  }
}
