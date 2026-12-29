import { describe, expect, it } from 'vitest'
import { DxfParser } from '../DxfParser.ts'

type Pair = [number, string | number]

const parseEntities = (body: Pair[]) =>
  (
    new DxfParser().parseSync(
      [[0, 'SECTION'], [2, 'ENTITIES'], ...body, [0, 'ENDSEC'], [0, 'EOF']]
        .map(([c, v]) => `${c}\n${v}`)
        .join('\n') + '\n',
    ) as any
  ).entities as any[]

const record = (type: string, subclass: string, groups: Pair[]): Pair[] => [
  [0, type],
  [5, 'A1'],
  [100, 'AcDbEntity'],
  [8, '0'],
  [100, subclass],
  ...groups,
]

describe.each([
  ['BODY', 'AcDbModelerGeometry', 'data'],
  ['REGION', 'AcDbModelerGeometry', 'data'],
  ['3DSOLID', 'AcDbModelerGeometry', 'data'],
  ['MTEXT', 'AcDbMText', 'text'],
])('long string of %s', (type, subclass, field) => {
  it('joins groups 3 and 1 without leaking temporary fields', () => {
    const [e] = parseEntities(
      record(type, subclass, [
        [3, 'abc'],
        [3, 'def'],
        [1, 'ghi'],
      ]),
    )
    expect(e.type).toBe(type)
    expect(e[field]).toBe('abcdefghi')
    expect(Object.keys(e).filter((k) => k.startsWith('_'))).toEqual([])
  })

  it('does not share state between records', () => {
    const entities = parseEntities([
      ...record(type, subclass, [
        [3, 'abc'],
        [1, 'def'],
      ]),
      ...record(type, subclass, [[1, 'ghi']]),
    ])
    expect(entities.map((e) => e[field])).toEqual(['abcdef', 'ghi'])
  })
})

describe.each(['ATTRIB', 'ATTDEF'])('embeddedMText of %s', (type) => {
  it('has no temporary fields', () => {
    const [e] = parseEntities([
      [0, type],
      [5, 'A1'],
      [100, 'AcDbEntity'],
      [8, '0'],
      [100, 'AcDbText'],
      [101, 'Embedded Object'],
      [10, 1],
      [20, 1],
      [3, 'abc'],
      [1, 'def'],
    ])
    expect(e.embeddedMText.text).toBe('abcdef')
    expect(e.embeddedMText).not.toHaveProperty('_code1text')
    expect(e.embeddedMText).not.toHaveProperty('_code3text')
  })
})
