import React, { useState } from 'react'
import { Download, FolderPlus, Settings, Trash2, Upload } from 'lucide-react'
import { useLibraryStore } from '../store/libraryStore'
import { useSettingsStore } from '../store/settingsStore'

const ACCENT_SWATCHES = ['#1db954', '#6366f1', '#ec4899', '#f59e0b', '#06b6d4', '#f43f5e']

export const SettingsPage: React.FC = () => {
  const { settings, updateSetting } = useSettingsStore()
  const { folders, addFolder, removeFolder, refreshLibrary, refreshPlaylists, refreshFavorites } = useLibraryStore()
  const [backupStatus, setBackupStatus] = useState<string | null>(null)

  const handleAddFolder = async (): Promise<void> => {
    const dir = await window.sposhify.dialog.pickFolder()
    if (dir) await addFolder(dir)
  }

  const handleExportBackup = async (): Promise<void> => {
    const target = await window.sposhify.dialog.saveBackupFile()
    if (!target) return
    await window.sposhify.backup.export(target)
    setBackupStatus('Backup exported successfully.')
  }

  const handleRestoreBackup = async (): Promise<void> => {
    const file = await window.sposhify.dialog.pickBackupFile()
    if (!file) return
    const res = await window.sposhify.backup.restore(file)
    await Promise.all([refreshLibrary(), refreshPlaylists(), refreshFavorites()])
    setBackupStatus(`Restored ${res.playlistsRestored} playlists and ${res.favoritesRestored} favorites.`)
  }

  return (
    <div className="space-y-6 pb-8">
      <div className="flex items-center gap-2.5">
        <Settings className="h-6 w-6 text-emerald-400" />
        <div>
          <h1 className="text-2xl font-bold">Settings & Customization</h1>
          <p className="text-xs text-slate-400">Folders, themes, appearance, system tray, and backup/restore</p>
        </div>
      </div>

      {/* Watched Music Folders */}
      <section className="glass-panel space-y-3 rounded-2xl p-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold">Watched Music Folders</h2>
            <p className="text-xs text-slate-400">New audio files added to these folders are detected automatically</p>
          </div>
          <button
            onClick={() => void handleAddFolder()}
            className="flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-black"
            style={{ background: 'var(--accent)' }}
          >
            <FolderPlus className="h-4 w-4" /> Add Folder
          </button>
        </div>

        <div className="space-y-2">
          {folders.length === 0 ? (
            <div className="text-xs text-slate-400">No watched folders configured.</div>
          ) : (
            folders.map((f) => (
              <div key={f.id} className="flex items-center justify-between rounded-xl bg-white/5 px-3 py-2 text-xs">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{f.folderPath}</div>
                  <div className="text-[10px] text-slate-400">{f.trackCount} tracks indexed</div>
                </div>
                <button
                  onClick={() => void removeFolder(f.id)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                  title="Remove Folder"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Theme & Accent */}
      <section className="glass-panel space-y-4 rounded-2xl p-5">
        <h2 className="text-sm font-bold">Appearance & Theme</h2>
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => void updateSetting('theme', 'dark')}
            className={`rounded-xl px-4 py-2 text-xs font-semibold ${
              settings.theme === 'dark' ? 'bg-white text-black' : 'bg-white/10 text-slate-300'
            }`}
          >
            Dark Mode
          </button>
          <button
            onClick={() => void updateSetting('theme', 'light')}
            className={`rounded-xl px-4 py-2 text-xs font-semibold ${
              settings.theme === 'light' ? 'bg-white text-black' : 'bg-white/10 text-slate-300'
            }`}
          >
            Light Mode
          </button>
        </div>

        <div>
          <div className="mb-2 text-xs text-slate-300">Accent Color</div>
          <div className="flex items-center gap-2.5">
            {ACCENT_SWATCHES.map((hex) => (
              <button
                key={hex}
                onClick={() => void updateSetting('accentColor', hex)}
                className={`h-7 w-7 rounded-full border-2 transition ${
                  settings.accentColor === hex ? 'border-white scale-110' : 'border-transparent'
                }`}
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
        </div>

        <label className="flex items-center justify-between text-xs">
          <span>Dynamic Accent Color from Album Artwork</span>
          <input
            type="checkbox"
            checked={settings.dynamicAccentFromArt}
            onChange={(e) => void updateSetting('dynamicAccentFromArt', e.target.checked)}
            className="h-4 w-4 accent-emerald-400"
          />
        </label>

        <label className="flex items-center justify-between text-xs">
          <span>Close Window to System Tray</span>
          <input
            type="checkbox"
            checked={settings.closeToTray}
            onChange={(e) => void updateSetting('closeToTray', e.target.checked)}
            className="h-4 w-4 accent-emerald-400"
          />
        </label>
      </section>

      {/* Backup & Restore */}
      <section className="glass-panel space-y-3 rounded-2xl p-5">
        <h2 className="text-sm font-bold">Backup & Restore</h2>
        <p className="text-xs text-slate-400">
          Export or restore your playlists, favorites, watched folders, and settings as a local JSON backup.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => void handleExportBackup()}
            className="flex items-center gap-1.5 rounded-xl bg-white/10 px-4 py-2 text-xs font-semibold hover:bg-white/20"
          >
            <Download className="h-4 w-4" /> Export Backup
          </button>
          <button
            onClick={() => void handleRestoreBackup()}
            className="flex items-center gap-1.5 rounded-xl bg-white/10 px-4 py-2 text-xs font-semibold hover:bg-white/20"
          >
            <Upload className="h-4 w-4" /> Restore Backup
          </button>
        </div>
        {backupStatus && <div className="text-xs text-emerald-400">{backupStatus}</div>}
      </section>
    </div>
  )
}
