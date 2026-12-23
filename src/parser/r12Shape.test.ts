import { describe, expect, it } from 'vitest'

import { DxfParser } from './DxfParser.ts'
import { DxfArrayScanner } from './DxfArrayScanner.ts'
import { DxfStreamParser } from '../stream-parser/DxfStreamParser.ts'
import type { ParsedDxf } from './types.ts'

// Fields that valid files (R12 above all) leave out are optional in the types;
// the ones below get a value from the parser instead, because the DXF
// reference gives absence a meaning.

const lines = (...groups: (string | number)[]) => groups.join('\n') + '\n'
const section = (name: string, ...groups: (string | number)[]) =>
  [0, 'SECTION', 2, name, ...groups, 0, 'ENDSEC']
const dxf = (...sections: (string | number)[][]) => lines(...sections.flat(), 0, 'EOF')

function bothWays(text: string): ParsedDxf {
  const sync = new DxfParser().parseSync(text)
  const stream = new DxfStreamParser()
  stream.write(text)
  // numeric handles come from a shared counter, so compare without them
  const strip = (v: ParsedDxf) => JSON.stringify(v, (k, x) => (k === 'handle' && typeof x === 'number' ? 0 : x))
  expect(strip(stream.end())).toBe(strip(sync))
  return sync
}

describe('BLOCK', () => {
  const r12Block = (...extra: (string | number)[]) =>
    dxf(section('BLOCKS', 0, 'BLOCK', 8, '0', 2, 'DOOR', 70, 0, 10, 0, 20, 0, 30, 0, ...extra, 0, 'ENDBLK', 8, '0'))

  it('keeps type 0, the usual value of group 70', () => {
    expect(bothWays(r12Block()).blocks.DOOR.type).toBe(0)
  })

  it('keeps other type flags', () => {
    const text = dxf(section('BLOCKS', 0, 'BLOCK', 8, '0', 2, 'XREF', 70, 4, 10, 0, 20, 0, 30, 0, 1, 'a.dwg', 0, 'ENDBLK', 8, '0'))
    expect(bothWays(text).blocks.XREF.type).toBe(4)
  })

  it('sets paperSpace to false when group 67 is not written', () => {
    expect(bothWays(r12Block()).blocks.DOOR.paperSpace).toBe(false)
  })

  it('sets paperSpace to true for 67 1', () => {
    expect(bothWays(r12Block(67, 1)).blocks.DOOR.paperSpace).toBe(true)
  })

  it('leaves name2, xrefPath and ownerHandle out of an R12 block, and generates a number handle', () => {
    const block = bothWays(r12Block()).blocks.DOOR
    expect(block).not.toHaveProperty('name2')
    expect(block).not.toHaveProperty('xrefPath')
    expect(block).not.toHaveProperty('ownerHandle')
    expect(typeof block.handle).toBe('number')
  })

  it('keeps a written handle as a string', () => {
    const text = dxf(section('BLOCKS', 0, 'BLOCK', 5, '1F', 8, '0', 2, 'DOOR', 70, 0, 10, 0, 20, 0, 30, 0, 0, 'ENDBLK', 5, '20', 8, '0'))
    expect(bothWays(text).blocks.DOOR.handle).toBe('1F')
  })
})

describe('entities', () => {
  it('generates a number handle for an R12 entity without group 5', () => {
    const text = dxf(section('ENTITIES', 0, 'LINE', 8, '0', 10, 0, 20, 0, 30, 0, 11, 1, 21, 1, 31, 0))
    expect(typeof bothWays(text).entities[0].handle).toBe('number')
  })
})

describe('DICTIONARY', () => {
  const objects = (name: string, ...extra: (string | number)[]) =>
    dxf(section('OBJECTS', 0, name, 5, 'C', 330, '0', 100, 'AcDbDictionary', ...extra))

  it('gives an empty dictionary entries: []', () => {
    const d = bothWays(objects('DICTIONARY')).objects.byName.DICTIONARY[0] as any
    expect(d.entries).toEqual([])
    expect(d).not.toHaveProperty('recordCloneFlag')
  })

  it('gives an empty ACDBDICTIONARYWDFLT entries: []', () => {
    const d = bothWays(objects('ACDBDICTIONARYWDFLT')).objects.byName.ACDBDICTIONARYWDFLT[0] as any
    expect(d.entries).toEqual([])
  })

  it('still reads the entries that are written', () => {
    const d = bothWays(objects('DICTIONARY', 281, 1, 3, 'ACAD_GROUP', 350, 'D')).objects.byName.DICTIONARY[0] as any
    expect(d.entries).toEqual([{ name: 'ACAD_GROUP', objectSoftId: 'D' }])
    expect(d.recordCloneFlag).toBe(1)
  })

  it('gives each dictionary its own array', () => {
    const text = dxf(section('OBJECTS', 0, 'DICTIONARY', 5, 'C', 330, '0', 0, 'DICTIONARY', 5, 'D', 330, 'C'))
    const [a, b] = bothWays(text).objects.byName.DICTIONARY as any[]
    expect(a.entries).not.toBe(b.entries)
  })
})

