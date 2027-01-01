import { describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({
  protocol: {
    registerSchemesAsPrivileged: vi.fn(),
    handle: vi.fn()
  }
}))

import { decodeMediaUrl, isPathAllowed, toMediaUrl } from '../src/main/services/media-protocol'

describe('Media protocol security & URL encoding', () => {
  it('encodes and decodes local Windows file paths cleanly', () => {
    const encoded = toMediaUrl('C:\\Users\\Music\\Track 01.mp3')
    expect(encoded.startsWith('sposhify-media://local/')).toBe(true)
    const decoded = decodeMediaUrl(encoded)
    expect(decoded).toContain('Track 01.mp3')
  })

  it('rejects paths outside allowed roots', () => {
    const roots = ['C:\\Users\\Music', 'D:\\Downloads']
    expect(isPathAllowed('C:\\Users\\Music\\Album\\song.flac', roots)).toBe(true)
    expect(isPathAllowed('C:\\Windows\\System32\\cmd.exe', roots)).toBe(false)
    expect(isPathAllowed('C:\\Users\\Music\\..\\..\\Windows\\win.ini', roots)).toBe(false)
  })
})
