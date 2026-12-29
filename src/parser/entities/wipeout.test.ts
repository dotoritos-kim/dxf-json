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

const WIPEOUT: Pair[] = [
  [0, 'WIPEOUT'],
  [5, 'W1'],
  [8, '0'],
  [100, 'AcDbEntity'],
  [100, 'AcDbWipeout'],
  [90, 0],
  [10, 1], [20, 2], [30, 0],
  [11, 3], [21, 0], [31, 0],
  [12, 0], [22, 3], [32, 0],
  [13, 1], [23, 1],
  [70, 7],
  [280, 1],
  [281, 50],
  [282, 50],
  [283, 0],
  [360, 'R1'],
  [71, 2],
  [91, 3],
  [14, -0.5], [24, -0.5],
  [14, 0.5], [24, -0.5],
  [14, 0], [24, 0.5],
  [290, 1],
  [0, 'LINE'],
  [5, 'L1'],
  [8, '0'],
  [10, 0], [20, 0], [30, 0],
  [11, 1], [21, 1], [31, 0],
]

describe('WIPEOUT', () => {
  it('reads all IMAGE-shared codes including 290 clipMode', () => {
    const [w, line] = parseEntities(WIPEOUT)
    expect(w.type).toBe('WIPEOUT')
    expect(w.clipMode).toBe(true)
    expect(w.boundaryType).toBe(2)
    expect(w.numberOfVertices).toBe(3)
    expect(w.boundary).toEqual([
      { x: -0.5, y: -0.5 },
      { x: 0.5, y: -0.5 },
      { x: 0, y: 0.5 },
    ])
    expect(w.imageDefReactorHardId).toBe('R1')
    expect(w.displayFlag).toBe(7)
    expect(w.isClipping).toBe(true)
    expect(w.position).toEqual({ x: 1, y: 2, z: 0 })
    expect(w.uDirection).toEqual({ x: 3, y: 0, z: 0 })
    expect(w.vDirection).toEqual({ x: 0, y: 3, z: 0 })
    expect(w.imageSize).toEqual({ x: 1, y: 1 })
    expect(line.type).toBe('LINE')
  })

  it('defaults contrast to 50 when 282 is absent', () => {
    const [w] = parseEntities(WIPEOUT.filter(([c]) => c !== 282))
    expect(w.contrast).toBe(50)
    // deprecated misspelled field, kept for compatibility
    expect(w.constrast).toBe(50)
  })

  it('keeps the 282 value over the default contrast', () => {
    const [w] = parseEntities(
      WIPEOUT.map(([c, v]): Pair => (c === 282 ? [c, 20] : [c, v])),
    )
    expect(w.contrast).toBe(20)
  })

  it('omits clipMode when 290 is absent', () => {
    const [w] = parseEntities(WIPEOUT.filter(([c]) => c !== 290))
    expect(w).not.toHaveProperty('clipMode')
  })
})
