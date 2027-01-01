import { join } from 'node:path'
import { app, session } from 'electron'
import { SqlJsAdapter } from './db/database'
import { DownloadsRepository } from './db/repositories/downloads.repo'
import { FavoritesRepository } from './db/repositories/favorites.repo'
import { FoldersRepository } from './db/repositories/folders.repo'
import { LyricsRepository } from './db/repositories/lyrics.repo'
import { PlaylistsRepository } from './db/repositories/playlists.repo'
import { QueueRepository } from './db/repositories/queue.repo'
import { SearchHistoryRepository } from './db/repositories/search.repo'
import { SettingsRepository } from './db/repositories/settings.repo'
import { StatsRepository } from './db/repositories/stats.repo'
import { TracksRepository } from './db/repositories/tracks.repo'
import { registerIpcHandlers } from './ipc/register-handlers'
import { BackupAndPlaylistService } from './services/backup'
import { LyricsService } from './services/lyrics'
import { registerMediaProtocolHandler, registerMediaScheme } from './services/media-protocol'
import { OnlineDiscoveryService } from './services/online-discovery'
import { LibraryScanner } from './services/scanner'
import { FolderWatcherService } from './services/watcher'
import { WindowManager } from './windows/window-manager'

registerMediaScheme()

let dbAdapter: SqlJsAdapter | null = null
let watcherService: FolderWatcherService | null = null
let windowManager: WindowManager | null = null

async function bootstrap(): Promise<void> {
  const userData = app.getPath('userData')
  const dbPath = join(userData, 'sposhify.db')
  const artworkDir = join(userData, 'artwork')
  const downloadsDir = join(userData, 'downloads')

  dbAdapter = await SqlJsAdapter.create({ dbPath })

  const tracksRepo = new TracksRepository(dbAdapter)
  const foldersRepo = new FoldersRepository(dbAdapter)
  const playlistsRepo = new PlaylistsRepository(dbAdapter, tracksRepo)
  const favoritesRepo = new FavoritesRepository(dbAdapter, tracksRepo)
  const queueRepo = new QueueRepository(dbAdapter)
  const settingsRepo = new SettingsRepository(dbAdapter)
  const statsRepo = new StatsRepository(dbAdapter, tracksRepo)
  const searchRepo = new SearchHistoryRepository(dbAdapter)
  const downloadsRepo = new DownloadsRepository(dbAdapter)
  const lyricsRepo = new LyricsRepository(dbAdapter)

  const scanner = new LibraryScanner(tracksRepo, foldersRepo, artworkDir)
  const onlineService = new OnlineDiscoveryService(tracksRepo, downloadsRepo, downloadsDir)
  const lyricsService = new LyricsService(lyricsRepo, tracksRepo)
  const backupService = new BackupAndPlaylistService(
    tracksRepo,
    playlistsRepo,
    favoritesRepo,
    settingsRepo,
    foldersRepo,
    onlineService
  )

  const preloadPath = join(__dirname, '../preload/index.js')
  windowManager = new WindowManager(preloadPath)

  watcherService = new FolderWatcherService(scanner, tracksRepo, foldersRepo, () => {
    const win = windowManager?.getMainWindow()
    if (win && !win.isDestroyed()) {
      win.webContents.send('library:tracks-updated')
    }
  })

  // Register custom media protocol with strict path allowlist
  registerMediaProtocolHandler(() => {
    const watched = foldersRepo.listFolders().map((f) => f.folderPath)
    return [artworkDir, downloadsDir, ...watched]
  })

  // Restrict permissions to none by default
  session.defaultSession.setPermissionRequestHandler((_wc, _perm, callback) => {
    callback(false)
  })

  registerIpcHandlers({
    tracksRepo,
    foldersRepo,
    playlistsRepo,
    favoritesRepo,
    queueRepo,
    settingsRepo,
    statsRepo,
    searchRepo,
    downloadsRepo,
    lyricsRepo,
    scanner,
    watcher: watcherService,
    onlineService,
    lyricsService,
    backupService,
    windowManager
  })

  windowManager.createMainWindow(() => settingsRepo.get('closeToTray'))
  windowManager.setupTray()
  windowManager.registerMediaShortcuts()
  watcherService.startAll()

  app.on('activate', () => {
    windowManager?.createMainWindow(() => settingsRepo.get('closeToTray'))
  })
}

app.whenReady().then(bootstrap).catch((err) => {
  console.error('Failed to bootstrap Sposhify:', err)
  app.quit()
})

app.on('before-quit', async () => {
  windowManager?.markQuitting()
  windowManager?.dispose()
  await watcherService?.stopAll()
  dbAdapter?.close()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
