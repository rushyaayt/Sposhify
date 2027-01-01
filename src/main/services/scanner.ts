import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { basename, extname, join } from 'node:path'
import { parseFile } from 'music-metadata'
import type { Track } from '@shared/types/track'
import { TracksRepository } from '../db/repositories/tracks.repo'
import { FoldersRepository } from '../db/repositories/folders.repo'

export const SUPPORTED_AUDIO_EXTENSIONS = new Set([
  '.mp3',
  '.flac',
  '.wav',
  '.ogg',
  '.oga',
  '.opus',
  '.m4a',
  '.aac',
  '.webm'
])

export interface ScanProgressEvent {
  folderId: string
  scanned: number
  total: number
  currentFile: string
  done: boolean
}

export function isSupportedAudioFile(filePath: string): boolean {
  return SUPPORTED_AUDIO_EXTENSIONS.has(extname(filePath).toLowerCase())
}

function makeStableId(prefix: string, value: string): string {
  return `${prefix}_${createHash('sha1').update(value.toLowerCase()).digest('hex').slice(0, 16)}`
}

function inferMoodTags(genre: string, bpm?: number): string[] {
  const g = genre.toLowerCase()
  const tags = new Set<string>()
  if (g.includes('ambient') || g.includes('chill') || g.includes('lofi') || g.includes('lo-fi')) {
    tags.add('chill')
    tags.add('focus')
  }
  if (g.includes('classical') || g.includes('instrumental') || g.includes('piano') || g.includes('jazz')) {
    tags.add('focus')
    tags.add('chill')
  }
  if (g.includes('rock') || g.includes('metal') || g.includes('punk') || g.includes('electronic') || g.includes('edm') || g.includes('dance')) {
    tags.add('energetic')
    tags.add('workout')
    tags.add('party')
  }
  if (g.includes('pop') || g.includes('funk') || g.includes('disco')) {
    tags.add('happy')
    tags.add('party')
  }
  if (g.includes('blues') || g.includes('sad') || g.includes('acoustic') || g.includes('folk')) {
    tags.add('sad')
    tags.add('romantic')
  }
  if (g.includes('r&b') || g.includes('soul')) {
    tags.add('romantic')
    tags.add('chill')
  }
  if (bpm && bpm > 122) {
    tags.add('energetic')
    tags.add('workout')
  } else if (bpm && bpm < 85) {
    tags.add('sleep')
    tags.add('chill')
  }
  if (tags.size === 0) tags.add('chill')
  return Array.from(tags)
}

function walkAudioFiles(dir: string, acc: string[] = []): string[] {
  if (!existsSync(dir)) return acc
  try {
    const entries = readdirSync(dir, { withFileTypes: true })
    for (const entry of entries) {
      const fullPath = join(dir, entry.name)
      if (entry.isDirectory()) {
        walkAudioFiles(fullPath, acc)
      } else if (entry.isFile() && isSupportedAudioFile(fullPath)) {
        acc.push(fullPath)
      }
    }
  } catch {
    return acc
  }
  return acc
}

export class LibraryScanner {
  constructor(
    private readonly tracksRepo: TracksRepository,
    private readonly foldersRepo: FoldersRepository,
    private readonly artworkDir: string
  ) {
    mkdirSync(this.artworkDir, { recursive: true })
  }

