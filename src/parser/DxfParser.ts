import { DxfArrayScanner } from './DxfArrayScanner.ts'
import { createEmptyDxf, parseDxfInto } from './parseDxf.ts'
import type { ParsedDxf } from './types.ts'
import { asciiDxfToLines, dxfInputToLines } from './shared/dxfInput.ts'
import type { Readable } from 'readable-stream'
import { DxfStreamParser } from '../stream-parser/DxfStreamParser.ts'

/** Options for {@link DxfParser} construction. */
export class DxfParserOptions {
  /** Encoding label.
   * See https://developer.mozilla.org/en-US/docs/Web/API/Encoding_API/Encodings
   */
  encoding: string = 'utf-8'
  /** Throw `TypeError` when encountering invalid encoded data when true. When false, the decoder
   * will substitute malformed data with a replacement character.
   */
  encodingFailureFatal: boolean = false
  /** Thumbnail image format.
   * - 'base64': Base64-encoded string (default, ready for web display)
   * - 'hex': Raw hexadecimal string
   * - 'buffer': Node.js Buffer object (a `Uint8Array` where `Buffer` does not exist, e.g. browsers)
   */
  thumbnailImageFormat: 'base64' | 'hex' | 'buffer' = 'base64'
}

export class DxfParser extends EventTarget {
  private readonly _options: DxfParserOptions

  constructor(options: Partial<DxfParserOptions> = {}) {
    super()
    const defaults = new DxfParserOptions()
    this._options = Object.assign(defaults, options)
  }
  parseSync(dxfString: string, isDebugMode = false): ParsedDxf {
    return this.parseLines(asciiDxfToLines(dxfString), isDebugMode)
  }

  parseBuffer(data: Uint8Array, isDebugMode = false): ParsedDxf {
    return this.parseLines(
      dxfInputToLines(data, {
        encoding: this._options.encoding,
        encodingFailureFatal: this._options.encodingFailureFatal,
      }),
      isDebugMode,
    )
  }

  /**
   * Parse a Node.js `Readable` (or any stream emitting `data`/`end`/`error`).
   * The input is parsed while it arrives (see {@link DxfStreamParser}), so
   * the whole file is never held in memory as text.
   */
  parseStream(stream: Readable) {
    const streamParser = new DxfStreamParser({
      encoding: this._options.encoding,
      encodingFailureFatal: this._options.encodingFailureFatal,
      thumbnailImageFormat: this._options.thumbnailImageFormat,
    })
    return new Promise<ParsedDxf>((res, rej) => {
      let failed = false
      const fail = (err: unknown) => {
        if (failed) return
        failed = true
        rej(err)
      }
      stream.on('data', (chunk: string | Uint8Array) => {
        if (failed) return
        try {
          streamParser.write(chunk)
        } catch (err) {
          fail(err)
          stream.destroy?.()
        }
      })
      stream.on('end', () => {
        if (failed) return
        try {
          res(streamParser.end())
        } catch (err) {
          fail(err)
        }
      })
      stream.on('error', fail)
    })
  }

  /**
   * Fetch a DXF from `url` and parse it. Supports ASCII and binary DXF.
   *
   * @throws {Error} When the HTTP response is not ok, the body is empty, or parsing fails.
   */
  async parseFromUrl(url: string, init?: RequestInit | undefined) {
    const response = await fetch(url, init)

    if (!response.ok) {
      throw new Error(`Failed to fetch DXF: ${response.status} ${response.statusText}`)
    }

    const buffer = await response.arrayBuffer()
    if (buffer.byteLength === 0) {
      throw new Error(`Failed to fetch DXF: empty response body from ${url}`)
    }

    return this.parseBuffer(new Uint8Array(buffer))
  }

  private parseLines(dxfLinesArray: string[], isDebugMode = false) {
    const scanner = new DxfArrayScanner(dxfLinesArray, isDebugMode)
    if (!scanner.hasNext()) {
      throw Error('Empty file')
    }

    return this.parseAll(scanner)
  }

  private parseAll(scanner: DxfArrayScanner) {
    const dxf = createEmptyDxf()
    parseDxfInto(dxf, scanner, this._options.thumbnailImageFormat)
    return dxf
  }
}
