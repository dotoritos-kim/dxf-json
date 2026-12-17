import { describe, expect, it } from 'vitest'

import { DxfParser } from './DxfParser.ts'
import { DxfStreamParser } from '../stream-parser/DxfStreamParser.ts'
import { BINARY_DXF_SENTINEL } from './shared/binaryDxf.ts'
import type { ParsedDxf } from './types.ts'

// `ParsedDxf.classes` is typed `DxfClass[]`, so it must be an array even when
// the file gives no CLASS record.

const lines = (...groups: (string | number)[]) => groups.join('\n') + '\n'

const NO_CLASSES = lines(0, 'SECTION', 2, 'HEADER', 9, '$ACADVER', 1, 'AC1009', 0, 'ENDSEC', 0, 'EOF')
const EMPTY_CLASSES = lines(0, 'SECTION', 2, 'CLASSES', 0, 'ENDSEC', 0, 'EOF')
const NON_CLASS_RECORD = lines(0, 'SECTION', 2, 'CLASSES', 0, 'FOO', 1, 'X', 0, 'ENDSEC', 0, 'EOF')
const ONLY_EOF = lines(0, 'EOF')

const classRecord = (name: string) =>
  [0, 'CLASS', 1, name, 2, `AcDb${name}`, 3, 'ObjectDBX Classes', 90, 0, 91, 1, 280, 0, 281, 0] as const

const TWO_SECTIONS = lines(
  0, 'SECTION', 2, 'CLASSES', ...classRecord('A'), 0, 'ENDSEC',
  0, 'SECTION', 2, 'CLASSES', ...classRecord('B'), 0, 'ENDSEC',
  0, 'EOF',
)

/** Binary DXF with string groups only (codes 0 to 9 are strings). */
function binary(groups: [number, string][]): Uint8Array {
  const bytes: number[] = [...BINARY_DXF_SENTINEL]
  for (const [code, value] of groups) {
    bytes.push(code & 0xff, code >> 8, ...new TextEncoder().encode(value), 0)
  }
  return new Uint8Array(bytes)
}

const entryPoints: [string, (text: string) => ParsedDxf][] = [
  ['parseSync', (text) => new DxfParser().parseSync(text)],
  ['parseBuffer', (text) => new DxfParser().parseBuffer(new TextEncoder().encode(text))],
  [
    'DxfStreamParser',
    (text) => {
      const parser = new DxfStreamParser()
      parser.write(text)
      return parser.end()
    },
  ],
  [
    'DxfStreamParser, one character at a time',
    (text) => {
      const parser = new DxfStreamParser({ retainEntities: false })
      for (const char of text) parser.write(char)
      return parser.end()
    },
  ],
]

describe('ParsedDxf.classes is always an array', () => {
  const cases: [string, string][] = [
    ['no CLASSES section', NO_CLASSES],
    ['an empty CLASSES section', EMPTY_CLASSES],
    ['a CLASSES section without CLASS records', NON_CLASS_RECORD],
    ['a file that is only EOF', ONLY_EOF],
  ]

  for (const [entry, parse] of entryPoints) {
    for (const [name, text] of cases) {
      it(`${entry}: ${name}`, () => {
        const dxf = parse(text)
        expect(Object.keys(dxf)).toContain('classes')
        expect(dxf.classes).toEqual([])
      })
    }

    it(`${entry}: records of two CLASSES sections are kept together`, () => {
      expect(parse(TWO_SECTIONS).classes.map((c) => c.name)).toEqual(['A', 'B'])
    })
  }

  it('parseBuffer: binary DXF without CLASSES section', () => {
    const dxf = new DxfParser().parseBuffer(
      binary([[0, 'SECTION'], [2, 'HEADER'], [0, 'ENDSEC'], [0, 'EOF']]),
    )
    expect(dxf.classes).toEqual([])
  })

  it('parseBuffer: binary DXF with an empty CLASSES section', () => {
    const dxf = new DxfParser().parseBuffer(
      binary([[0, 'SECTION'], [2, 'CLASSES'], [0, 'ENDSEC'], [0, 'EOF']]),
    )
    expect(dxf.classes).toEqual([])
  })

  it('each parse gets its own array', () => {
    const a = new DxfParser().parseSync(EMPTY_CLASSES)
    const b = new DxfParser().parseSync(TWO_SECTIONS)
    expect(a.classes).toEqual([])
    expect(b.classes).toHaveLength(2)
    expect(a.classes).not.toBe(b.classes)
  })
})
