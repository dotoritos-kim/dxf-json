import { describe, expect, it } from 'vitest'
import { DxfParser } from '../../DxfParser.ts'

type Pair = [number, string | number]

const parseEntities = (pairs: Pair[]) => {
  const all: Pair[] = [
    [0, 'SECTION'],
    [2, 'ENTITIES'],
    ...pairs,
    [0, 'ENDSEC'],
    [0, 'EOF'],
  ]
  const text = all.map(([c, v]) => `${c}\n${v}`).join('\n') + '\n'
  return (new DxfParser().parseSync(text) as any).entities as any[]
}

const OLE: Pair[] = [
  [0, 'OLE2FRAME'],
  [5, '2F'],
  [330, '1F'],
  [100, 'AcDbEntity'],
  [8, '0'],
  [100, 'AcDbOle2Frame'],
  [70, 2],
  [3, 'Paintbrush Picture'],
  [10, 1],
  [20, 9],
  [30, 0],
  [11, 6],
  [21, 2],
  [31, 0],
  [71, 2],
  [72, 0],
  [90, 6],
  [310, '0102'],
  [310, '0A0B'],
  [310, 'FFEE'],
  [1, 'OLE'],
]

describe('OLE2FRAME', () => {
  it('parses all groups and keeps binary data as raw hex', () => {
    const [ole, line] = parseEntities([
      ...OLE,
      [0, 'LINE'],
      [5, 'L1'],
      [8, 'A'],
      [10, 0],
      [20, 0],
      [11, 1],
      [21, 1],
    ])
    expect(ole).toMatchObject({
      type: 'OLE2FRAME',
      handle: '2F',
      ownerBlockRecordSoftId: '1F',
      layer: '0',
      subclassMarker: 'AcDbOle2Frame',
      version: 2,
      programName: 'Paintbrush Picture',
      upperLeftCorner: { x: 1, y: 9, z: 0 },
      lowerRightCorner: { x: 6, y: 2, z: 0 },
      oleObjectType: 2,
      tileMode: 0,
      binaryDataLength: 6,
      binaryData: '01020A0BFFEE',
      endMarker: 'OLE',
    })
    expect(ole.proxyEntity).toBeUndefined()
    expect(line.type).toBe('LINE')
    expect(line.handle).toBe('L1')
  })
})
