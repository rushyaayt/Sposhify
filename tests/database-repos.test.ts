import { describe, expect, it } from 'vitest'
import { SqlJsAdapter } from '../src/main/db/database'
import { FavoritesRepository } from '../src/main/db/repositories/favorites.repo'
import { FoldersRepository } from '../src/main/db/repositories/folders.repo'
import { PlaylistsRepository } from '../src/main/db/repositories/playlists.repo'
import { QueueRepository } from '../src/main/db/repositories/queue.repo'
import { SettingsRepository } from '../src/main/db/repositories/settings.repo'
import { StatsRepository } from '../src/main/db/repositories/stats.repo'
import { TracksRepository } from '../src/main/db/repositories/tracks.repo'

describe('SQLite Repositories (in-memory sql.js)', () => {
  it('persists tracks, playlists, reordering, favorites, queue, settings, and stats', async () => {
    const db = await SqlJsAdapter.create({ dbPath: null })
    const tracksRepo = new TracksRepository(db)
    const foldersRepo = new FoldersRepository(db)
    const playlistsRepo = new PlaylistsRepository(db, tracksRepo)
    const favoritesRepo = new FavoritesRepository(db, tracksRepo)
    const queueRepo = new QueueRepository(db)
    const settingsRepo = new SettingsRepository(db)
    const statsRepo = new StatsRepository(db, tracksRepo)

    foldersRepo.addFolder('C:\\Music')
    expect(foldersRepo.listFolders()).toHaveLength(1)

    const now = Date.now()
    for (const id of ['t1', 't2', 't3']) {
      tracksRepo.upsertTrack({
        id,
        title: `Song ${id}`,
        artistId: 'art1',
        artistName: 'Test Artist',
        albumId: 'alb1',
        albumTitle: 'Test Album',
        genre: 'Electronic',
        moodTags: ['chill'],
        durationMs: 200000,
        trackNumber: 1,
        discNumber: 1,
        year: 2025,
        bpm: 120,
        energy: 0.6,
        bitrate: 320000,
        sampleRate: 44100,
        codec: 'MP3',
        filePath: `C:\\Music\\${id}.mp3`,
        streamUrl: null,
        artworkPath: null,
        sourceType: 'local',
        downloadable: false,
        license: null,
        fileMtime: now,
        fileSize: 5000,
        createdAt: now,
        updatedAt: now
      })
    }

    expect(tracksRepo.listTracks()).toHaveLength(3)

    const pl = playlistsRepo.create('My Mix', 'Desc')
    playlistsRepo.addTracks(pl.id, ['t1', 't2', 't3'])
    playlistsRepo.reorderTracks(pl.id, 0, 2)
    const loadedPl = playlistsRepo.getById(pl.id)
    expect(loadedPl?.tracks.map((t) => t.id)).toEqual(['t2', 't3', 't1'])

    expect(favoritesRepo.toggle('t1')).toBe(true)
    expect(favoritesRepo.list().map((t) => t.id)).toEqual(['t1'])

    queueRepo.save({
      items: ['t1', 't2'],
      shuffledIndexes: [],
      currentIndex: 1,
      positionMs: 42000,
      shuffleMode: 'none',
      repeatMode: 'all'
    })
    const q = queueRepo.load()
    expect(q.currentIndex).toBe(1)
    expect(q.positionMs).toBe(42000)

    settingsRepo.set('theme', 'light')
    expect(settingsRepo.get('theme')).toBe('light')

    statsRepo.recordPlay('t1', 180000, true, false)
    const summary = statsRepo.getSummary()
    expect(summary.totalPlays).toBe(1)
    expect(summary.topTracks[0]?.trackId).toBe('t1')

    db.close()
  })
})
