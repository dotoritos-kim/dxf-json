import { describe, expect, it } from 'vitest'
import { DxfParser } from '../../DxfParser.ts'

type Pair = [number, string | number]

const parseEntities = (body: Pair[]) =>
  (
    new DxfParser().parseSync(
      [[0, 'SECTION'], [2, 'ENTITIES'], ...body, [0, 'ENDSEC'], [0, 'EOF']]
        .map(([c, v]) => `${c}\n${v}`)
        .join('\n') + '\n',
    ) as any
  ).entities as any[]

const hatch = (paths: Pair[]): Pair[] => [
  [0, 'HATCH'],
  [5, 'H1'],
  [100, 'AcDbEntity'],
  [8, '0'],
  [100, 'AcDbHatch'],
  [10, 0],
  [20, 0],
  [30, 0],
  [2, 'SOLID'],
  [70, 1],
  [71, 0],
  ...paths,
  [75, 0],
  [76, 1],
  [98, 1],
  [10, 7],
  [20, 8],
]

const LINE_EDGE: Pair[] = [
  [72, 1],
  [10, 0],
  [20, 0],
  [11, 1],
  [21, 1],
]
const lineEdge = { type: 1, start: { x: 0, y: 0 }, end: { x: 1, y: 1 } }

const expectRestOfHatch = (h: any) => {
  expect(h.elevationPoint).toEqual({ x: 0, y: 0, z: 0 })
  expect(h.offsetVector).toBeUndefined()
  expect(h.hatchStyle).toBe(0)
  expect(h.patternType).toBe(1)
  expect(h.numberOfSeedPoints).toBe(1)
  expect(h.seedPoints).toEqual([{ x: 7, y: 8 }])
}

describe('HATCH boundary edge type', () => {
  it('reads a known edge', () => {
    const [h] = parseEntities(
      hatch([[91, 1], [92, 1], [93, 1], ...LINE_EDGE, [97, 0]]),
    )
    expect(h.boundaryPaths[0].edges).toEqual([lineEdge])
    expectRestOfHatch(h)
  })

  it.each<[string, Pair[]]>([
    [
      'line-like data',
      [
        [10, 5],
        [20, 5],
        [11, 6],
        [21, 6],
      ],
    ],
    ['no data', []],
    [
      'spline-like data with its own 97',
      [
        [94, 3],
        [73, 0],
        [74, 0],
        [95, 1],
        [96, 1],
        [40, 0],
        [10, 5],
        [20, 5],
        [42, 1],
        [97, 1],
        [11, 6],
        [21, 6],
        [12, 1],
        [22, 0],
        [13, 1],
        [23, 0],
      ],
    ],
    [
      'spline-like data without fit data',
      [
        [10, 5],
        [20, 5],
        [97, 0],
      ],
    ],
  ])('skips only the unknown edge: %s', (_, data) => {
    const entities = parseEntities([
      ...hatch([
        [91, 2],
        [92, 1],
        [93, 3],
        ...LINE_EDGE,
        [72, 9],
        ...data,
        ...LINE_EDGE,
        [97, 1],
        [330, 'AA'],
        [92, 1],
        [93, 1],
        [72, 9],
        ...data,
        [97, 2],
        [330, 'BB'],
        [330, 'CC'],
      ]),
      [0, 'LINE'],
      [5, 'L1'],
      [8, '0'],
      [10, 0],
      [20, 0],
      [30, 0],
      [11, 1],
      [21, 1],
      [31, 0],
    ])
    expect(entities.map((e) => e.type)).toEqual(['HATCH', 'LINE'])
    const [h] = entities
    expect(h.boundaryPaths).toEqual([
      {
        boundaryPathTypeFlag: 1,
        numberOfEdges: 3,
        edges: [lineEdge, lineEdge],
        numberOfSourceBoundaryObjects: 1,
        sourceBoundaryObjects: ['AA'],
      },
      {
        boundaryPathTypeFlag: 1,
        numberOfEdges: 1,
        edges: [],
        numberOfSourceBoundaryObjects: 2,
        sourceBoundaryObjects: ['BB', 'CC'],
      },
    ])
    expectRestOfHatch(h)
  })

  it('keeps the source object count when it is 0', () => {
    const [h] = parseEntities(
      hatch([
        [91, 1],
        [92, 1],
        [93, 1],
        [72, 9],
        [10, 5],
        [20, 5],
        [97, 0],
      ]),
    )
    expect(h.boundaryPaths[0].numberOfSourceBoundaryObjects).toBe(0)
    expectRestOfHatch(h)
  })

  it('ends when the file is cut inside an unknown edge', () => {
    const dxf =
      '0\nSECTION\n2\nENTITIES\n0\nHATCH\n100\nAcDbHatch\n92\n1\n72\n9\n10\n5\n'
    const [h] = new DxfParser().parseSync(dxf).entities as any[]
    expect(h.boundaryPaths[0].edges).toEqual([])
  })

  it('keeps the HATCH groups after the paths when 75 and 76 are missing', () => {
    const [h] = parseEntities([
      [0, 'HATCH'],
      [100, 'AcDbHatch'],
      [91, 1],
      [92, 1],
      [93, 1],
      [72, 9],
      [10, 5],
      [20, 5],
      [97, 0],
      [52, 45],
      [41, 2],
      [77, 1],
      [47, 0.1],
      [210, 0],
      [220, 0],
      [230, -1],
    ])
    expect(h.boundaryPaths[0].numberOfSourceBoundaryObjects).toBe(0)
    expect(h).toMatchObject({
      patternAngle: 45,
      patternScale: 2,
      isDouble: true,
      pixelSize: 0.1,
      extrusionDirection: { x: 0, y: 0, z: -1 },
    })
  })

  it('keeps the source object count right before EOF', () => {
    const dxf =
      '0\nSECTION\n2\nENTITIES\n0\nHATCH\n100\nAcDbHatch\n92\n1\n72\n9\n10\n5\n20\n5\n97\n3\n0\nEOF\n'
    const [h] = new DxfParser().parseSync(dxf).entities as any[]
    expect(h.boundaryPaths[0].numberOfSourceBoundaryObjects).toBe(3)
  })
})
