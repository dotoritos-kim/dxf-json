import type { DxfArrayScanner, ScannerGroup } from '../DxfArrayScanner.ts'
import { isMatched } from '../shared/isMatched.ts'

export function parseThumbnailImage(
  curr: ScannerGroup,
  scanner: DxfArrayScanner,
  format: 'base64' | 'hex' | 'buffer' = 'base64'
): { size: number; data: string | Buffer | Uint8Array } {
  let hexString = ''
  let size = 0

  while (!isMatched(curr, 0, 'EOF')) {
    if (isMatched(curr, 0, 'ENDSEC')) {
      break
    }

    if (curr.code === 90) {
      size = curr.value as number
    } else if (curr.code === 310) {
      hexString += curr.value
    }
    curr = scanner.next()
  }

  // Convert hex string to requested format. No Node `Buffer` is needed, so
  // this also works in browsers and web workers.
  let data: string | Buffer | Uint8Array
  if (format === 'hex') {
    data = hexString
  } else {
    const bytes = hexToBytes(hexString)
    if (format === 'buffer') {
      // Node: a Buffer as before; elsewhere: the same bytes as Uint8Array
      const NodeBuffer = (globalThis as any).Buffer
      data = NodeBuffer ? NodeBuffer.from(bytes) : bytes
    } else {
      // Default: base64
      data = bytesToBase64(bytes)
    }
  }

  return {
    size,
    data,
  }
}

/**
 * Hex text to bytes, like Node `Buffer.from(hex, 'hex')`: reads pairs of hex
 * digits and stops at the first pair that is not valid hex.
 */
export function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length >> 1)
  let n = 0
  for (let i = 0; i + 1 < hex.length; i += 2) {
    const hi = hexDigit(hex.charCodeAt(i))
    const lo = hexDigit(hex.charCodeAt(i + 1))
    if (hi < 0 || lo < 0) break
    out[n++] = (hi << 4) | lo
  }
  return n === out.length ? out : out.subarray(0, n)
}

function hexDigit(c: number): number {
  if (c >= 48 && c <= 57) return c - 48 // 0-9
  if (c >= 65 && c <= 70) return c - 55 // A-F
  if (c >= 97 && c <= 102) return c - 87 // a-f
  return -1
}

const BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'

/** Standard base64 with padding, same output as Node `Buffer#toString('base64')`. */
export function bytesToBase64(bytes: Uint8Array): string {
  let out = ''
  let i = 0
  for (; i + 2 < bytes.length; i += 3) {
    const v = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2]
    out += BASE64[v >> 18] + BASE64[(v >> 12) & 63] + BASE64[(v >> 6) & 63] + BASE64[v & 63]
  }
  const rest = bytes.length - i
  if (rest === 1) {
    const v = bytes[i] << 16
    out += BASE64[v >> 18] + BASE64[(v >> 12) & 63] + '=='
  } else if (rest === 2) {
    const v = (bytes[i] << 16) | (bytes[i + 1] << 8)
    out += BASE64[v >> 18] + BASE64[(v >> 12) & 63] + BASE64[(v >> 6) & 63] + '='
  }
  return out
}
