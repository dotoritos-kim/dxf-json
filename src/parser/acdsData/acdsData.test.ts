import { describe, expect, it } from 'vitest'
import { Readable } from 'node:stream'
import { DxfParser } from '../DxfParser.ts'

type Pair = [number, string | number]

const toText = (pairs: Pair[]) =>
  pairs.map(([c, v]) => `${c}\n${v}`).join('\n') + '\n'

const section = (name: string, body: Pair[]): Pair[] => [
  [0, 'SECTION'],
  [2, name],
  ...body,
  [0, 'ENDSEC'],
]

const SOLID_R2013: Pair[] = [
  [0, '3DSOLID'],
  [5, '2B0'],
  [330, '1F'],
  [100, 'AcDbEntity'],
  [8, '0'],
  [100, 'AcDbModelerGeometry'],
  [290, 0],
  [2, '{00000000-0000-0000-0000-000000000000}'],
  [100, 'AcDb3dSolid'],
  [350, '0'],
]

const ACDS: Pair[] = [
  [70, 2],
  [71, 2],
  [0, 'ACDSSCHEMA'],
  [90, 0],
  [1, 'AcDb3DSolid_ASM_Data'],
  [2, 'AcDbDs::ID'],
  [280, 10],
  [91, 8],
  [2, 'ASM_Data'],
  [280, 15],
  [91, 0],
  [0, 'ACDSRECORD'],
  [90, 0],
  [2, 'AcDbDs::ID'],
  [280, 10],
  [320, '2B0'],
  [2, 'ASM_Data'],
  [280, 15],
  [94, 8],
  [310, '414349532042'],
  [310, '696E617279'],
]

const FILE = toText([
  ...section('ENTITIES', SOLID_R2013),
  ...section('ACDSDATA', ACDS),
  [0, 'EOF'],
])

describe('ACDSDATA section', () => {
  it('was skipped before; now kept raw with joined 310 chunks', () => {
    const dxf = new DxfParser().parseSync(FILE)
    const acds = dxf.acdsData!
    expect(acds.groups).toEqual([
      { code: 70, value: 2 },
      { code: 71, value: 2 },
    ])
    expect(acds.schemas).toHaveLength(1)
    expect(acds.schemas[0].schemaIndex).toBe(0)
    expect(acds.schemas[0].name).toBe('AcDb3DSolid_ASM_Data')
    expect(acds.schemas[0].groups).toHaveLength(8)
    expect(acds.records).toHaveLength(1)
    const rec = acds.records[0]
    expect(rec.schemaIndex).toBe(0)
    expect(rec.entityHandle).toBe('2B0')
    expect(rec.groups[rec.groups.length - 1]).toEqual({
      code: 310,
      value: '414349532042696E617279',
    })
    expect(rec.groups.filter((g) => g.code === 310)).toHaveLength(1)
    // the entity is unaffected
    expect(dxf.entities).toHaveLength(1)
  })

  it('is absent when the file has no ACDSDATA', () => {
    const dxf = new DxfParser().parseSync(
      toText([...section('ENTITIES', SOLID_R2013), [0, 'EOF']]),
    )
    expect(dxf.acdsData).toBeUndefined()
  })

  it('stream parser gives the same result', async () => {
    const expected = new DxfParser().parseSync(FILE)
    const got = await new DxfParser().parseStream(Readable.from([FILE]) as any)
    expect(got.acdsData).toEqual(expected.acdsData)
  })
})

describe('AcDbModelerGeometry 290 / 2', () => {
  it('3DSOLID R2013+ keeps hasRevisionGuid and guid', () => {
    const dxf = new DxfParser().parseSync(FILE)
    const e = dxf.entities[0] as any
    expect(e.hasRevisionGuid).toBe(false)
    expect(e.guid).toBe('{00000000-0000-0000-0000-000000000000}')
    expect(e.historyObjectSoftId).toBe('0')
    expect(e.layer).toBe('0')
  })

  it.each(['REGION', 'BODY'])('%s keeps 290/2 and data lines', (type) => {
    const dxf = new DxfParser().parseSync(
      toText([
        ...section('ENTITIES', [
          [0, type],
          [5, 'A1'],
          [100, 'AcDbEntity'],
          [8, 'L'],
          [100, 'AcDbModelerGeometry'],
          [70, 1],
          [1, 'line one'],
          [3, ' continued'],
          [1, 'line two'],
          [290, 1],
          [2, '{ABC}'],
        ]),
        [0, 'EOF'],
      ]),
    )
    const e = dxf.entities[0] as any
    expect(e.dataLines).toEqual(['line one continued', 'line two'])
    expect(e.hasRevisionGuid).toBe(true)
    expect(e.guid).toBe('{ABC}')
    expect(e.version).toBe(1)
  })
})

describe('ACDSDATA 310 chunks keep the file text', () => {
  it('lower-case hex is not upper-cased', () => {
    const text = toText([
      ...section('ENTITIES', SOLID_R2013),
      ...section(
        'ACDSDATA',
        ACDS.map(([c, v]): Pair => (c === 310 ? [c, String(v).toLowerCase()] : [c, v])),
      ),
      [0, 'EOF'],
    ])
    const rec = new DxfParser().parseSync(text).acdsData!.records[0]
    expect(rec.groups[rec.groups.length - 1]).toEqual({
      code: 310,
      value: '414349532042696e617279',
    })
  })
})