  async indexFile(filePath: string): Promise<string | null> {
    if (!existsSync(filePath) || !isSupportedAudioFile(filePath)) return null

    let stat: ReturnType<typeof statSync>
    try {
      stat = statSync(filePath)
      if (!stat.isFile()) return null
    } catch {
      return null
    }

    const existing = this.tracksRepo.getTrackByFilePath(filePath)
    if (existing && existing.fileMtime === Math.round(stat.mtimeMs) && existing.fileSize === stat.size) {
      return existing.id
    }

    const fallbackTitle = basename(filePath, extname(filePath))
    let title = fallbackTitle
    let artistName = 'Unknown Artist'
    let albumTitle = 'Unknown Album'
    let genre = 'Unknown'
    let durationMs = 0
    let trackNumber: number | null = null
    let discNumber: number | null = null
    let year: number | null = null
    let bpm: number | null = null
    let bitrate: number | null = null
    let sampleRate: number | null = null
    let codec: string | null = extname(filePath).replace('.', '').toUpperCase()
    let artworkPath: string | null = existing?.artworkPath ?? null

    try {
      const meta = await parseFile(filePath, { duration: true, skipCovers: false })
      const common = meta.common
      const format = meta.format

      if (common.title?.trim()) title = common.title.trim()
      if (common.artist?.trim()) artistName = common.artist.trim()
      else if (common.albumartist?.trim()) artistName = common.albumartist.trim()
      if (common.album?.trim()) albumTitle = common.album.trim()
      if (common.genre && common.genre.length > 0 && common.genre[0]?.trim()) {
        genre = common.genre[0].trim()
      }
      if (typeof format.duration === 'number' && Number.isFinite(format.duration)) {
        durationMs = Math.round(format.duration * 1000)
      }
      if (typeof common.track?.no === 'number') trackNumber = common.track.no
      if (typeof common.disk?.no === 'number') discNumber = common.disk.no
      if (typeof common.year === 'number') year = common.year
      if (typeof common.bpm === 'number') bpm = common.bpm
      if (typeof format.bitrate === 'number') bitrate = Math.round(format.bitrate)
      if (typeof format.sampleRate === 'number') sampleRate = format.sampleRate
      if (format.codec) codec = format.codec

      const picture = common.picture?.[0]
      if (picture && picture.data?.length) {
        const ext = picture.format?.includes('png') ? '.png' : '.jpg'
        const artHash = createHash('sha1').update(`${artistName}|${albumTitle}`).digest('hex').slice(0, 16)
        const targetArt = join(this.artworkDir, `${artHash}${ext}`)
        if (!existsSync(targetArt)) {
          writeFileSync(targetArt, Buffer.from(picture.data))
        }
        artworkPath = targetArt
      }
    } catch {
      // Fall back to filename metadata if tags cannot be parsed
    }

    const trackId = existing?.id ?? makeStableId('trk', filePath)
    const artistId = makeStableId('art', artistName)
    const albumId = makeStableId('alb', `${artistName}::${albumTitle}`)

    const now = Date.now()
    const input: Omit<Track, 'isFavorite'> = {
      id: trackId,
      title,
      artistId,
      artistName,
      albumId,
      albumTitle,
      genre,
      moodTags: inferMoodTags(genre, bpm ?? undefined),
      durationMs,
      trackNumber,
      discNumber,
      year,
      bpm,
      energy: bpm ? Math.min(1, Math.max(0.1, (bpm - 60) / 100)) : null,
      bitrate,
      sampleRate,
      codec,
      filePath,
      streamUrl: null,
      artworkPath,
      sourceType: 'local',
      downloadable: false,
      license: null,
      fileMtime: Math.round(stat.mtimeMs),
      fileSize: stat.size,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now
    }

    this.tracksRepo.upsertTrack(input)
    return trackId
  }

  async scanFolder(
    folderId: string,
    folderPath: string,
    onProgress?: (progress: ScanProgressEvent) => void
  ): Promise<number> {
    const files = walkAudioFiles(folderPath)
    let indexed = 0

    for (let i = 0; i < files.length; i++) {
      const file = files[i]!
      const id = await this.indexFile(file)
      if (id) indexed++
      if (i % 10 === 0 || i === files.length - 1) {
        onProgress?.({
          folderId,
          scanned: i + 1,
          total: files.length,
          currentFile: basename(file),
          done: false
        })
      }
    }

    this.foldersRepo.updateFolderScanStats(folderId, indexed)
    onProgress?.({
      folderId,
      scanned: files.length,
      total: files.length,
      currentFile: '',
      done: true
    })
    return indexed
  }

  async scanAllFolders(onProgress?: (progress: ScanProgressEvent) => void): Promise<number> {
    const folders = this.foldersRepo.listFolders().filter((f) => f.enabled)
    let total = 0
    for (const folder of folders) {
      total += await this.scanFolder(folder.id, folder.folderPath, onProgress)
    }
    return total
  }
}
