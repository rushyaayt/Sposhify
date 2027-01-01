import { create } from 'zustand'
import { DEFAULT_APP_SETTINGS, type AppSettings } from '@shared/types/stats'
import { EQ_PRESETS } from '@shared/constants/eq-presets'

interface SettingsState {
  settings: AppSettings
  dynamicAccent: string | null
  loaded: boolean
  loadSettings: () => Promise<void>
  updateSetting: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => Promise<void>
  applyEqPreset: (presetId: string) => Promise<void>
  setDynamicAccent: (hex: string | null) => void
}

function applyThemeToDom(settings: AppSettings, dynamicAccent: string | null): void {
  const html = document.documentElement
  if (settings.theme === 'light') {
    html.classList.remove('dark')
    html.classList.add('light')
  } else {
    html.classList.remove('light')
    html.classList.add('dark')
  }
  const activeAccent = settings.dynamicAccentFromArt && dynamicAccent ? dynamicAccent : settings.accentColor
  html.style.setProperty('--accent', activeAccent)
  html.style.setProperty('--accent-soft', `${activeAccent}33`)
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  settings: DEFAULT_APP_SETTINGS,
  dynamicAccent: null,
  loaded: false,

  loadSettings: async () => {
    try {
      const settings = await window.sposhify.settings.getAll()
      set({ settings, loaded: true })
      applyThemeToDom(settings, get().dynamicAccent)
    } catch {
      set({ loaded: true })
    }
  },

  updateSetting: async (key, value) => {
    const next = { ...get().settings, [key]: value }
    set({ settings: next })
    applyThemeToDom(next, get().dynamicAccent)
    await window.sposhify.settings.set(key, value)
  },

  applyEqPreset: async (presetId) => {
    const preset = EQ_PRESETS.find((p) => p.id === presetId)
    if (!preset) return
    const gains = [...preset.gains]
    const next = { ...get().settings, eqPresetId: preset.id, eqGains: gains }
    set({ settings: next })
    await window.sposhify.settings.setMany({ eqPresetId: preset.id, eqGains: gains })
  },

  setDynamicAccent: (hex) => {
    set({ dynamicAccent: hex })
    applyThemeToDom(get().settings, hex)
  }
}))
