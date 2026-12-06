import { describe, test, expect } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'
import { DxfArrayScanner } from '../../DxfArrayScanner.ts'
import { FaceEntityParser } from './parser.ts'
import { FaceEdgeInvisibility } from './consts.ts'
import { DxfParser } from '../../DxfParser.ts'

describe('3DFACE', () => {
  test('basic case', () => {
    const content = readFileSync(join(__dirname, './tc0.partial_dxf'), 'utf-8')
    const scanner = new DxfArrayScanner(content.split('\n'))
    const parser = new FaceEntityParser()

    let curr = scanner.next()
    const entity = parser.parseEntity(scanner, curr)

    expect(entity).toMatchObject({
      subclassMarker: 'AcDbFace',
      vertices: [
        {
          x: -10,
          y: -20,
          z: -30,
        },
        {
          x: -11,
          y: -21,
          z: -31,
        },
        {
          x: -12,
          y: -22,
          z: -32,
        },
        {
          x: -13,
          y: -23,
          z: -33,
        },
      ],
    })
  })

  test('permutated vertices case', () => {
    const content = readFileSync(join(__dirname, './tc1.partial_dxf'), 'utf-8')
    const scanner = new DxfArrayScanner(content.split('\n'))
    const parser = new FaceEntityParser()

    let curr = scanner.next()
    const entity = parser.parseEntity(scanner, curr)

    expect(entity).toMatchObject({
      subclassMarker: 'AcDbFace',
      vertices: [
        {
          x: -10,
          y: -20,
          z: -30,
        },
        {
          x: -11,
          y: -21,
          z: -31,
        },
        {
          x: -12,
          y: -22,
          z: -32,
        },
        {
          x: -13,
          y: -23,
          z: -33,
        },
      ],
    })
  })
})

describe('3DFACE invisible edge flags (group 70)', () => {
  type Pair = [number, string | number]

  const face = (extra: Pair[], handle = 'F1'): Pair[] => [
    [0, '3DFACE'],
    [5, handle],
    [100, 'AcDbEntity'],
    [8, '0'],
    [100, 'AcDbFace'],
    [10, 0],
    [20, 0],
    [30, 0],
    [11, 1],
    [21, 0],
    [31, 0],
    [12, 1],
    [22, 1],
    [32, 0],
    [13, 0],
    [23, 1],
    [33, 0],
    ...extra,
  ]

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

  test('reads 70 as the raw integer', () => {
    const [entity, next] = parseEntities([
      ...face([[70, 5]]),
      ...face([[70, 15]], 'F2'),
    ])
    expect(entity.invisibleEdges).toBe(5)
    expect(entity.invisibleEdges & FaceEdgeInvisibility.First).toBe(1)
    expect(entity.invisibleEdges & FaceEdgeInvisibility.Second).toBe(0)
    expect(entity.invisibleEdges & FaceEdgeInvisibility.Third).toBe(4)
    expect(entity.invisibleEdges & FaceEdgeInvisibility.Fourth).toBe(0)
    expect(next.handle).toBe('F2')
    expect(next.invisibleEdges).toBe(15)
  })

  test('0 is kept, a missing 70 leaves the field absent', () => {
    const [zero, missing] = parseEntities([
      ...face([[70, 0]]),
      ...face([], 'F2'),
    ])
    expect(zero.invisibleEdges).toBe(0)
    expect(missing).not.toHaveProperty('invisibleEdges')
    expect(missing.vertices).toHaveLength(4)
  })

  test('70 before the vertices does not disturb them', () => {
    const [entity] = parseEntities([
      [0, '3DFACE'],
      [5, 'F1'],
      [100, 'AcDbEntity'],
      [8, '0'],
      [100, 'AcDbFace'],
      [70, 8],
      [10, 1],
      [20, 2],
      [30, 3],
      [11, 4],
      [21, 5],
      [31, 6],
      [12, 7],
      [22, 8],
      [32, 9],
      [13, 10],
      [23, 11],
      [33, 12],
    ])
    expect(entity.invisibleEdges).toBe(8)
    expect(entity.vertices).toEqual([
      { x: 1, y: 2, z: 3 },
      { x: 4, y: 5, z: 6 },
      { x: 7, y: 8, z: 9 },
      { x: 10, y: 11, z: 12 },
    ])
  })

  test('FaceEntityParser keeps existing fields when 70 is present', () => {
    const content = readFileSync(join(__dirname, './tc0.partial_dxf'), 'utf-8')
    const lines = content.split('\n')
    // insert "70 / 3" right before the trailing "0 / EOF"
    const eof = lines.findIndex(
      (l, i) => l.trim() === '0' && lines[i + 1]?.trim() === 'EOF',
    )
    lines.splice(eof, 0, ' 70', '3')
    const scanner = new DxfArrayScanner(lines)
    const entity = new FaceEntityParser().parseEntity(scanner, scanner.next())
    expect(entity.invisibleEdges).toBe(3)
    expect(entity.subclassMarker).toBe('AcDbFace')
    expect(entity.vertices).toHaveLength(4)
    expect(entity.vertices[3]).toEqual({ x: -13, y: -23, z: -33 })
  })
})
