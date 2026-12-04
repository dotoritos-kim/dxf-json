import { DxfArrayScanner } from '../parser/DxfArrayScanner.ts'
import {
  createEmptyDxf,
  parseSectionInto,
} from '../parser/parseDxf.ts'
import type { ThumbnailImageFormat } from '../parser/parseDxf.ts'
import { isMatched } from '../parser/shared/isMatched.ts'
import { dxfInputToLines } from '../parser/shared/dxfInput.ts'
import { parseEntities } from '../parser/entities/parser.ts'
import type { CommonDxfEntity } from '../parser/entities/shared.ts'
import { assertAsciiDxf } from '../parser/shared/asciiDxf.ts'
import { BINARY_DXF_SENTINEL } from '../parser/shared/binaryDxf.ts'
import { getHandleCounter, setHandleCounter } from '../parser/shared/handleCounter.ts'
import type { ParsedDxf } from '../parser/types.ts'

type ErrorOptions =
  | {
      cause: Error
    }
  | undefined

/** Options for {@link DxfStreamParser} construction. */
export class DxfStreamParserOptions {
  /** Encoding label.
   * See https://developer.mozilla.org/en-US/docs/Web/API/Encoding_API/Encodings
   */
  encoding: string = 'utf-8'
  /** Throw `TypeError` when encountering invalid encoded data when true. When false, the decoder
   * will substitute malformed data with a replacement character.
   */
  encodingFailureFatal: boolean = false
  /** Thumbnail image format. Same as `DxfParserOptions.thumbnailImageFormat`. */
  thumbnailImageFormat: ThumbnailImageFormat = 'base64'
  /**
   * Keep parsed entities in `dxf.entities` (default `true`).
   * Set to `false` to only receive them through the `entity` event, so that
   * memory use does not grow with the number of entities.
   */
  retainEntities: boolean = true
  /**
   * Number of DXF groups (code/value pairs) collected in the ENTITIES section
   * before they are parsed. Larger is slightly faster; smaller emits `entity`
   * events sooner and keeps less raw text in memory.
   */
  entityBatchGroups: number = 4096
}

export class DxfParsingError extends Error {
  readonly line: number

  constructor(msg: string, line: number, options?: ErrorOptions) {
    let _msg = `[Line ${line}]: ${msg}`
    if (options?.cause) {
      _msg += `\nCaused by ${options.cause.toString()}\n${
        (options.cause as Error).stack
      }`
    }
    super(_msg)
    this.line = line
  }
}

/** Detail of the `entity` event. */
export type DxfStreamEntityEvent = CustomEvent<CommonDxfEntity>
/** Detail of the `section` event: the name of a section that finished parsing. */
export type DxfStreamSectionEvent = CustomEvent<string>

const KNOWN_SECTIONS = new Set([
  'HEADER',
  'CLASSES',
  'TABLES',
  'BLOCKS',
  'ENTITIES',
  'OBJECTS',
  'THUMBNAILIMAGE',
  'ACDSDATA',
])

/**
 * An entity that starts with one of these may belong to the previous entity
 * (POLYLINE -> VERTEX, ATTRIB/ATTDEF -> embedded MTEXT, sequences ending with
 * SEQEND), so an entity batch is never cut right before them.
 */
const NO_SPLIT_BEFORE = new Set(['VERTEX', 'SEQEND', 'ATTRIB', 'MTEXT'])

const BINARY_SENTINEL_TEXT = 'AutoCAD Binary DXF'

/** Scanner over a slice of lines that records reads past the slice end. */
class BoundedScanner extends DxfArrayScanner {
  overrun = false

  override next() {
    if (!this.hasNext() && !this.isEOF()) {
      this.overrun = true
    }
    return super.next()
  }

  override peek() {
    if (!this.hasNext() && !this.isEOF()) {
      this.overrun = true
      throw new OverrunError()
    }
    return super.peek()
  }

  /** Index of the next line to be read. */
  get position(): number {
    return (this as unknown as { _pointer: number })._pointer
  }
}

class OverrunError extends Error {}

type State =
  | { kind: 'top' }
  | { kind: 'afterSection' }
  | { kind: 'section'; name: string }
  | { kind: 'entities' }
  | { kind: 'tail' }
  | { kind: 'done' }

