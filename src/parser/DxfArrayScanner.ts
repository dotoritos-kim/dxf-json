import { isMatched } from './shared/isMatched.ts'

export interface ScannerGroup {
  code: number
  value: any
}

/**
 * DxfArrayScanner
 *
 * Based off the AutoCad 2012 DXF Reference
 * http://images.autodesk.com/adsk/files/autocad_2012_pdf_dxf-reference_enu.pdf
 *
 * Reads through an array representing lines of a dxf file. Takes an array and
 * provides an easy interface to extract group code and value pairs.
 * @param data - an array where each element represents a line in the dxf file
 * @constructor
 */
export class DxfArrayScanner {
  private _pointer: number
  private _eof: boolean
  /**
   * Number of `next()` calls past the end of input that returned a virtual
   * `0 EOF` group without moving the pointer. `rewind()` undoes these first,
   * so "read past the end, then rewind" does not re-read the last real group
   * (that used to loop forever, e.g. a DICTIONARY ending with code 3).
   */
  private _readsPastEnd = 0

  lastReadGroup: ScannerGroup = { code: 0, value: 0 }

  constructor(
    public _data: string[],
    public debug = false,
  ) {
    this._pointer = 0
    this._eof = false
  }

  next() {
    if (!this.hasNext()) {
      if (!this._eof) {
        if (this.debug)
          console.warn(
            'Unexpected end of input: EOF group not read before end of file. Ended on code ' +
              this._data[this._pointer],
          )
      } else {
        if (this.debug)
          console.warn("Cannot call 'next' after EOF group has been read")
      }
      this._readsPastEnd++
      return {
        code: 0,
        value: 'EOF',
      }
    }

    const code = parseInt(this._data[this._pointer++], 10)
    const value = parseGroupValue(code, this._data[this._pointer++], this.debug)
    const group = { code, value }

    if (isMatched(group, 0, 'EOF')) {
      this._eof = true
    }

    this.lastReadGroup = group
    return group
  }

  /**
   * The value of the group last returned by {@link next}, as written in the
   * file (without a trailing `\r` and surrounding spaces), before any number
   * conversion. For groups whose meaning differs from their code range, such
   * as a handle in an integer code.
   */
  lastRawValue(): string {
    const raw = this._data[this._pointer - 1] ?? ''
    return (raw.endsWith('\r') ? raw.slice(0, -1) : raw).trim()
  }

  peek() {
    if (!this.hasNext()) {
      if (!this._eof)
        throw new Error(
          'Unexpected end of input: EOF group not read before end of file. Ended on code ' +
            this._data[this._pointer],
        )
      else throw new Error("Cannot call 'next' after EOF group has been read")
    }

    let group: ScannerGroup = {
      code: parseInt(this._data[this._pointer]),
      value: 0,
    }

    group.value = parseGroupValue(
      group.code,
      this._data[this._pointer + 1],
      this.debug,
    )

    return group
  }
  rewind(numberOfGroups?: number | undefined) {
    numberOfGroups = numberOfGroups || 1
    const virtual = Math.min(numberOfGroups, this._readsPastEnd)
    this._readsPastEnd -= virtual
    this._pointer = this._pointer - (numberOfGroups - virtual) * 2
  }

  /**
   * Returns true if there is another code/value pair (2 elements in the array).
   * @returns {boolean}
   */
  hasNext() {
    if (this._eof) {
      return false
    }
    if (this._pointer > this._data.length - 2) {
      return false
    }
    return true
  }
  /**
   * Returns true if the scanner is at the end of the array
   * @returns {boolean}
   */
  isEOF() {
    return this._eof
  }
}

/**
 * Parse a value to its proper type.
 * See pages 3 - 10 of the AutoCad DXF 2012 reference given at the top of this file
 *
 * @param code
 * @param value
 * @returns {*}
 */
const REAL_PATTERN = /^[+-]?(?:(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|Infinity)$/

/**
 * Parses a DXF real (double) value.
 *
 * Well-formed decimal/exponent strings give the same double as `parseFloat`
 * (correctly rounded IEEE 754). Malformed strings such as `1,5`, MSVC
 * `1.#INF` / `-1.#IND` or `0x10` give `NaN` instead of being silently
 * truncated to a wrong finite number.
 */
export function parseReal(value: string): number {
  const s = value.trim()
  return REAL_PATTERN.test(s) ? Number(s) : NaN
}

export function parseGroupValue(
  code: number,
  value: string,
  isDebugMode = false,
) {
  const normalizedValue = normalizeGroupString(value)

  if (code <= 9) return normalizedValue
  if (code >= 10 && code <= 59) return parseReal(value)
  if (code >= 60 && code <= 99) return parseInt(value.trim())
  if (code >= 100 && code <= 109) return normalizedValue
  if (code >= 110 && code <= 149) return parseReal(value)
  if (code >= 160 && code <= 179) return parseInt(value.trim())
  if (code >= 210 && code <= 239) return parseReal(value)
  if (code >= 270 && code <= 289) return parseInt(value.trim())
  if (code >= 290 && code <= 299) return parseBoolean(value.trim())
  if (code >= 300 && code <= 369) return normalizedValue
  if (code >= 370 && code <= 389) return parseInt(value.trim())
  if (code >= 390 && code <= 399) return normalizedValue
  if (code >= 400 && code <= 409) return parseInt(value.trim())
  if (code >= 410 && code <= 419) return normalizedValue
  if (code >= 420 && code <= 429) return parseInt(value.trim())
  if (code >= 430 && code <= 439) return normalizedValue
  if (code >= 440 && code <= 459) return parseInt(value.trim())
  if (code >= 460 && code <= 469) return parseReal(value)
  if (code >= 470 && code <= 481) return normalizedValue
  if (code === 999) return normalizedValue
  if (code >= 1000 && code <= 1009) return normalizedValue
  if (code >= 1010 && code <= 1059) return parseReal(value)
  if (code >= 1060 && code <= 1071) return parseInt(value.trim())

  if (isDebugMode) {
    console.warn('WARNING: Group code does not have a defined type: %j', {
      code: code,
      value: value,
    })
  }
  return normalizedValue
}

function normalizeGroupString(value: string) {
  return value.endsWith('\r') ? value.slice(0, -1) : value
}

/**
 * Parse a boolean group value (codes 290-299).
 * '0' -> false, '1' -> true. Other values are not rejected:
 * a numeric value other than 0 is treated as true (like C), and
 * a non-numeric value is true unless it is empty.
 */
export function parseBoolean(str: string) {
  if (str === '0') return false
  if (str === '1') return true
  const num = Number(str)
  if (str !== '' && !Number.isNaN(num)) return num !== 0
  return str !== ''
}
