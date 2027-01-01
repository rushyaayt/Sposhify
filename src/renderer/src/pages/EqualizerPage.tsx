import React from 'react'
import { ShieldCheck, Sliders } from 'lucide-react'
import { EQ_BAND_LABELS, EQ_PRESETS } from '@shared/constants/eq-presets'
import { usePlayerStore } from '../store/playerStore'
import { useSettingsStore } from '../store/settingsStore'

export const EqualizerPage: React.FC = () => {
  const { settings, updateSetting, applyEqPreset } = useSettingsStore()
  const { syncDspFromSettings } = usePlayerStore()

  const handleBandChange = async (idx: number, gain: number): Promise<void> => {
    const next = [...settings.eqGains]
    next[idx] = gain
    await updateSetting('eqGains', next)
    await updateSetting('eqPresetId', 'custom')
    syncDspFromSettings()
  }

  return (
    <div className="space-y-6 pb-8">
      <div className="flex items-center gap-2.5">
        <Sliders className="h-6 w-6 text-emerald-400" />
        <div>
          <h1 className="text-2xl font-bold">Audio Booster & 10-Band Equalizer</h1>
          <p className="text-xs text-slate-400">
            Web Audio API peaking BiquadFilter chain with DynamicsCompressor clipping protection
          </p>
        </div>
      </div>

      {/* Presets */}
      <div className="flex flex-wrap gap-2">
        {EQ_PRESETS.map((p) => (
          <button
            key={p.id}
            onClick={() => {
              void applyEqPreset(p.id).then(syncDspFromSettings)
            }}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              settings.eqPresetId === p.id
                ? 'bg-emerald-500 text-black'
                : 'bg-white/10 text-slate-300 hover:bg-white/20'
            }`}
          >
            {p.name}
          </button>
        ))}
      </div>

      {/* 10-band sliders */}
      <div className="glass-panel rounded-3xl p-6">
        <div className="grid grid-cols-5 gap-4 sm:grid-cols-10">
          {EQ_BAND_LABELS.map((label, idx) => {
            const val = settings.eqGains[idx] ?? 0
            return (
              <div key={label} className="flex flex-col items-center gap-2">
                <span className="text-[11px] font-semibold tabular-nums text-emerald-400">
                  {val > 0 ? `+${val}` : val}dB
                </span>
                <input
                  type="range"
                  min={-12}
                  max={12}
                  step={0.5}
                  value={val}
                  onChange={(e) => void handleBandChange(idx, Number(e.target.value))}
                  className="h-36 w-2 cursor-pointer accent-emerald-400"
                  style={{ writingMode: 'vertical-lr', direction: 'rtl' }}
                />
                <span className="text-[11px] text-slate-400">{label}</span>
              </div>
            )
          })}
        </div>
      </div>

      {/* Preamp & Clipping Protection + Crossfade */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="glass-panel space-y-4 rounded-2xl p-5">
          <h2 className="text-sm font-bold">Audio Booster & Protection</h2>
          <div>
            <div className="mb-1 flex justify-between text-xs">
              <span>Preamp Volume Boost</span>
              <span className="font-semibold text-emerald-400">
                {settings.preampDb > 0 ? `+${settings.preampDb}` : settings.preampDb} dB
              </span>
            </div>
            <input
              type="range"
              min={-12}
              max={12}
              step={0.5}
              value={settings.preampDb}
              onChange={(e) => {
                void updateSetting('preampDb', Number(e.target.value)).then(syncDspFromSettings)
              }}
              className="w-full cursor-pointer accent-emerald-400"
            />
          </div>

          <label className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-400" /> Clipping Protection Limiter
            </span>
            <input
              type="checkbox"
              checked={settings.compressorEnabled}
              onChange={(e) => {
                void updateSetting('compressorEnabled', e.target.checked).then(syncDspFromSettings)
              }}
              className="h-4 w-4 accent-emerald-400"
            />
          </label>
        </div>

        <div className="glass-panel space-y-4 rounded-2xl p-5">
          <h2 className="text-sm font-bold">Crossfade & Gapless Playback</h2>
          <label className="flex items-center justify-between text-xs">
            <span>Smooth Crossfade Transitions</span>
            <input
              type="checkbox"
              checked={settings.crossfadeEnabled}
              onChange={(e) => {
                void updateSetting('crossfadeEnabled', e.target.checked).then(syncDspFromSettings)
              }}
              className="h-4 w-4 accent-emerald-400"
            />
          </label>

          <div>
            <div className="mb-1 flex justify-between text-xs">
              <span>Crossfade Duration</span>
              <span className="font-semibold text-emerald-400">{settings.crossfadeDurationSec}s</span>
            </div>
            <input
              type="range"
              min={0}
              max={12}
              step={1}
              value={settings.crossfadeDurationSec}
              onChange={(e) => {
                void updateSetting('crossfadeDurationSec', Number(e.target.value)).then(syncDspFromSettings)
              }}
              className="w-full cursor-pointer accent-emerald-400"
            />
          </div>

          <label className="flex items-center justify-between text-xs">
            <span>Gapless Playback</span>
            <input
              type="checkbox"
              checked={settings.gaplessEnabled}
              onChange={(e) => {
                void updateSetting('gaplessEnabled', e.target.checked).then(syncDspFromSettings)
              }}
              className="h-4 w-4 accent-emerald-400"
            />
          </label>
        </div>
      </div>
    </div>
  )
}
