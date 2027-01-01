import { createWriteStream, existsSync, mkdirSync, statSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import type { Track } from '@shared/types/track'
import { DownloadsRepository, type OfflineDownloadRecord } from '../db/repositories/downloads.repo'
import { TracksRepository } from '../db/repositories/tracks.repo'

interface AudiusTrack {
  id: string
  title: string
  duration: number
  genre?: string
  mood?: string
  is_downloadable?: boolean
  license?: string
  artwork?: { '150x150'?: string; '480x480'?: string }
  user?: { id: string; name: string }
}

interface ArchiveDoc {
  identifier: string
  title?: string
  creator?: string | string[]
  subject?: string | string[]
  licenseurl?: string
  year?: string
}

const AUDIUS_BASE = 'https://discoveryprovider.audius.co/v1'
const APP_NAME = 'Sposhify'

function mapAudiusTrack(item: AudiusTrack): Track {
  const artistName = item.user?.name?.trim() || 'Independent Artist'
  const genre = item.genre?.trim() || 'Electronic'
  const moodTags = item.mood ? [item.mood.toLowerCase()] : ['chill']
  const artwork = item.artwork?.['480x480'] || item.artwork?.['150x150'] || null
  const streamUrl = `${AUDIUS_BASE}/tracks/${encodeURIComponent(item.id)}/stream?app_name=${APP_NAME}`

  return {
    id: `audius_${item.id}`,
    title: item.title || 'Untitled Track',
    artistId: item.user?.id ? `audius_art_${item.user.id}` : null,
    artistName,
    albumId: null,
    albumTitle: 'Audius Discovery',
    genre,
    moodTags,
    durationMs: Math.round((item.duration || 0) * 1000),
    trackNumber: null,
    discNumber: null,
    year: null,
    bpm: null,
    energy: null,
    bitrate: 320000,
    sampleRate: 44100,
    codec: 'MP3',
    filePath: null,
    streamUrl,
    artworkPath: artwork,
    sourceType: 'audius',
    downloadable: Boolean(item.is_downloadable),
    license: item.license || 'Audius Streaming License',
    fileMtime: null,
    fileSize: null,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    isFavorite: false
  }
}

export class OnlineDiscoveryService {
  constructor(
    private readonly tracksRepo: TracksRepository,
    private readonly downloadsRepo: DownloadsRepository,
    private readonly downloadsDir: string
  ) {
    mkdirSync(this.downloadsDir, { recursive: true })
  }

  private async fetchAudius(path: string): Promise<Track[]> {
    try {
      const res = await fetch(`${AUDIUS_BASE}${path}`, {
        headers: { Accept: 'application/json', 'User-Agent': 'Sposhify/1.0.0' },
        signal: AbortSignal.timeout(8000)
      })
      if (!res.ok) return []
      const json = (await res.json()) as { data?: AudiusTrack[] }
      if (!Array.isArray(json.data)) return []
      return json.data.filter((t) => Boolean(t.id && t.title)).map(mapAudiusTrack)
    } catch {
      return []
    }
  }

  private async fetchArchiveAudio(query: string, limit = 12): Promise<Track[]> {
    try {
      const q = `mediatype:(audio) AND (${query}) AND format:(MP3 OR VBR MP3)`
      const url = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(q)}&fl[]=identifier,title,creator,subject,licenseurl,year&rows=${limit}&output=json`
      const res = await fetch(url, {
        headers: { Accept: 'application/json', 'User-Agent': 'Sposhify/1.0.0' },
        signal: AbortSignal.timeout(8000)
      })
      if (!res.ok) return []
      const json = (await res.json()) as { response?: { docs?: ArchiveDoc[] } }
      const docs = json.response?.docs ?? []

      return docs.slice(0, limit).map((doc) => {
        const creator = Array.isArray(doc.creator) ? doc.creator[0] : doc.creator
        const subject = Array.isArray(doc.subject) ? doc.subject[0] : doc.subject
        const id = `archive_${doc.identifier}`
        const streamUrl = `https://archive.org/download/${encodeURIComponent(doc.identifier)}/${encodeURIComponent(doc.identifier)}_vbr.mp3`
        return {
          id,
          title: doc.title?.trim() || doc.identifier,
          artistId: null,
          artistName: creator?.trim() || 'Internet Archive',
          albumId: null,
          albumTitle: 'Internet Archive Audio',
          genre: subject?.trim() || 'Archive',
          moodTags: ['chill'],
          durationMs: 0,
          trackNumber: null,
          discNumber: null,
          year: doc.year ? Number.parseInt(doc.year, 10) || null : null,
          bpm: null,
          energy: null,
          bitrate: 192000,
          sampleRate: 44100,
          codec: 'MP3',
          filePath: null,
          streamUrl,
          artworkPath: `https://archive.org/services/img/${encodeURIComponent(doc.identifier)}`,
          sourceType: 'archive',
          downloadable: true,
          license: doc.licenseurl || 'Creative Commons / Public Domain',
          fileMtime: null,
          fileSize: null,
          createdAt: Date.now(),
          updatedAt: Date.now(),
          isFavorite: false
        } satisfies Track
      })
    } catch {
      return []
    }
  }

  async getTrending(genre?: string): Promise<Track[]> {
    const genreParam = genre && genre !== 'All' ? `&genre=${encodeURIComponent(genre)}` : ''
    const audius = await this.fetchAudius(`/tracks/trending?app_name=${APP_NAME}&limit=24${genreParam}`)
    return audius
  }

  async getNewReleases(): Promise<Track[]> {
    const [audius, archive] = await Promise.all([
      this.fetchAudius(`/tracks/trending?app_name=${APP_NAME}&time=week&limit=16`),
      this.fetchArchiveAudio('collection:netlabels OR subject:electronic OR subject:ambient', 8)
    ])
    return [...audius, ...archive]
  }

  async search(query: string): Promise<Track[]> {
    if (!query.trim()) return []
    const [audius, archive] = await Promise.all([
      this.fetchAudius(`/tracks/search?query=${encodeURIComponent(query.trim())}&app_name=${APP_NAME}&limit=20`),
      this.fetchArchiveAudio(`title:(${query.trim()}) OR creator:(${query.trim()})`, 8)
    ])
    return [...audius, ...archive]
  }

  async getByGenre(genre: string): Promise<Track[]> {
    return this.getTrending(genre)
  }

  listDownloads(): OfflineDownloadRecord[] {
    return this.downloadsRepo.list()
  }

  async downloadAuthorizedTrack(track: Track): Promise<OfflineDownloadRecord> {
    if (!track.downloadable) {
      throw new Error('This track is not authorized for offline download by its source license.')
    }
    if (!track.streamUrl) {
      throw new Error('Track has no valid stream URL.')
    }

    const existing = this.downloadsRepo.getByTrackId(track.id)
    if (existing && existsSync(existing.localFilePath)) {
      return existing
    }

    const safeId = track.id.replace(/[^a-zA-Z0-9_-]/g, '_')
    const localFilePath = join(this.downloadsDir, `${safeId}.mp3`)

    const res = await fetch(track.streamUrl, {
      headers: { 'User-Agent': 'Sposhify/1.0.0' },
      signal: AbortSignal.timeout(60000)
    })
    if (!res.ok || !res.body) {
      throw new Error(`Download failed with status ${res.status}`)
    }

    const nodeStream = Readable.fromWeb(res.body as unknown as import('node:stream/web').ReadableStream)
    await pipeline(nodeStream, createWriteStream(localFilePath))

    const stat = statSync(localFilePath)
    const now = Date.now()
    const upsertInput: Omit<Track, 'isFavorite'> = {
      id: track.id,
      title: track.title,
      artistId: track.artistId,
      artistName: track.artistName,
      albumId: track.albumId,
      albumTitle: track.albumTitle,
      genre: track.genre,
      moodTags: track.moodTags,
      durationMs: track.durationMs,
      trackNumber: track.trackNumber,
      discNumber: track.discNumber,
      year: track.year,
      bpm: track.bpm,
      energy: track.energy,
      bitrate: track.bitrate,
      sampleRate: track.sampleRate,
      codec: track.codec ?? 'MP3',
      filePath: localFilePath,
      streamUrl: track.streamUrl,
      artworkPath: track.artworkPath,
      sourceType: 'download',
      downloadable: true,
      license: track.license ?? 'Authorized Offline Download',
      fileMtime: Math.round(stat.mtimeMs),
      fileSize: stat.size,
      createdAt: track.createdAt || now,
      updatedAt: now
    }
    this.tracksRepo.upsertTrack(upsertInput)

    const record: OfflineDownloadRecord = {
      trackId: track.id,
      localFilePath,
      fileSize: stat.size,
      license: upsertInput.license!,
      sourceUrl: track.streamUrl,
      downloadedAt: Date.now()
    }
    this.downloadsRepo.upsert(record)
    return record
  }

  removeDownload(trackId: string): void {
    const existing = this.downloadsRepo.getByTrackId(trackId)
    if (existing && existsSync(existing.localFilePath)) {
      try {
        unlinkSync(existing.localFilePath)
      } catch {
        // ignore
      }
    }
    this.downloadsRepo.remove(trackId)
    const track = this.tracksRepo.getTrackById(trackId)
    if (track && track.sourceType === 'download') {
      this.tracksRepo.deleteTrackById(trackId)
    }
  }
}