/**
 * Incremental (push) DXF parser for large files.
 *
 * Feed bytes or text with {@link write} as they arrive and call {@link end}
 * when the input is complete. ASCII DXF is parsed while it is being fed:
 * - each section is parsed as soon as its `0 ENDSEC` arrives;
 * - the ENTITIES section is parsed in batches and every entity is dispatched
 *   as an `entity` event (`CustomEvent` whose `detail` is the entity).
 *
 * Only the current section (or entity batch) is kept as raw text, so the whole
 * file never has to be in memory. With `retainEntities: false` entities are
 * not collected either.
 *
 * The final `dxf` is the same as `DxfParser.parseBuffer` would return for the
 * same input. The parser reuses the regular section parsers; whenever a
 * section or batch cannot be parsed in isolation (malformed input that makes a
 * parser read across its boundary), the rest of the input is buffered and
 * parsed exactly like `DxfParser` does.
 *
 * Binary DXF is supported but buffered until {@link end}.
 *
 * Events: `entity` (per entity of the ENTITIES section), `section` (name of each
 * section that finished parsing).
 */
export class DxfStreamParser extends EventTarget {
  public dxf: ParsedDxf = createEmptyDxf()

  private readonly _options: DxfStreamParserOptions
  private _decoder: TextDecoder | null = null
  private _mode: 'detect' | 'text' | 'binary' = 'detect'
  private _prefix: Uint8Array[] = []
  private _prefixText = ''
  private _prefixLength = 0
  private _inputKind: 'bytes' | 'string' | null = null
  private _binaryChunks: Uint8Array[] = []

  /** Unterminated text after the last line break. */
  private _partialPieces: string[] = []
  /** The previous chunk ended with CR: a leading LF belongs to it. */
  private _skipLF = false
  /** Code line of a group whose value line has not arrived yet. */
  private _pendingCode: string | null = null
  private _groupCount = 0
  private _state: State = { kind: 'top' }
  /** Raw lines of the current section or entity batch. */
  private _lines: string[] = []
  private _batchGroups = 0
  private _ended = false

  constructor(options: Partial<DxfStreamParserOptions> = {}) {
    super()
    this._options = Object.assign(new DxfStreamParserOptions(), options)
  }

  /** Feed the next chunk of the file. */
  write(chunk: Uint8Array | ArrayBuffer | string): void {
    if (this._ended) {
      throw new Error('Data fed after final chunk processed')
    }
    if (typeof chunk === 'string') {
      this._setInputKind('string')
      if (chunk.length === 0) return
      if (this._mode === 'detect') {
        this._prefixText += chunk
        if (this._prefixText.length >= BINARY_SENTINEL_TEXT.length + 1) {
          this._decideText()
        }
        return
      }
      this._pushText(chunk)
      return
    }

    this._setInputKind('bytes')
    const bytes = chunk instanceof Uint8Array ? chunk : new Uint8Array(chunk)
    if (bytes.byteLength === 0) return
    if (this._mode === 'binary') {
      this._binaryChunks.push(bytes.slice())
      return
    }
    if (this._mode === 'detect') {
      this._prefix.push(bytes.slice())
      this._prefixLength += bytes.byteLength
      if (this._prefixLength >= BINARY_DXF_SENTINEL.length) {
        this._decideBytes()
      }
      return
    }
    this._pushText(this._decoder!.decode(bytes, { stream: true }))
  }

  /**
   * Signal the end of input and finish parsing.
   * @returns the parsed DXF (also available as `dxf`).
   * @throws {Error} `Empty file` when the input contains no group, like `DxfParser`.
   */
  end(): ParsedDxf {
    if (this._ended) {
      throw new Error('Data fed after final chunk processed')
    }
    if (this._mode === 'detect') {
      if (this._inputKind === 'string') this._decideText()
      else this._decideBytes()
    }
    this._ended = true

    if (this._mode === 'binary') {
      const data = concat(this._binaryChunks)
      this._binaryChunks = []
      // Same steps as DxfParser.parseBuffer.
      const lines = dxfInputToLines(data, {
        encoding: this._options.encoding,
        encodingFailureFatal: this._options.encodingFailureFatal,
      })
      const scanner = new DxfArrayScanner(lines)
      if (!scanner.hasNext()) {
        throw Error('Empty file')
      }
      this._parseBuffered(scanner, false)
      return this.dxf
    }

    if (this._decoder) this._pushText(this._decoder.decode())
    // The last line has no line break after it.
    this._pushLine(this._partialPieces.join(''))
    this._partialPieces = []

    if (this._groupCount === 0) {
      throw Error('Empty file')
    }
    this._finishText()
    return this.dxf
  }

