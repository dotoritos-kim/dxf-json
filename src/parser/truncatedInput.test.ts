import { describe, expect, it } from 'vitest'
import { DxfArrayScanner } from './DxfArrayScanner.ts'
import { DxfParser } from './DxfParser.ts'
import { DxfStreamParser } from '../stream-parser/DxfStreamParser.ts'
import { setHandleCounter } from './shared/handleCounter.ts'

const parse = (lines: string[]) => new DxfParser().parseSync(lines.join('\n'))

function sameAsStream(text: string) {
  setHandleCounter(0)
  let expected: string
  try {
    expected = JSON.stringify(new DxfParser().parseSync(text))
  } catch (e) {
    expected = 'ERROR: ' + (e as Error).message
  }
  for (const chunk of [1, 7, 1000]) {
    setHandleCounter(0)
    let got: string
    try {
      const p = new DxfStreamParser({ entityBatchGroups: 1 })
      for (let i = 0; i < text.length; i += chunk) p.write(text.slice(i, i + chunk))
      got = JSON.stringify(p.end())
    } catch (e) {
      got = 'ERROR: ' + (e as Error).message
    }
    expect(got).toBe(expected)
  }
}

describe('BLOCK without ENDBLK does not hang', () => {
  it('block ended by ENDSEC', { timeout: 2000 }, () => {
    const dxf = parse([
      '0', 'SECTION', '2', 'BLOCKS',
      '0', 'BLOCK', '2', 'X', '10', '1', '20', '2', '30', '0',
      '0', 'ENDSEC',
      '0', 'SECTION', '2', 'ENTITIES', '0', 'POINT', '10', '1', '20', '2', '0', 'ENDSEC',
      '0', 'EOF',
    ])
    expect(Object.keys(dxf.blocks)).toEqual(['X'])
    expect(dxf.blocks.X.position).toEqual({ x: 1, y: 2, z: 0 })
    expect(dxf.entities.map((e) => e.type)).toEqual(['POINT'])
  })

  it('block with entities ended by ENDSEC', { timeout: 2000 }, () => {
    const dxf = parse([
      '0', 'SECTION', '2', 'BLOCKS',
      '0', 'BLOCK', '2', 'A', '0', 'ENDBLK',
      '0', 'BLOCK', '2', 'B', '0', 'LINE', '10', '0', '20', '0', '11', '1', '21', '1',
      '0', 'ENDSEC', '0', 'EOF',
    ])
    expect(Object.keys(dxf.blocks)).toEqual(['A', 'B'])
    expect(dxf.blocks.B.entities!.map((e: any) => e.type)).toEqual(['LINE'])
  })

  it('stray ENDSEC inside a block', { timeout: 2000 }, () => {
    expect(() =>
      parse([
        '0', 'SECTION', '2', 'BLOCKS',
        '0', 'BLOCK', '2', 'X', '0', 'LINE', '10', '0', '20', '0',
        '0', 'ENDSEC', '0', 'ENDBLK', '0', 'ENDSEC', '0', 'EOF',
      ]),
    ).not.toThrow()
  })

  it('stream parser gives the same result', { timeout: 5000 }, () => {
    sameAsStream('0\nSECTION\n2\nBLOCKS\n0\nBLOCK\n2\nX\n0\nENDSEC\n0\nEOF')
  })
})

describe('reading past the end then rewinding does not repeat the last group', () => {
  it('DICTIONARY ending with code 3', { timeout: 2000 }, () => {
    // Truncated input now fails like other truncated inputs instead of
    // filling memory with copies of the last entry.
    expect(() =>
      parse(['0', 'SECTION', '2', 'OBJECTS', '0', 'DICTIONARY', '5', 'EF', '3', 'X']),
    ).toThrow(/Unexpected end of input/)
  })

  it('scanner rewind undoes virtual EOF reads first', () => {
    const scanner = new DxfArrayScanner(['3', 'X'])
    expect(scanner.next()).toEqual({ code: 3, value: 'X' })
    expect(scanner.next()).toEqual({ code: 0, value: 'EOF' })
    scanner.rewind()
    expect(scanner.hasNext()).toBe(false)
    scanner.rewind()
    expect(scanner.next()).toEqual({ code: 3, value: 'X' })
  })

  it('stream parser gives the same result', { timeout: 5000 }, () => {
    sameAsStream('0\nSECTION\n2\nOBJECTS\n0\nDICTIONARY\n3\nX')
    sameAsStream('0\nSECTION\n2\nOBJECTS\n0\nDICTIONARY\n5\nEF\n3\nX')
  })
})
