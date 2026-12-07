import { describe, expect, it } from 'vitest'
import { DxfParser } from '../DxfParser.ts'
import { bytesToBase64, hexToBytes } from './parser.ts'

const dxfWithThumbnail = (hex: string) =>
  ['0', 'SECTION', '2', 'THUMBNAILIMAGE', '90', String(hex.length / 2), '310', hex, '0', 'ENDSEC', '0', 'EOF', ''].join('\n')

describe('thumbnail image without Node Buffer', () => {
  it('hexToBytes / bytesToBase64 match Buffer for many lengths and random bytes', () => {
    let seed = 7
    const rand = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) & 255)
    for (let len = 0; len < 70; len++) {
      const bytes = Uint8Array.from({ length: len }, rand)
      const hex = Buffer.from(bytes).toString('hex').toUpperCase()
      expect(Array.from(hexToBytes(hex))).toEqual(Array.from(Buffer.from(hex, 'hex')))
      expect(bytesToBase64(hexToBytes(hex))).toBe(Buffer.from(hex, 'hex').toString('base64'))
    }
  })

  it('stops at invalid hex like Buffer', () => {
    for (const hex of ['0A0BZZ0C', '0A0B0', 'GG', '0a0B']) {
      expect(Array.from(hexToBytes(hex))).toEqual(Array.from(Buffer.from(hex, 'hex')))
    }
  })

  it('parses THUMBNAILIMAGE when globalThis.Buffer is missing', () => {
    const hex = '424D3600000000000000'
    const saved = globalThis.Buffer
    try {
      ;(globalThis as any).Buffer = undefined
      const base64 = new DxfParser().parseSync(dxfWithThumbnail(hex)).thumbnailImage
      const raw = new DxfParser({ thumbnailImageFormat: 'buffer' }).parseSync(dxfWithThumbnail(hex)).thumbnailImage
      expect(base64?.data).toBe(saved.from(hex, 'hex').toString('base64'))
      expect(raw?.data).toBeInstanceOf(Uint8Array)
      expect(Array.from(raw!.data as Uint8Array)).toEqual(Array.from(saved.from(hex, 'hex')))
    } finally {
      ;(globalThis as any).Buffer = saved
    }
  })

  it('format buffer still gives a Buffer in Node', () => {
    const d = new DxfParser({ thumbnailImageFormat: 'buffer' }).parseSync(dxfWithThumbnail('0A0B'))
    expect(Buffer.isBuffer(d.thumbnailImage?.data)).toBe(true)
  })
})
