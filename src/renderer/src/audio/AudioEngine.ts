import type { CrossfadeStyle } from '@shared/types/player'
import { computeCrossfadeGains, computeGaplessPaddingSec, dbToLinear, EQ_FREQUENCIES } from './dsp-math'

export interface AudioEngineCallbacks {
  onTimeUpdate: (currentTimeSec: number, durationSec: number) => void
  onEnded: () => void
  onCrossfadeTrigger: () => void
  onError: (message: string) => void
}

export class AudioEngine {
  private ctx: AudioContext | null = null
  private decks: [HTMLAudioElement, HTMLAudioElement]
  private sources: [MediaElementAudioSourceNode | null, MediaElementAudioSourceNode | null] = [null, null]
  private deckGains: [GainNode | null, GainNode | null] = [null, null]
  private preampGain: GainNode | null = null
  private eqFilters: BiquadFilterNode[] = []
  private compressor: DynamicsCompressorNode | null = null
  private analyser: AnalyserNode | null = null
  private masterGain: GainNode | null = null

  private activeDeck: 0 | 1 = 0
  private volume = 0.8
  private muted = false
  private playbackRate = 1.0
  private crossfadeEnabled = true
  private crossfadeDurationSec = 4
  private crossfadeStyle: CrossfadeStyle = 'equal-power'
  private gaplessEnabled = true
  private activeCodec: string | null = null

  private isCrossfading = false
  private crossfadeTriggeredForCurrent = false
  private crossfadeStartTime = 0
  private rafId: number | null = null
  private callbacks: AudioEngineCallbacks

  constructor(callbacks: AudioEngineCallbacks) {
    this.callbacks = callbacks
    this.decks = [new Audio(), new Audio()]
    for (const deck of this.decks) {
      deck.crossOrigin = 'anonymous'
      deck.preload = 'auto'
    }
    this.attachDeckListeners(0)
    this.attachDeckListeners(1)
  }

  private ensureGraph(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume()
      }
      return
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new AudioCtx()
    this.ctx = ctx

    const preamp = ctx.createGain()
    preamp.gain.value = 1

    const filters = EQ_FREQUENCIES.map((freq) => {
      const f = ctx.createBiquadFilter()
      f.type = 'peaking'
      f.frequency.value = freq
      f.Q.value = 1.41
      f.gain.value = 0
      return f
    })

    const compressor = ctx.createDynamicsCompressor()
    compressor.threshold.value = -1.5
    compressor.knee.value = 6
    compressor.ratio.value = 12
    compressor.attack.value = 0.003
    compressor.release.value = 0.15

    const analyser = ctx.createAnalyser()
    analyser.fftSize = 128
    analyser.smoothingTimeConstant = 0.82

    const masterGain = ctx.createGain()
    masterGain.gain.value = this.muted ? 0 : this.volume

    // Chain: deckGains -> preamp -> eq[0..9] -> compressor -> analyser -> masterGain -> destination
    let head: AudioNode = preamp
    for (const filter of filters) {
      head.connect(filter)
      head = filter
    }
    head.connect(compressor)
    compressor.connect(analyser)
    analyser.connect(masterGain)
    masterGain.connect(ctx.destination)

    for (const idx of [0, 1] as const) {
      const src = ctx.createMediaElementSource(this.decks[idx])
      const gain = ctx.createGain()
      gain.gain.value = idx === this.activeDeck ? 1 : 0
      src.connect(gain)
      gain.connect(preamp)
      this.sources[idx] = src
      this.deckGains[idx] = gain
    }