  /**
   * Parse a whole `ArrayBuffer` in 64 KiB chunks.
   * Kept for compatibility; resolves once `dxf` is complete.
   */
  async FeedFile(file: ArrayBuffer, abortSignal?: AbortSignal): Promise<void> {
    const size = file.byteLength
    const CHUNK_SIZE = 0x10000
    for (let offset = 0; offset < size; offset += CHUNK_SIZE) {
      abortSignal?.throwIfAborted()
      this.write(new Uint8Array(file, offset, Math.min(size - offset, CHUNK_SIZE)))
    }
    abortSignal?.throwIfAborted()
    this.end()
  }

  /**
   * Parse an async iterable of chunks: a Node.js `Readable`, a web
   * `ReadableStream` (in runtimes where it is async iterable) or any
   * `AsyncIterable<Uint8Array | string>`.
   */
  async parseIterable(
    source: AsyncIterable<Uint8Array | ArrayBuffer | string> | Iterable<Uint8Array | ArrayBuffer | string>,
    abortSignal?: AbortSignal,
  ): Promise<ParsedDxf> {
    for await (const chunk of source) {
      abortSignal?.throwIfAborted()
      this.write(chunk)
    }
    abortSignal?.throwIfAborted()
    return this.end()
  }

  /** Parse a web `ReadableStream` (e.g. `fetch(url).then(r => r.body)`). */
  async parseReadableStream(
    stream: ReadableStream<Uint8Array>,
    abortSignal?: AbortSignal,
  ): Promise<ParsedDxf> {
    const reader = stream.getReader()
    try {
      for (;;) {
        abortSignal?.throwIfAborted()
        const { done, value } = await reader.read()
        if (done) break
        this.write(value)
      }
    } finally {
      reader.releaseLock()
    }
    abortSignal?.throwIfAborted()
    return this.end()
  }

  // ---------------------------------------------------------------- input

  private _setInputKind(kind: 'bytes' | 'string') {
    if (this._inputKind && this._inputKind !== kind) {
      throw new Error('Do not mix string and binary chunks in one DxfStreamParser')
    }
    this._inputKind = kind
  }

  private _decideBytes() {
    const data = concat(this._prefix)
    this._prefix = []
    this._prefixLength = 0
    if (startsWith(data, BINARY_DXF_SENTINEL)) {
      this._mode = 'binary'
      this._binaryChunks.push(data)
      return
    }
    this._mode = 'text'
    this._decoder = new TextDecoder(this._options.encoding, {
      fatal: this._options.encodingFailureFatal,
    })
    if (data.byteLength > 0) {
      const text = this._decoder.decode(data, { stream: true })
      // DxfParser.parseBuffer rejects text that starts with the binary
      // marker but lacks the full binary sentinel. The prefix holds at least
      // 22 bytes, enough for the 18-character marker after a BOM.
      assertAsciiDxf(text)
      this._pushText(text)
    }
  }

  private _decideText() {
    let text = this._prefixText
    this._prefixText = ''
    this._mode = 'text'
    if (text.charCodeAt(0) === 0xfeff) text = text.slice(1)
    assertAsciiDxf(text)
    this._pushText(text)
  }

  /** Split decoded text into lines at CRLF, CR or LF (like asciiDxfToLines). */
  private _pushText(text: string) {
    const n = text.length
    if (n === 0) return
    let start = 0
    if (this._skipLF) {
      this._skipLF = false
      if (text.charCodeAt(0) === 10) start = 1
    }
    for (let i = start; i < n; i++) {
      const c = text.charCodeAt(i)
      if (c === 10 || c === 13) {
        let line = text.slice(start, i)
        if (this._partialPieces.length > 0) {
          // Join the pieces of a line split across chunks only once.
          this._partialPieces.push(line)
          line = this._partialPieces.join('')
          this._partialPieces = []
        }
        this._pushLine(line)
        if (c === 13) {
          if (i + 1 === n) this._skipLF = true
          else if (text.charCodeAt(i + 1) === 10) i++
        }
        start = i + 1
      }
    }
    if (start < n) this._partialPieces.push(text.slice(start))
  }

  private _pushLine(line: string) {
    if (this._pendingCode === null) {
      this._pendingCode = line
      return
    }
    const codeLine = this._pendingCode
    this._pendingCode = null
    this._groupCount++
    this._onGroup(codeLine, line)
  }

  // ---------------------------------------------------------------- groups

