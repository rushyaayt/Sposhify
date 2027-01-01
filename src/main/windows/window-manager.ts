import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { app, BrowserWindow, globalShortcut, Menu, nativeImage, shell, Tray } from 'electron'
import { IPC_CHANNELS } from '@shared/ipc/channels'
import type { PlayerBroadcastState } from '@shared/types/player'

export class WindowManager {
  private mainWindow: BrowserWindow | null = null
  private miniWindow: BrowserWindow | null = null
  private lyricsWindow: BrowserWindow | null = null
  private tray: Tray | null = null
  private isQuitting = false
  private lastPlayerState: PlayerBroadcastState | null = null

  constructor(private readonly preloadPath: string) {}

  private getRendererUrl(hash = ''): string | null {
    if (!app.isPackaged && process.env['ELECTRON_RENDERER_URL']) {
      return `${process.env['ELECTRON_RENDERER_URL']}${hash ? `#${hash}` : ''}`
    }
    return null
  }

  private getRendererFile(): string {
    return join(__dirname, '../renderer/index.html')
  }

  private loadRoute(win: BrowserWindow, hash = ''): void {
    const devUrl = this.getRendererUrl(hash)
    if (devUrl) {
      void win.loadURL(devUrl)
    } else {
      void win.loadFile(this.getRendererFile(), hash ? { hash } : undefined)
    }
  }

  private attachSecurityHandlers(win: BrowserWindow): void {
    win.webContents.setWindowOpenHandler(({ url }) => {
      if (url.startsWith('https://') || url.startsWith('http://')) {
        void shell.openExternal(url)
      }
      return { action: 'deny' }
    })
  }

  createMainWindow(shouldMinimizeToTray: () => boolean): BrowserWindow {
    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      this.mainWindow.show()
      this.mainWindow.focus()
      return this.mainWindow
    }

    const iconPath = join(app.getAppPath(), 'build/icon.png')
    const win = new BrowserWindow({
      width: 1360,
      height: 860,
      minWidth: 980,
      minHeight: 640,
      frame: false,
      backgroundColor: '#09090d',
      title: 'Sposhify',
      icon: existsSync(iconPath) ? iconPath : undefined,
      webPreferences: {
        preload: this.preloadPath,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        backgroundThrottling: false
      }
    })

    this.attachSecurityHandlers(win)
    this.loadRoute(win)

    win.on('maximize', () => {
      win.webContents.send(IPC_CHANNELS.WINDOW_MAXIMIZED_CHANGED, true)
    })
    win.on('unmaximize', () => {
      win.webContents.send(IPC_CHANNELS.WINDOW_MAXIMIZED_CHANGED, false)
    })

    win.on('close', (e) => {
      if (!this.isQuitting && shouldMinimizeToTray()) {
        e.preventDefault()
        win.hide()
      }
    })

    win.on('closed', () => {
      this.mainWindow = null
      this.closeMiniPlayer()
      this.closeLyricsWindow()
    })

