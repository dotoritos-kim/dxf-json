import { describe, expect, it } from 'vitest'
import { DxfParser } from '../../DxfParser.ts'

type Pair = [number, string | number]

const toText = (pairs: Pair[]) =>
  pairs.map(([c, v]) => `${c}\n${v}`).join('\n') + '\n'

const parseEntities = (body: Pair[]) =>
  (
    new DxfParser().parseSync(
      toText([
        [0, 'SECTION'],
        [2, 'ENTITIES'],
        ...body,
        [0, 'ENDSEC'],
        [0, 'EOF'],
      ]),
    ) as any
  ).entities as any[]

const point = (code: number, x: number, y: number, z = 0): Pair[] => [
  [code, x],
  [code + 10, y],
  [code + 20, z],
]

const NEXT_LINE: Pair[] = [
  [0, 'LINE'],
  [5, 'L2'],
  [8, 'NEXT'],
  ...point(10, 0, 0),
  ...point(11, 1, 1),
]

const DIMENSION_HEAD: Pair[] = [
  [0, 'DIMENSION'],
  [5, 'D1'],
  [100, 'AcDbEntity'],
  [8, '0'],
  [100, 'AcDbDimension'],
  [280, 0],
  [2, '*D1'],
  ...point(10, 50, 70),
  ...point(11, 25, 71),
]

describe('DIMENSION insertion point (group 12) in the common AcDbDimension group', () => {
  it('R12 style: group 12 without subclass markers', () => {
    const [dim, next] = parseEntities([
      [0, 'DIMENSION'],
      [5, 'D1'],
      [8, '0'],
      [2, '*D1'],
      ...point(10, 50, 70),
      ...point(11, 25, 71),
      ...point(12, 3, 4, 5),
      [70, 0],
      [1, ''],
      [3, 'STANDARD'],
      ...NEXT_LINE,
    ])
    expect(dim.insertionPoint).toEqual({ x: 3, y: 4, z: 5 })
    expect(dim.definitionPoint).toEqual({ x: 50, y: 70, z: 0 })
    expect(dim.textPoint).toEqual({ x: 25, y: 71, z: 0 })
    expect(dim.dimensionType).toBe(0)
    expect(dim.styleName).toBe('STANDARD')
    expect(next).toMatchObject({ type: 'LINE', handle: 'L2' })
  })

  it('common group 12 is read for non-aligned subclasses', () => {
    const [dim] = parseEntities([
      ...DIMENSION_HEAD,
      ...point(12, 7, 8),
      [70, 34],
      [3, 'ISO-25'],
      [100, 'AcDbDiametricDimension'],
      ...point(15, 60, 70),
      [40, 0],
      ...NEXT_LINE,
    ])
    expect(dim.insertionPoint).toEqual({ x: 7, y: 8, z: 0 })
    expect(dim.subclassMarker).toBe('AcDbDiametricDimension')
    expect(dim.subDefinitionPoint).toEqual({ x: 60, y: 70, z: 0 })
    expect(dim.leaderLength).toBe(0)
    expect(dim.styleName).toBe('ISO-25')
  })

  it('AcDbAlignedDimension only: value unchanged', () => {
    const [dim] = parseEntities([
      ...DIMENSION_HEAD,
      [70, 32],
      [3, 'ISO-25'],
      [100, 'AcDbAlignedDimension'],
      ...point(12, 1, 2, 3),
      ...point(13, 0, 0),
      ...point(14, 50, 50),
      [50, 30],
      [100, 'AcDbRotatedDimension'],
      ...NEXT_LINE,
    ])
    expect(dim.insertionPoint).toEqual({ x: 1, y: 2, z: 3 })
    expect(dim.subDefinitionPoint1).toEqual({ x: 0, y: 0, z: 0 })
    expect(dim.subDefinitionPoint2).toEqual({ x: 50, y: 50, z: 0 })
    expect(dim.rotationAngle).toBe(30)
  })

  it('both groups: the AcDbAlignedDimension value overrides the common one', () => {
    const [dim] = parseEntities([
      ...DIMENSION_HEAD,
      ...point(12, 9, 9, 9),
      [70, 32],
      [3, 'ISO-25'],
      [100, 'AcDbAlignedDimension'],
      ...point(12, 1, 2, 3),
      ...point(13, 0, 0),
      ...point(14, 50, 50),
      ...NEXT_LINE,
    ])
    expect(dim.insertionPoint).toEqual({ x: 1, y: 2, z: 3 })
    expect(dim.subDefinitionPoint1).toEqual({ x: 0, y: 0, z: 0 })
    expect(dim.subDefinitionPoint2).toEqual({ x: 50, y: 50, z: 0 })
  })

  it('a top-level 12 after the subclass group does not replace the subclass value', () => {
    const [dim, next] = parseEntities([
      ...DIMENSION_HEAD,
      [70, 32],
      [3, 'ISO-25'],
      [100, 'AcDbAlignedDimension'],
      ...point(12, 1, 2, 3),
      ...point(13, 0, 0),
      ...point(14, 50, 50),
      [100, 'AcDbRotatedDimension'],
      ...point(12, 9, 9, 9),
      [42, 12.5],
      ...NEXT_LINE,
    ])
    expect(dim.insertionPoint).toEqual({ x: 1, y: 2, z: 3 })
    expect(dim.measurement).toBe(12.5)
    expect(next).toMatchObject({ type: 'LINE', handle: 'L2' })
  })

  it('a repeated 12 in the common group keeps its first value', () => {
    const [dim] = parseEntities([
      ...DIMENSION_HEAD,
      ...point(12, 1, 1),
      ...point(12, 2, 2),
      [70, 0],
      [3, 'STANDARD'],
      ...NEXT_LINE,
    ])
    expect(dim.insertionPoint).toEqual({ x: 1, y: 1, z: 0 })
    expect(dim.styleName).toBe('STANDARD')
  })

  it('no group 12: insertionPoint is not set', () => {
    const [dim] = parseEntities([
      ...DIMENSION_HEAD,
      [70, 32],
      [3, 'ISO-25'],
      [100, 'AcDbAlignedDimension'],
      ...point(13, 0, 0),
      ...point(14, 50, 50),
      ...NEXT_LINE,
    ])
    expect(dim).not.toHaveProperty('insertionPoint')
  })

  it('ARC_DIMENSION reads group 12 of its AcDbDimension group', () => {
    const [dim] = parseEntities([
      [0, 'ARC_DIMENSION'],
      [5, 'A1'],
      [100, 'AcDbEntity'],
      [8, '0'],
      [100, 'AcDbDimension'],
      [280, 0],
      [2, '*D2'],
      ...point(10, 1, 1),
      ...point(11, 2, 2),
      ...point(12, 4, 5, 6),
      [70, 37],
      [3, 'STANDARD'],
      [100, 'AcDbArcDimension'],
      ...point(13, 10, 0),
      ...point(14, 0, 10),
      ...point(15, 0, 0),
      [70, 0],
      [40, 0],
      [41, 1.5],
      ...NEXT_LINE,
    ])
    expect(dim.insertionPoint).toEqual({ x: 4, y: 5, z: 6 })
    expect(dim.xline1Point).toEqual({ x: 10, y: 0, z: 0 })
    expect(dim.centerPoint).toEqual({ x: 0, y: 0, z: 0 })
    expect(dim.endAngle).toBe(1.5)
  })
})
