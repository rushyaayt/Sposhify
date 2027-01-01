import { watch, type FSWatcher } from 'chokidar'
import { TracksRepository } from '../db/repositories/tracks.repo'
import { FoldersRepository } from '../db/repositories/folders.repo'
import { isSupportedAudioFile, LibraryScanner } from './scanner'

export class FolderWatcherService {
  private readonly watchers = new Map<string, FSWatcher>()

  constructor(
    private readonly scanner: LibraryScanner,
    private readonly tracksRepo: TracksRepository,
    private readonly foldersRepo: FoldersRepository,
    private readonly onLibraryChanged: () => void
  ) {}

  startAll(): void {
    const folders = this.foldersRepo.listFolders().filter((f) => f.enabled)
    for (const folder of folders) {
      this.watchFolder(folder.folderPath)
    }
  }

  watchFolder(folderPath: string): void {
    if (this.watchers.has(folderPath)) return

    const watcher = watch(folderPath, {
      persistent: true,
      ignoreInitial: true,
      awaitWriteFinish: {
        stabilityThreshold: 800,
        pollInterval: 150
      }
    })

    watcher.on('add', async (filePath) => {
      if (!isSupportedAudioFile(filePath)) return
      const id = await this.scanner.indexFile(filePath)
      if (id) this.onLibraryChanged()
    })

    watcher.on('change', async (filePath) => {
      if (!isSupportedAudioFile(filePath)) return
      const id = await this.scanner.indexFile(filePath)
      if (id) this.onLibraryChanged()
    })

    watcher.on('unlink', (filePath) => {
      if (!isSupportedAudioFile(filePath)) return
      this.tracksRepo.deleteTrackByFilePath(filePath)
      this.onLibraryChanged()
    })

    this.watchers.set(folderPath, watcher)
  }

  async unwatchFolder(folderPath: string): Promise<void> {
    const watcher = this.watchers.get(folderPath)
    if (watcher) {
      await watcher.close()
      this.watchers.delete(folderPath)
    }
  }

  async stopAll(): Promise<void> {
    const closes = Array.from(this.watchers.values()).map((w) => w.close())
    this.watchers.clear()
    await Promise.allSettled(closes)
  }
}
