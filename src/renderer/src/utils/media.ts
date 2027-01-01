import type { Track } from '@shared/types/track'

export function toRendererMediaUrl(pathOrUrl: string | null | undefined): string | null {
  if (!pathOrUrl) return null
  if (
    pathOrUrl.startsWith('http://') ||
    pathOrUrl.startsWith('https://') ||
    pathOrUrl.startsWith('sposhify-media://') ||
    pathOrUrl.startsWith('data:') ||
    pathOrUrl.startsWith('blob:')
  ) {
    return pathOrUrl
  }
  const normalized = pathOrUrl.replace(/\\/g, '/')
  return `sposhify-media://local/${encodeURIComponent(normalized)}`
}

export function getTrackAudioSrc(track: Track | null | undefined): string | null {
  if (!track) return null
  if (track.filePath) return toRendererMediaUrl(track.filePath)
  if (track.streamUrl) return track.streamUrl
  return null
}

export function getTrackArtworkSrc(track: Track | null | undefined): string | null {
  if (!track?.artworkPath) return null
  return toRendererMediaUrl(track.artworkPath)
}

export async function extractDominantColor(imageSrc: string): Promise<string | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = 24
        canvas.height = 24
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve(null)
          return
        }
        ctx.drawImage(img, 0, 0, 24, 24)
        const data = ctx.getImageData(0, 0, 24, 24).data
        let rSum = 0
        let gSum = 0
        let bSum = 0
        let count = 0
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i] ?? 0
          const g = data[i + 1] ?? 0
          const b = data[i + 2] ?? 0
          const brightness = (r + g + b) / 3
          if (brightness > 28 && brightness < 230) {
            rSum += r
            gSum += g
            bSum += b
            count++
          }
        }
        if (count === 0) {
          resolve(null)
          return
        }
        const r = Math.min(255, Math.round((rSum / count) * 1.15))
        const g = Math.min(255, Math.round((gSum / count) * 1.15))
        const b = Math.min(255, Math.round((bSum / count) * 1.15))
        const hex = `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`
        resolve(hex)
      } catch {
        resolve(null)
      }
    }
    img.onerror = () => resolve(null)
    img.src = imageSrc
  })
}