  private _onGroup(codeLine: string, valueLine: string) {
    const state = this._state
    switch (state.kind) {
      case 'done':
        return
      case 'tail':
        this._lines.push(codeLine, valueLine)
        return
      case 'top': {
        if (isCode0(codeLine)) {
          if (valueLine === 'EOF') {
            this._state = { kind: 'done' }
          } else if (valueLine === 'SECTION') {
            this._state = { kind: 'afterSection' }
          }
        }
        return
      }
      case 'afterSection': {
        // DxfParser always consumes the group after `0 SECTION`.
        if (parseInt(codeLine, 10) === 2 && KNOWN_SECTIONS.has(valueLine)) {
          if (valueLine === 'ENTITIES') {
            this._state = { kind: 'entities' }
            this._lines = []
            this._batchGroups = 0
            if (this._options.retainEntities) this.dxf.entities = []
          } else {
            this._state = { kind: 'section', name: valueLine }
            this._lines = ['0', 'SECTION', codeLine, valueLine]
          }
        } else if (isCode0(codeLine) && valueLine === 'EOF') {
          this._state = { kind: 'done' }
        } else {
          this._state = { kind: 'top' }
        }
        return
      }
      case 'section': {
        this._lines.push(codeLine, valueLine)
        if (isCode0(codeLine)) {
          if (valueLine === 'ENDSEC') {
            this._flushSection(false)
          } else if (valueLine === 'EOF') {
            this._flushSection(true)
          }
        }
        return
      }
      case 'entities': {
        if (isCode0(codeLine)) {
          if (valueLine === 'ENDSEC' || valueLine === 'EOF' || valueLine === 'ENDBLK') {
            // Let the batch parser see the real terminator.
            this._lines.push(codeLine, valueLine)
            this._flushEntities(true)
            return
          }
          if (
            this._batchGroups >= this._options.entityBatchGroups &&
            !NO_SPLIT_BEFORE.has(valueLine)
          ) {
            this._flushEntities(false)
          }
        }
        this._lines.push(codeLine, valueLine)
        this._batchGroups++
        return
      }
    }
  }

  /** Parse one complete non-ENTITIES section. */
  private _flushSection(atEof: boolean) {
    const lines = this._lines
    const name = (this._state as { name: string }).name
    this._lines = []

    // A nested `0 SECTION` would start a new section in DxfParser.
    let isolated = true
    for (let i = 4; i < lines.length; i += 2) {
      if (isCode0(lines[i]) && lines[i + 1] === 'SECTION') {
        isolated = false
        break
      }
    }

    if (isolated) {
      const scratch = cloneDxfShallow(this.dxf)
      const scanner = new BoundedScanner(lines)
      const handleCounter = getHandleCounter()
      let ok = true
      try {
        scanner.next() // 0 SECTION
        scanner.next() // 2 <name>
        parseSectionInto(scratch, name, scanner, this._options.thumbnailImageFormat)
      } catch (e) {
        if (!(e instanceof OverrunError)) throw e
        ok = false
      }
      // Groups the section parser left unread are skipped by DxfParser's
      // top-level loop (there is no nested SECTION), so only a read past
      // the section end makes the result differ.
      if (ok && !scanner.overrun) {
        Object.assign(this.dxf, scratch)
        this._emitSection(name)
        this._state = atEof ? { kind: 'done' } : { kind: 'top' }
        return
      }
      setHandleCounter(handleCounter)
    }

    // Fall back: parse this section and everything after it at the end.
    this._lines = lines
    this._state = { kind: 'tail' }
    this._tailStartsInEntities = false
  }

  private _tailStartsInEntities = false

  /** Parse the collected ENTITIES groups. */
  private _flushEntities(isTerminal: boolean) {
    const lines = this._lines
    this._lines = []
    this._batchGroups = 0
    if (lines.length === 0) return

    if (!isTerminal) lines.push('0', 'ENDSEC')
    const scanner = new BoundedScanner(lines)
    const handleCounter = getHandleCounter()
    let entities: CommonDxfEntity[] | null = null
    try {
      entities = parseEntities(scanner.next(), scanner)
    } catch (e) {
      if (!(e instanceof OverrunError)) throw e
    }

    // parseEntities must have stopped on the last group, which is the
    // terminator (it rewinds onto it), without reading past the batch.
    const terminatorAt = lines.length - 2
    const terminator = lines[terminatorAt + 1]
    const stoppedOnTerminator =
      terminator === 'EOF'
        ? scanner.position === lines.length
        : scanner.position === terminatorAt
    if (entities && !scanner.overrun && stoppedOnTerminator) {
      this._emitEntities(entities)
      if (isTerminal) {
        if (terminator === 'EOF') {
          this._finishEntitiesSection()
          this._state = { kind: 'done' }
        } else {
          // ENDSEC, or a stray ENDBLK that also ends parseEntities: DxfParser
          // reads it at the top level next and goes on from there.
          this._finishEntitiesSection()
          this._state = { kind: 'top' }
        }
      }
      return
    }

    setHandleCounter(handleCounter)
    if (!isTerminal) lines.length -= 2
    this._lines = lines
    this._state = { kind: 'tail' }
    this._tailStartsInEntities = true
  }