describe('tables', () => {
  const r12Layer = dxf(
    section('TABLES', 0, 'TABLE', 2, 'LAYER', 70, 1, 0, 'LAYER', 2, '0', 70, 0, 62, 7, 6, 'CONTINUOUS', 0, 'ENDTAB'),
  )

  it('reads an R12 table without handle, owner or subclass marker', () => {
    const parsed = bothWays(r12Layer)
    // R12 has no CLASSES section; ParsedDxf.classes is still an array
    expect(parsed.classes).toEqual([])
    const table = parsed.tables.LAYER!
    expect(table).not.toHaveProperty('handle')
    expect(table).not.toHaveProperty('ownerObjectId')
    expect(table).not.toHaveProperty('subclassMarker')
    expect(table.entries).toEqual([{ name: '0', standardFlag: 0, colorIndex: 7, lineType: 'CONTINUOUS' }])
  })

  const vport = (...extra: (string | number)[]) =>
    dxf(section('TABLES', 0, 'TABLE', 2, 'VPORT', 70, 1, 0, 'VPORT', 2, '*ACTIVE', 70, 0, ...extra, 0, 'ENDTAB'))

  it('gives a VPORT without frozen layers frozenLayers: []', () => {
    expect(bothWays(vport()).tables.VPORT!.entries[0].frozenLayers).toEqual([])
  })

  it('keeps 441 frozen layer handles as written', () => {
    const entry = bothWays(vport(331, '1A', 441, '2B', 441, 'AB')).tables.VPORT!.entries[0]
    expect(entry.frozenLayers).toEqual(['1A', '2B', 'AB'])
  })

  it('reads a 431 ambient color name as a string', () => {
    const entry = bothWays(vport(63, 250, 431, 'RGB:51,62,75')).tables.VPORT!.entries[0]
    expect(entry.ambientColor).toBe('RGB:51,62,75')
  })

  it('reads DIMFXLON and DIMTXTDIRECTION as booleans', () => {
    const text = dxf(
      section('TABLES', 0, 'TABLE', 2, 'DIMSTYLE', 70, 1, 0, 'DIMSTYLE', 2, 'X', 70, 0, 290, 1, 294, 0, 0, 'ENDTAB'),
    )
    const entry = bothWays(text).tables.DIMSTYLE!.entries[0]
    expect(entry.DIMFXLON).toBe(true)
    expect(entry.DIMTXTDIRECTION).toBe(false)
  })

  it('reads the orthographic pair of a UCS whose 79 is 0', () => {
    const text = dxf(
      section(
        'TABLES', 0, 'TABLE', 2, 'UCS', 70, 1,
        0, 'UCS', 2, 'U', 70, 0, 10, 0, 20, 0, 30, 0, 11, 1, 21, 0, 31, 0, 12, 0, 22, 1, 32, 0,
        79, 0, 146, 0, 71, 1, 13, 5, 23, 0, 33, 0,
        0, 'ENDTAB',
      ),
    )
    const entry = bothWays(text).tables.UCS!.entries[0]
    expect(entry.isOrthographic).toBe(false)
    expect(entry.orthographicType).toBe(1)
    expect(entry.orthographicOrigin).toEqual({ x: 5, y: 0, z: 0 })
  })
})

describe('BLOCK_RECORD', () => {
  it('leaves layoutObjects out of an R14 entry without group 340', () => {
    const text = dxf(
      section(
        'TABLES', 0, 'TABLE', 2, 'BLOCK_RECORD', 5, '1', 100, 'AcDbSymbolTable', 70, 1,
        0, 'BLOCK_RECORD', 5, '1F', 100, 'AcDbSymbolTableRecord', 100, 'AcDbBlockTableRecord', 2, '*MODEL_SPACE',
        0, 'ENDTAB',
      ),
    )
    const entry = bothWays(text).tables.BLOCK_RECORD!.entries[0]
    expect(entry.name).toBe('*MODEL_SPACE')
    expect(entry).not.toHaveProperty('layoutObjects')
  })
})

describe('DxfArrayScanner.lastRawValue', () => {
  it('returns the value text of the last group read', () => {
    const scanner = new DxfArrayScanner(['441', ' 2B\r', '0', 'EOF'])
    expect(scanner.next()).toEqual({ code: 441, value: 2 })
    expect(scanner.lastRawValue()).toBe('2B')
  })
})