    this.preampGain = preamp
    this.eqFilters = filters
    this.compressor = compressor
    this.analyser = analyser
    this.masterGain = masterGain
  }

  private attachDeckListeners(idx: 0 | 1): void {
    const deck = this.decks[idx]
    deck.addEventListener('ended', () => {
      if (idx === this.activeDeck && !this.isCrossfading) {
        this.callbacks.onEnded()
      }
    })
    deck.addEventListener('error', () => {
      if (idx === this.activeDeck && deck.src) {
        this.callbacks.onError('Unable to play this audio source.')
      }
    })
  }

  private startMonitorLoop(): void {
    if (this.rafId !== null) return
    const tick = (): void => {
      const deck = this.decks[this.activeDeck]
      const duration = Number.isFinite(deck.duration) ? deck.duration : 0
      const current = deck.currentTime || 0

      if (!deck.paused) {
        this.callbacks.onTimeUpdate(current, duration)

        // Check crossfade or gapless trigger
        if (duration > 0 && !this.crossfadeTriggeredForCurrent) {
          const remaining = duration - current
          if (this.crossfadeEnabled && this.crossfadeDurationSec > 0.5 && remaining <= this.crossfadeDurationSec) {
            this.crossfadeTriggeredForCurrent = true
            this.callbacks.onCrossfadeTrigger()
          } else if (!this.crossfadeEnabled && this.gaplessEnabled && remaining <= computeGaplessPaddingSec(this.activeCodec)) {
            this.crossfadeTriggeredForCurrent = true
            this.callbacks.onEnded()
          }
        }
      }

      if (this.isCrossfading && this.ctx) {
        const elapsed = (performance.now() - this.crossfadeStartTime) / 1000
        const progress = Math.min(1, elapsed / Math.max(0.2, this.crossfadeDurationSec))
        const { outgoing, incoming } = computeCrossfadeGains(progress, this.crossfadeStyle)
        const outgoingIdx: 0 | 1 = this.activeDeck === 0 ? 1 : 0
        if (this.deckGains[outgoingIdx]) this.deckGains[outgoingIdx]!.gain.value = outgoing
        if (this.deckGains[this.activeDeck]) this.deckGains[this.activeDeck]!.gain.value = incoming

        if (progress >= 1) {
          this.isCrossfading = false
          const oldDeck = this.decks[outgoingIdx]
          oldDeck.pause()
          oldDeck.currentTime = 0
        }
      }

      this.rafId = requestAnimationFrame(tick)
    }
    this.rafId = requestAnimationFrame(tick)
  }

  async playSource(src: string, codec: string | null = null, startAtSec = 0, useCrossfade = false): Promise<void> {
    this.ensureGraph()
    this.startMonitorLoop()

    this.activeCodec = codec
    this.crossfadeTriggeredForCurrent = false

    if (useCrossfade && this.crossfadeEnabled && this.crossfadeDurationSec > 0.5 && !this.decks[this.activeDeck].paused) {
      const nextDeckIdx: 0 | 1 = this.activeDeck === 0 ? 1 : 0
      const nextDeck = this.decks[nextDeckIdx]
      nextDeck.src = src
      nextDeck.playbackRate = this.playbackRate
      if (startAtSec > 0) nextDeck.currentTime = startAtSec
      if (this.deckGains[nextDeckIdx]) this.deckGains[nextDeckIdx]!.gain.value = 0

      this.activeDeck = nextDeckIdx
      this.isCrossfading = true
      this.crossfadeStartTime = performance.now()
      await nextDeck.play()
      return
    }

    // Immediate switch
    this.isCrossfading = false
    const otherIdx: 0 | 1 = this.activeDeck === 0 ? 1 : 0
    this.decks[otherIdx].pause()
    if (this.deckGains[otherIdx]) this.deckGains[otherIdx]!.gain.value = 0
    if (this.deckGains[this.activeDeck]) this.deckGains[this.activeDeck]!.gain.value = 1

    const deck = this.decks[this.activeDeck]
    deck.src = src
    deck.playbackRate = this.playbackRate
    if (startAtSec > 0) {
      deck.currentTime = startAtSec
    }
    await deck.play()
  }

  async resume(): Promise<void> {
    this.ensureGraph()
    this.startMonitorLoop()
    await this.decks[this.activeDeck].play()
  }

  pause(): void {
    this.decks[this.activeDeck].pause()
  }

  seek(seconds: number): void {
    const deck = this.decks[this.activeDeck]
    if (Number.isFinite(deck.duration) && deck.duration > 0) {
      deck.currentTime = Math.min(deck.duration, Math.max(0, seconds))
      this.callbacks.onTimeUpdate(deck.currentTime, deck.duration)
    }
  }

  setVolume(volume: number, muted = this.muted): void {
    this.volume = Math.min(1, Math.max(0, volume))
    this.muted = muted
    if (this.masterGain) {
      this.masterGain.gain.value = this.muted ? 0 : this.volume
    }
  }

  setPlaybackRate(rate: number): void {
    this.playbackRate = Math.min(2.0, Math.max(0.5, rate))
    this.decks[0].playbackRate = this.playbackRate
    this.decks[1].playbackRate = this.playbackRate
  }

  setCrossfade(enabled: boolean, durationSec: number, style: CrossfadeStyle): void {
    this.crossfadeEnabled = enabled
    this.crossfadeDurationSec = Math.min(12, Math.max(0, durationSec))
    this.crossfadeStyle = style
  }

  setGapless(enabled: boolean): void {
    this.gaplessEnabled = enabled
  }

  setPreampDb(db: number): void {
    if (this.preampGain) {
      this.preampGain.gain.value = dbToLinear(Math.min(12, Math.max(-12, db)))
    }
  }

  setEqGains(gains: number[]): void {
    this.eqFilters.forEach((filter, idx) => {
      const val = gains[idx] ?? 0
      filter.gain.value = Math.min(12, Math.max(-12, val))
    })
  }

  setCompressorEnabled(enabled: boolean): void {
    if (!this.compressor) return
    this.compressor.threshold.value = enabled ? -1.5 : 0
    this.compressor.ratio.value = enabled ? 12 : 1
  }

  getFrequencyData(target: Uint8Array<ArrayBuffer>): boolean {
    if (!this.analyser) return false
    this.analyser.getByteFrequencyData(target)
    return true
  }

  getAnalyserBinCount(): number {
    return this.analyser?.frequencyBinCount ?? 64
  }

  dispose(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId)
      this.rafId = null
    }
    this.decks[0].pause()
    this.decks[1].pause()
    void this.ctx?.close()
    this.ctx = null
  }
}