  private _finishEntitiesSection() {
    this._emitSection('ENTITIES')
  }

  private _finishText() {
    const state = this._state
    // Input ended inside a section: let the regular parser run out of input
    // exactly like DxfParser (including its errors).
    if (state.kind === 'section') {
      this._state = { kind: 'tail' }
      this._tailStartsInEntities = false
    } else if (state.kind === 'entities') {
      this._state = { kind: 'tail' }
      this._tailStartsInEntities = true
    }
    if (this._state.kind === 'tail') {
      // A final code line without its value stays in DxfParser's line array
      // (it shows up in the "Unexpected end of input" message).
      if (this._pendingCode !== null) {
        this._lines.push(this._pendingCode)
        this._pendingCode = null
      }
      this._parseTail()
    }
    this._state = { kind: 'done' }
  }

  /** Parse buffered input exactly like `DxfParser` from the saved position. */
  private _parseTail() {
    const lines = this._lines
    this._lines = []
    this._parseBuffered(new DxfArrayScanner(lines), this._tailStartsInEntities)
  }

  /**
   * Same top-level loop as `parseDxfInto`, but emitting events. With
   * `inEntities` the scanner starts inside the ENTITIES section, whose
   * earlier batches are already in `dxf.entities`.
   */
  private _parseBuffered(scanner: DxfArrayScanner, inEntities: boolean) {
    const fmt = this._options.thumbnailImageFormat
    if (inEntities) {
      this._emitEntities(parseEntities(scanner.next(), scanner))
      this._emitSection('ENTITIES')
    }
    let curr = scanner.next()
    while (!isMatched(curr, 0, 'EOF')) {
      if (isMatched(curr, 0, 'SECTION')) {
        curr = scanner.next()
        if (curr.code === 2) {
          const name = curr.value as string
          if (name === 'ENTITIES') {
            // DxfParser replaces the entities of an earlier ENTITIES section.
            if (this._options.retainEntities) this.dxf.entities = []
            this._emitEntities(parseEntities(scanner.next(), scanner))
            this._emitSection(name)
          } else if (parseSectionInto(this.dxf, name, scanner, fmt)) {
            this._emitSection(name)
          }
        }
      }
      curr = scanner.next()
    }
  }

  private _emitEntities(entities: CommonDxfEntity[]) {
    const retain = this._options.retainEntities
    const list = this.dxf.entities
    for (const entity of entities) {
      if (retain) list.push(entity)
      this._dispatchEntity(entity)
    }
  }

  private _dispatchEntity(entity: CommonDxfEntity) {
    this.dispatchEvent(new CustomEvent('entity', { detail: entity }))
  }

  private _emitSection(name: string) {
    this.dispatchEvent(new CustomEvent('section', { detail: name }))
  }

}

function isCode0(codeLine: string): boolean {
  return parseInt(codeLine, 10) === 0
}

function cloneDxfShallow(dxf: ParsedDxf): ParsedDxf {
  const copy = { ...dxf } as Record<string, unknown>
  for (const key of Object.keys(copy)) {
    const value = copy[key]
    if (Array.isArray(value) && key !== 'entities') copy[key] = value.slice()
  }
  return copy as unknown as ParsedDxf
}

function concat(chunks: Uint8Array[]): Uint8Array {
  if (chunks.length === 1) return chunks[0]
  const total = chunks.reduce((n, c) => n + c.byteLength, 0)
  const data = new Uint8Array(total)
  let offset = 0
  for (const c of chunks) {
    data.set(c, offset)
    offset += c.byteLength
  }
  return data
}

function startsWith(data: Uint8Array, prefix: Uint8Array): boolean {
  if (data.byteLength < prefix.byteLength) return false
  for (let i = 0; i < prefix.byteLength; i++) {
    if (data[i] !== prefix[i]) return false
  }
  return true
}
