import type { DatabaseAdapter } from '../database'

export interface OfflineDownloadRecord {
  trackId: string
  localFilePath: string
  fileSize: number
  license: string
  sourceUrl: string
  downloadedAt: number
}

export class DownloadsRepository {
  constructor(private readonly db: DatabaseAdapter) {}

  list(): OfflineDownloadRecord[] {
    const rows = this.db.query<{
      track_id: string
      local_file_path: string
      file_size: number
      license: string
      source_url: string
      downloaded_at: number
    }>(`SELECT * FROM offline_downloads ORDER BY downloaded_at DESC`)
    return rows.map((r) => ({
      trackId: r.track_id,
      localFilePath: r.local_file_path,
      fileSize: r.file_size,
      license: r.license,
      sourceUrl: r.source_url,
      downloadedAt: r.downloaded_at
    }))
  }

  getByTrackId(trackId: string): OfflineDownloadRecord | null {
    const r = this.db.queryOne<{
      track_id: string
      local_file_path: string
      file_size: number
      license: string
      source_url: string
      downloaded_at: number
    }>(`SELECT * FROM offline_downloads WHERE track_id = ?`, [trackId])
    if (!r) return null
    return {
      trackId: r.track_id,
      localFilePath: r.local_file_path,
      fileSize: r.file_size,
      license: r.license,
      sourceUrl: r.source_url,
      downloadedAt: r.downloaded_at
    }
  }

  upsert(record: OfflineDownloadRecord): void {
    this.db.run(
      `INSERT OR REPLACE INTO offline_downloads (
        track_id, local_file_path, file_size, license, source_url, downloaded_at
      ) VALUES (?, ?, ?, ?, ?, ?)`,
      [
        record.trackId,
        record.localFilePath,
        record.fileSize,
        record.license,
        record.sourceUrl,
        record.downloadedAt
      ]
    )
  }

  remove(trackId: string): void {
    this.db.run(`DELETE FROM offline_downloads WHERE track_id = ?`, [trackId])
  }
}
