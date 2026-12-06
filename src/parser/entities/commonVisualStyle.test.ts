import { describe, expect, it } from 'vitest'
import { DxfParser } from '../DxfParser.ts'

type Pair = [number, string | number]

const parseEntities = (body: Pair[]) => {
  const pairs: Pair[] = [
    [0, 'SECTION'],
    [2, 'ENTITIES'],
    ...body,
    [0, 'ENDSEC'],
    [0, 'EOF'],
  ]
  const text = pairs.map(([c, v]) => `${c}\n${v}`).join('\n') + '\n'
  return (new DxfParser().parseSync(text) as any).entities as any[]
}

describe('AcDbEntity group 348 (visualStyleHardId)', () => {
  it('reads 348 in the AcDbEntity subclass of a LINE', () => {
    const [line] = parseEntities([
      [0, 'LINE'], [5, 'A1'], [100, 'AcDbEntity'], [8, '0'], [348, 'F1'],
      [100, 'AcDbLine'], [10, 0], [20, 0], [30, 0], [11, 1], [21, 1], [31, 0],
    ])
    expect(line.visualStyleHardId).toBe('F1')
    expect(line.layer).toBe('0')
    expect(line.endPoint).toEqual({ x: 1, y: 1, z: 0 })
  })

  it('is absent when 348 is not written', () => {
    const [line] = parseEntities([
      [0, 'LINE'], [5, 'A1'], [100, 'AcDbEntity'], [8, '0'],
      [100, 'AcDbLine'], [10, 0], [20, 0], [30, 0], [11, 1], [21, 1], [31, 0],
    ])
    expect(line).not.toHaveProperty('visualStyleHardId')
  })

  it('VIEWPORT keeps AcDbViewport 348 as visualStyleId', () => {
    const [vp] = parseEntities([
      [0, 'VIEWPORT'], [5, 'B1'], [100, 'AcDbEntity'], [8, '0'],
      [100, 'AcDbViewport'], [10, 0], [20, 0], [30, 0], [40, 10], [41, 5],
      [68, 1], [69, 2], [348, 'C2'],
    ])
    expect(vp.visualStyleId).toBe('C2')
    expect(vp).not.toHaveProperty('visualStyleHardId')
    expect(vp.width).toBe(10)
  })

  it('VIEWPORT with 348 in both subclasses keeps them apart', () => {
    const [vp] = parseEntities([
      [0, 'VIEWPORT'], [5, 'B1'], [100, 'AcDbEntity'], [8, '0'], [348, 'E9'],
      [100, 'AcDbViewport'], [10, 0], [20, 0], [30, 0], [40, 10], [41, 5],
      [348, 'C2'], [292, 1],
    ])
    expect(vp.visualStyleHardId).toBe('E9')
    expect(vp.visualStyleId).toBe('C2')
    expect(vp.isDefaultLighting).toBe(true)
  })
})
