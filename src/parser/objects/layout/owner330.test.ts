import { describe, expect, it } from 'vitest'
import { DxfParser } from '../../DxfParser.ts'

type Pair = [number, string | number]

const parseLayout = (body: Pair[]) => {
  const pairs: Pair[] = [
    [0, 'SECTION'],
    [2, 'OBJECTS'],
    [0, 'LAYOUT'],
    ...body,
    [0, 'ENDSEC'],
    [0, 'EOF'],
  ]
  const text = pairs.map(([c, v]) => `${c}\n${v}`).join('\n')
  return new DxfParser().parseSync(text).objects.byName.LAYOUT[0] as any
}

describe('LAYOUT 330 by position', () => {
  it('owner 330 and AcDbLayout 330 go to their own fields', () => {
    const layout = parseLayout([
      [5, '22'],
      [330, '1A'],
      [100, 'AcDbPlotSettings'],
      [1, ''],
      [100, 'AcDbLayout'],
      [1, 'Layout1'],
      [330, '1E'],
      [331, '20'],
    ])
    expect(layout.ownerObjectId).toBe('1A')
    expect(layout.paperSpaceTableId).toBe('1E')
    expect(layout.viewportId).toBe('20')
  })

  it('a single 330 inside AcDbLayout (dxflib/QCAD) is paperSpaceTableId', () => {
    const layout = parseLayout([
      [5, '22'],
      [100, 'AcDbPlotSettings'],
      [1, ''],
      [100, 'AcDbLayout'],
      [1, 'Layout1'],
      [330, '1E'],
    ])
    expect(layout.paperSpaceTableId).toBe('1E')
    expect(layout).not.toHaveProperty('ownerObjectId')
  })

  it('reads UCS, ucs ids and shade plot id', () => {
    const layout = parseLayout([
      [5, '22'],
      [330, '1A'],
      [100, 'AcDbPlotSettings'],
      [333, '5'],
      [100, 'AcDbLayout'],
      [13, 1], [23, 2], [33, 3],
      [16, 1], [26, 0], [36, 0],
      [17, 0], [27, 1], [37, 0],
      [76, 1],
      [330, '1E'],
      [345, '30'],
      [346, '31'],
    ])
    expect(layout.ucsOrigin).toEqual({ x: 1, y: 2, z: 3 })
    expect(layout.ucsXAxis).toEqual({ x: 1, y: 0, z: 0 })
    expect(layout.ucsYAxis).toEqual({ x: 0, y: 1, z: 0 })
    expect(layout.namedUcsId).toBe('30')
    expect(layout.orthographicUcsId).toBe('31')
    expect(layout.paperSpaceTableId).toBe('1E')
    expect(layout.shadePlotId).toBe('5')
  })
})
