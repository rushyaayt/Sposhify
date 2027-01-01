import { createReadStream, existsSync, statSync } from 'node:fs'
import { extname, normalize, resolve } from 'node:path'
import { Readable } from 'node:stream'
import { protocol } from 'electron'

export const MEDIA_SCHEME = 'sposhify-media'

const MIME_TYPES: Record<string, string> = {
  '.mp3': 'audio/mpeg',
  '.flac': 'audio/flac',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.oga': 'audio/ogg',
  '.opus': 'audio/opus',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.webm': 'audio/webm',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml'
}

export function registerMediaScheme(): void {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: MEDIA_SCHEME,
      privileges: {
        standard: true,
        secure: true,
        supportFetchAPI: true,
        stream: true,
        corsEnabled: true
      }
    }
  ])
}

export function toMediaUrl(filePath: string): string {
  const normalized = normalize(filePath).replace(/\\/g, '/')
  return `${MEDIA_SCHEME}://local/${encodeURIComponent(normalized)}`
}

export function decodeMediaUrl(requestUrl: string): string | null {
  try {
    const url = new URL(requestUrl)
    if (url.protocol !== `${MEDIA_SCHEME}:`) return null
    const raw = decodeURIComponent(url.pathname.replace(/^\/+/, ''))
    if (!raw) return null
    return normalize(raw)
  } catch {
    return null
  }
}

export function isPathAllowed(targetPath: string, allowedRoots: string[]): boolean {
  const resolvedTarget = resolve(targetPath).toLowerCase()
  return allowedRoots.some((root) => {
    if (!root) return false
    const resolvedRoot = resolve(root).toLowerCase()
    return resolvedTarget === resolvedRoot || resolvedTarget.startsWith(resolvedRoot + '\\') || resolvedTarget.startsWith(resolvedRoot + '/')
  })
}

export function registerMediaProtocolHandler(getAllowedRoots: () => string[]): void {
  protocol.handle(MEDIA_SCHEME, (request) => {
    const filePath = decodeMediaUrl(request.url)
    if (!filePath || !existsSync(filePath)) {
      return new Response('Not Found', { status: 404 })
    }

    const allowedRoots = getAllowedRoots()
    if (!isPathAllowed(filePath, allowedRoots)) {
      return new Response('Forbidden', { status: 403 })
    }

    let stat: ReturnType<typeof statSync>
    try {
      stat = statSync(filePath)
      if (!stat.isFile()) {
        return new Response('Not Found', { status: 404 })
      }
    } catch {
      return new Response('Not Found', { status: 404 })
    }

    const ext = extname(filePath).toLowerCase()
    const contentType = MIME_TYPES[ext] ?? 'application/octet-stream'
    const totalSize = stat.size
    const rangeHeader = request.headers.get('range')

    if (rangeHeader) {
      const match = /^bytes=(\d+)-(\d*)$/i.exec(rangeHeader.trim())
      if (!match) {
        return new Response('Range Not Satisfiable', {
          status: 416,
          headers: { 'Content-Range': `bytes */${totalSize}` }
        })
      }

      const start = Number.parseInt(match[1]!, 10)
      const end = match[2] ? Math.min(Number.parseInt(match[2], 10), totalSize - 1) : totalSize - 1

      if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= totalSize) {
        return new Response('Range Not Satisfiable', {
          status: 416,
          headers: { 'Content-Range': `bytes */${totalSize}` }
        })
      }

      const chunkSize = end - start + 1
      const nodeStream = createReadStream(filePath, { start, end })
      const webStream = Readable.toWeb(nodeStream) as ReadableStream<Uint8Array>

      return new Response(webStream, {
        status: 206,
        headers: {
          'Content-Type': contentType,
          'Content-Length': String(chunkSize),
          'Content-Range': `bytes ${start}-${end}/${totalSize}`,
          'Accept-Ranges': 'bytes',
          'Cache-Control': 'public, max-age=3600'
        }
      })
    }

    const nodeStream = createReadStream(filePath)
    const webStream = Readable.toWeb(nodeStream) as ReadableStream<Uint8Array>
    return new Response(webStream, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Length': String(totalSize),
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'public, max-age=3600'
      }
    })
  })
}