    this.mainWindow = win
    return win
  }

  toggleMiniPlayer(): boolean {
    if (this.miniWindow && !this.miniWindow.isDestroyed()) {
      this.miniWindow.close()
      this.miniWindow = null
      return false
    }

    const win = new BrowserWindow({
      width: 390,
      height: 152,
      frame: false,
      resizable: false,
      alwaysOnTop: true,
      skipTaskbar: false,
      backgroundColor: '#0d0e14',
      title: 'Sposhify Mini Player',
      webPreferences: {
        preload: this.preloadPath,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        backgroundThrottling: false
      }
    })

    this.attachSecurityHandlers(win)
    this.loadRoute(win, '/mini')
    win.webContents.on('did-finish-load', () => {
      if (this.lastPlayerState) {
        win.webContents.send(IPC_CHANNELS.PLAYER_STATE_SYNC, this.lastPlayerState)
      }
    })
    win.on('closed', () => {
      this.miniWindow = null
    })
    this.miniWindow = win
    return true
  }

  closeMiniPlayer(): void {
    if (this.miniWindow && !this.miniWindow.isDestroyed()) {
      this.miniWindow.close()
    }
    this.miniWindow = null
  }

  toggleLyricsWindow(): boolean {
    if (this.lyricsWindow && !this.lyricsWindow.isDestroyed()) {
      this.lyricsWindow.close()
      this.lyricsWindow = null
      return false
    }

    const win = new BrowserWindow({
      width: 620,
      height: 230,
      minWidth: 360,
      minHeight: 140,
      frame: false,
      transparent: true,
      alwaysOnTop: true,
      hasShadow: true,
      backgroundColor: '#00000000',
      title: 'Sposhify Desktop Lyrics',
      webPreferences: {
        preload: this.preloadPath,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        backgroundThrottling: false
      }
    })

    this.attachSecurityHandlers(win)
    this.loadRoute(win, '/lyrics')
    win.webContents.on('did-finish-load', () => {
      if (this.lastPlayerState) {
        win.webContents.send(IPC_CHANNELS.PLAYER_STATE_SYNC, this.lastPlayerState)
      }
    })
    win.on('closed', () => {
      this.lyricsWindow = null
    })
    this.lyricsWindow = win
    return true
  }

  closeLyricsWindow(): void {
    if (this.lyricsWindow && !this.lyricsWindow.isDestroyed()) {
      this.lyricsWindow.close()
    }
    this.lyricsWindow = null
  }

  broadcastPlayerState(state: PlayerBroadcastState): void {
    this.lastPlayerState = state
    if (this.miniWindow && !this.miniWindow.isDestroyed()) {
      this.miniWindow.webContents.send(IPC_CHANNELS.PLAYER_STATE_SYNC, state)
    }
    if (this.lyricsWindow && !this.lyricsWindow.isDestroyed()) {
      this.lyricsWindow.webContents.send(IPC_CHANNELS.PLAYER_STATE_SYNC, state)
    }
  }

  sendMediaAction(action: 'play-pause' | 'next' | 'prev'): void {
    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      this.mainWindow.webContents.send(IPC_CHANNELS.SYSTEM_MEDIA_ACTION, action)
    }
  }

  setupTray(): void {
    if (this.tray) return
    const iconPath = join(app.getAppPath(), 'build/icon.png')
    const icon = existsSync(iconPath)
      ? nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 })
      : nativeImage.createEmpty()

    this.tray = new Tray(icon)
    this.tray.setToolTip('Sposhify — VYBEX Music Platform')
    const menu = Menu.buildFromTemplate([
      { label: 'Show Sposhify', click: () => this.mainWindow?.show() },
      { type: 'separator' },
      { label: 'Play / Pause', click: () => this.sendMediaAction('play-pause') },
      { label: 'Next Track', click: () => this.sendMediaAction('next') },
      { label: 'Previous Track', click: () => this.sendMediaAction('prev') },
      { type: 'separator' },
      { label: 'Toggle Mini Player', click: () => this.toggleMiniPlayer() },
      { label: 'Toggle Desktop Lyrics', click: () => this.toggleLyricsWindow() },
      { type: 'separator' },
      {
        label: 'Quit Sposhify',
        click: () => {
          this.isQuitting = true
          app.quit()
        }
      }
    ])
    this.tray.setContextMenu(menu)
    this.tray.on('double-click', () => {
      this.mainWindow?.show()
    })
  }

  registerMediaShortcuts(): void {
    try {
      globalShortcut.register('MediaPlayPause', () => this.sendMediaAction('play-pause'))
      globalShortcut.register('MediaNextTrack', () => this.sendMediaAction('next'))
      globalShortcut.register('MediaPreviousTrack', () => this.sendMediaAction('prev'))
    } catch {
      // Ignore if media keys are already claimed by OS/another app
    }
  }

  getMainWindow(): BrowserWindow | null {
    return this.mainWindow
  }

  markQuitting(): void {
    this.isQuitting = true
  }

  dispose(): void {
    globalShortcut.unregisterAll()
    this.tray?.destroy()
    this.tray = null
  }
}
