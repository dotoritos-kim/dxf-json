import { describe, expect, it } from 'vitest'
import { DxfParser } from '../../DxfParser.ts'

type Pair = [number, string | number]

const toText = (pairs: Pair[]) =>
  pairs.map(([c, v]) => `${c}\n${v}`).join('\n') + '\n'

const parseLayers = (entries: Pair[]) =>
  (
    new DxfParser().parseSync(
      toText([
        [0, 'SECTION'],
        [2, 'TABLES'],
        [0, 'TABLE'],
        [2, 'LAYER'],
        [5, '2'],
        [70, 2],
        ...entries,
        [0, 'ENDTAB'],
        [0, 'ENDSEC'],
        [0, 'EOF'],
      ]),
    ) as any
  ).tables.LAYER.entries as any[]

const LAYER_HEAD: Pair[] = [
  [0, 'LAYER'],
  [5, '10'],
  [330, '2'],
  [100, 'AcDbSymbolTableRecord'],
  [100, 'AcDbLayerTableRecord'],
  [2, 'WALL'],
  [70, 0],
  [62, 1],
]

describe('LAYER table entry', () => {
  it('reads 420/430 and every group after them', () => {
    const [l, next] = parseLayers([
      ...LAYER_HEAD,
      [420, 16711680],
      [430, 'RAL$RAL 3000'],
      [6, 'DASHED'],
      [290, 0],
      [370, -3],
      [390, 'F'],
      [347, '3A'],
      [348, '0'],
      [0, 'LAYER'],
      [5, '11'],
      [2, 'NEXT'],
    ])
    expect(l).toMatchObject({
      handle: '10',
      ownerObjectId: '2',
      name: 'WALL',
      colorIndex: 1,
      trueColor: 16711680,
      colorName: 'RAL$RAL 3000',
      lineType: 'DASHED',
      isPlotting: false,
      lineweight: -3,
      plotStyleNameObjectId: 'F',
      materialObjectId: '3A',
      unknown348HardId: '0',
    })
    expect(next.name).toBe('NEXT')
  })

  it('reads 440 transparency written directly', () => {
    const [l] = parseLayers([...LAYER_HEAD, [440, 33554457], [6, 'CONTINUOUS']])
    expect(l.transparency).toBe(33554457)
    expect(l.lineType).toBe('CONTINUOUS')
  })

  it('keeps xdata (AcCmTransparency) raw without interpreting it', () => {
    const [l, next] = parseLayers([
      ...LAYER_HEAD,
      [6, 'CONTINUOUS'],
      [370, -3],
      [390, 'F'],
      [347, '3A'],
      [1001, 'AcCmTransparency'],
      [1071, 33554406],
      [0, 'LAYER'],
      [5, '11'],
      [2, 'NEXT'],
    ])
    expect(l.xdata).toEqual([
      { appName: 'AcCmTransparency', value: [33554406] },
    ])
    expect(l.transparency).toBeUndefined()
    expect(l.materialObjectId).toBe('3A')
    expect(next.name).toBe('NEXT')
  })

  it('omits new fields when absent', () => {
    const [l] = parseLayers([...LAYER_HEAD, [6, 'CONTINUOUS']])
    expect(l.trueColor).toBeUndefined()
    expect(l.colorName).toBeUndefined()
    expect(l.xdata).toBeUndefined()
  })
})
