import { describe, expect, it } from 'vitest'
import { DxfParser } from '../DxfParser.ts'

type Pair = [number, string | number]

const parseEntities = (body: Pair[]) => {
  const pairs: Pair[] = [[0, 'SECTION'], [2, 'ENTITIES'], ...body, [0, 'ENDSEC'], [0, 'EOF']]
  const text = pairs.map(([c, v]) => `${c}\n${v}`).join('\n') + '\n'
  return (new DxfParser().parseSync(text) as any).entities as any[]
}

describe('entities written without `100 AcDbEntity`', () => {
  it('VIEWPORT still reads its AcDbViewport groups', () => {
    const [vp] = parseEntities([
      [0, 'VIEWPORT'], [5, 'B2'], [8, '0'],
      [100, 'AcDbViewport'], [10, 1], [20, 2], [30, 0], [40, 10], [41, 5], [69, 2],
      [348, 'V7'],
    ])
    expect(vp.subclassMarker).toBe('AcDbViewport')
    expect(vp.viewportCenter).toEqual({ x: 1, y: 2, z: 0 })
    expect(vp.width).toBe(10)
    expect(vp.height).toBe(5)
    expect(vp.viewportId).toBe(2)
    expect(vp.visualStyleId).toBe('V7')
    expect(vp.visualStyleHardId).toBeUndefined()
  })

  it('VIEWPORT with AcDbEntity keeps 348 of each subclass apart', () => {
    const [vp] = parseEntities([
      [0, 'VIEWPORT'], [5, 'B3'], [100, 'AcDbEntity'], [8, '0'], [348, 'E1'],
      [100, 'AcDbViewport'], [10, 1], [20, 2], [30, 0], [40, 10], [41, 5], [69, 2],
      [348, 'V8'],
    ])
    expect(vp.visualStyleHardId).toBe('E1')
    expect(vp.visualStyleId).toBe('V8')
    expect(vp.viewportCenter).toEqual({ x: 1, y: 2, z: 0 })
  })

  it('DIMENSION still reads its AcDbDimension groups', () => {
    const [dim] = parseEntities([
      [0, 'DIMENSION'], [5, 'D1'], [8, '0'],
      [100, 'AcDbDimension'], [2, '*D1'], [10, 1], [20, 2], [30, 0],
      [11, 3], [21, 4], [31, 0], [70, 33], [3, 'Standard'],
      [100, 'AcDbAlignedDimension'], [13, 0], [23, 0], [33, 0], [14, 10], [24, 0], [34, 0],
    ])
    expect(dim.definitionPoint).toEqual({ x: 1, y: 2, z: 0 })
    expect(dim.styleName).toBe('Standard')
    expect(dim.subDefinitionPoint2).toEqual({ x: 10, y: 0, z: 0 })
  })

  it('LINE result is the same with or without AcDbEntity', () => {
    const body = (withEntity: boolean): Pair[] => [
      [0, 'LINE'], [5, 'L1'], ...(withEntity ? ([[100, 'AcDbEntity']] as Pair[]) : []), [8, '0'],
      [100, 'AcDbLine'], [10, 1], [20, 2], [30, 0], [11, 3], [21, 4], [31, 0],
    ]
    const [a] = parseEntities(body(true))
    const [b] = parseEntities(body(false))
    expect(b.startPoint).toEqual(a.startPoint)
    expect(b.endPoint).toEqual(a.endPoint)
  })
})
