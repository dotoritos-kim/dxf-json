import { describe, expect, it } from 'vitest'
import { DxfParser } from './DxfParser.ts'

type Pair = [number, string | number]

const toText = (pairs: Pair[]) =>
  pairs.map(([c, v]) => `${c}\n${v}`).join('\n') + '\n'

const section = (name: string, body: Pair[]): Pair[] => [
  [0, 'SECTION'],
  [2, name],
  ...body,
  [0, 'ENDSEC'],
]

const parse = (pairs: Pair[]) =>
  new DxfParser().parseSync(toText([...pairs, [0, 'EOF']])) as any

const parseEntities = (body: Pair[]) =>
  parse(section('ENTITIES', body)).entities as any[]

const table = (name: string, entries: Pair[]): Pair[] => [
  [0, 'TABLE'],
  [2, name],
  [5, '1'],
  [70, 1],
  ...entries,
  [0, 'ENDTAB'],
]

const NEXT_LINE: Pair[] = [
  [0, 'LINE'],
  [5, 'L2'],
  [8, 'NEXT'],
  [10, 0],
  [20, 0],
  [30, 0],
  [11, 1],
  [21, 1],
  [31, 0],
]

describe('records are parsed up to the next group code 0', () => {
  it('LINE: groups after an unknown code are kept', () => {
    const [line, next] = parseEntities([
      [0, 'LINE'],
      [5, 'L1'],
      [100, 'AcDbEntity'],
      [8, 'A'],
      [100, 'AcDbLine'],
      [10, 1],
      [20, 2],
      [30, 3],
      [999, 'unknown'],
      [39, 5],
      [11, 4],
      [21, 5],
      [31, 6],
      ...NEXT_LINE,
    ])
    expect(line.thickness).toBe(5)
    expect(line.endPoint).toEqual({ x: 4, y: 5, z: 6 })
    expect(next).toMatchObject({ type: 'LINE', handle: 'L2', layer: 'NEXT' })
  })

  it('LINE: a repeated non-multiple code keeps its first value', () => {
    const [line] = parseEntities([
      [0, 'LINE'],
      [5, 'L1'],
      [8, 'FIRST'],
      [8, 'SECOND'],
      [62, 3],
      ...NEXT_LINE,
    ])
    expect(line.layer).toBe('FIRST')
    expect(line.colorIndex).toBe(3)
  })

  it('DIMENSION: groups after an unknown code are kept', () => {
    const [dim, next] = parseEntities([
      [0, 'DIMENSION'],
      [5, 'D1'],
      [100, 'AcDbEntity'],
      [8, '0'],
      [100, 'AcDbDimension'],
      [2, '*D1'],
      [10, 1],
      [20, 2],
      [30, 0],
      [70, 1],
      [1234, 'unknown'],
      [42, 12.5],
      [3, 'STD'],
      [100, 'AcDbAlignedDimension'],
      [13, 1],
      [23, 1],
      [33, 0],
      [14, 2],
      [24, 2],
      [34, 0],
      ...NEXT_LINE,
    ])
    expect(dim.measurement).toBe(12.5)
    expect(dim.styleName).toBe('STD')
    expect(dim.subDefinitionPoint1).toEqual({ x: 1, y: 1, z: 0 })
    expect(next.handle).toBe('L2')
  })

  it('LAYER: groups after an unknown code are kept', () => {
    const dxf = parse(
      section('TABLES', [
        ...table('LAYER', [
          [0, 'LAYER'],
          [5, '10'],
          [100, 'AcDbSymbolTableRecord'],
          [100, 'AcDbLayerTableRecord'],
          [2, 'L1'],
          [70, 0],
          [9999, 'unknown'],
          [62, 5],
          [6, 'DASHED'],
          [370, 25],
          [0, 'LAYER'],
          [5, '11'],
          [2, 'L2'],
        ]),
      ]),
    )
    const [l1, l2] = dxf.tables.LAYER.entries
    expect(l1).toMatchObject({
      name: 'L1',
      colorIndex: 5,
      lineType: 'DASHED',
      lineweight: 25,
    })
    expect(l2.name).toBe('L2')
  })

  it('VPORT: groups after an unknown code are kept', () => {
    const dxf = parse(
      section('TABLES', [
        ...table('VPORT', [
          [0, 'VPORT'],
          [5, '20'],
          [2, '*ACTIVE'],
          [70, 0],
          [9999, 'unknown'],
          [12, 10],
          [22, 20],
          [40, 300],
          [41, 1.5],
        ]),
      ]),
    )
    const [vp] = dxf.tables.VPORT.entries
    expect(vp.center).toMatchObject({ x: 10, y: 20 })
    expect(vp.viewHeight).toBe(300)
    expect(vp.aspectRatio).toBe(1.5)
  })

  it('DIMSTYLE: a repeated 271 keeps the first value and later groups survive', () => {
    const dxf = parse(
      section('TABLES', [
        ...table('DIMSTYLE', [
          [0, 'DIMSTYLE'],
          [105, '30'],
          [2, 'STD'],
          [70, 0],
          [271, 2],
          [271, 4],
          [272, 3],
          [140, 2.5],
        ]),
      ]),
    )
    const [ds] = dxf.tables.DIMSTYLE.entries
    expect(ds.DIMDEC).toBe(2)
    expect(ds.DIMTDEC).toBe(3)
    expect(ds.DIMTXT).toBe(2.5)
  })

  it('LAYOUT: groups after an unknown code are kept', () => {
    const dxf = parse(
      section('OBJECTS', [
        [0, 'LAYOUT'],
        [5, '40'],
        [100, 'AcDbPlotSettings'],
        [1, ''],
        [100, 'AcDbLayout'],
        [1, 'Layout1'],
        [77777, 'unknown'],
        [71, 2],
        [0, 'LAYOUT'],
        [5, '41'],
        [100, 'AcDbPlotSettings'],
        [1, ''],
        [100, 'AcDbLayout'],
        [1, 'Layout2'],
      ]),
    )
    const layouts = dxf.objects.byName.LAYOUT
    expect(layouts.map((l: any) => l.layoutName)).toEqual([
      'Layout1',
      'Layout2',
    ])
    expect(layouts[0].tabOrder).toBe(2)
  })

  it('ACAD_PROXY_ENTITY: groups after an unknown code are kept', () => {
    const [proxy, next] = parseEntities([
      [0, 'ACAD_PROXY_ENTITY'],
      [5, 'P1'],
      [100, 'AcDbEntity'],
      [9999, 'unknown'],
      [8, 'PROXY'],
      [100, 'AcDbProxyEntity'],
      [90, 498],
      ...NEXT_LINE,
    ])
    expect(proxy.layer).toBe('PROXY')
    expect(proxy.proxyEntityClassId).toBe(498)
    expect(next.handle).toBe('L2')
  })

  it('ATTDEF: groups of a "101 Embedded Object" are not read as ATTDEF fields', () => {
    const [attdef, next] = parseEntities([
      [0, 'ATTDEF'],
      [5, 'A1'],
      [100, 'AcDbEntity'],
      [8, '0'],
      [100, 'AcDbText'],
      [10, 1],
      [20, 2],
      [30, 0],
      [40, 3.5],
      [1, ''],
      [100, 'AcDbAttributeDefinition'],
      [280, 0],
      [3, 'PROMPT'],
      [2, 'TAG'],
      [70, 0],
      [74, 2],
      [280, 0],
      [71, 4],
      [72, 0],
      [101, 'Embedded Object'],
      [10, 1],
      [20, 2],
      [30, 0],
      [41, 59],
      [72, 5],
      [1, 'embedded'],
      ...NEXT_LINE,
    ])
    expect(attdef.tag).toBe('TAG')
    expect(attdef.valign).toBe(2)
    expect(attdef.xScale).toBe(1)
    expect(next.handle).toBe('L2')
  })

  it('3DSOLID: data keeps its old value, dataLines has every line', () => {
    const [solid, next] = parseEntities([
      [0, '3DSOLID'],
      [5, 'S1'],
      [100, 'AcDbEntity'],
      [8, '0'],
      [100, 'AcDbModelerGeometry'],
      [70, 1],
      [1, 'line1'],
      [1, 'line2'],
      [3, '+cont'],
      [1, 'line3'],
      [100, 'AcDb3dSolid'],
      [350, 'H1'],
      ...NEXT_LINE,
    ])
    expect(solid.data).toBe('line1')
    expect(solid.dataLines).toEqual(['line1', 'line2+cont', 'line3'])
    expect(solid.historyObjectSoftId).toBe('H1')
    expect(next.handle).toBe('L2')
  })
})

describe('nested sub-parsers keep their boundaries', () => {
  it('xdata and 102 groups are still collected and the record continues', () => {
    const [line, next] = parseEntities([
      [0, 'LINE'],
      [5, 'L1'],
      [102, '{ACAD_REACTORS'],
      [330, 'R1'],
      [102, '}'],
      [330, '1F'],
      [100, 'AcDbEntity'],
      [8, 'A'],
      [100, 'AcDbLine'],
      [10, 0],
      [20, 0],
      [30, 0],
      [11, 1],
      [21, 1],
      [31, 0],
      [1001, 'APP'],
      [1000, 'hello'],
      [1070, 3],
      ...NEXT_LINE,
    ])
    expect(line.ownerBlockRecordSoftId).toBe('1F')
    expect(line.layer).toBe('A')
    expect(line.xdata).toEqual([{ appName: 'APP', value: ['hello', 3] }])
    expect(next.handle).toBe('L2')
  })

  it('MULTILEADER CONTEXT_DATA is still parsed as a nested block', () => {
    const [ml, next] = parseEntities([
      [0, 'MULTILEADER'],
      [5, 'M1'],
      [100, 'AcDbEntity'],
      [8, '0'],
      [100, 'AcDbMLeader'],
      [270, 2],
      [300, 'CONTEXT_DATA{'],
      [40, 1],
      [10, 1],
      [20, 2],
      [30, 0],
      [41, 4],
      [290, 1],
      [304, 'Hello'],
      [302, 'LEADER{'],
      [10, 5],
      [20, 6],
      [30, 0],
      [304, 'LEADER_LINE{'],
      [10, 7],
      [20, 8],
      [30, 0],
      [305, '}'],
      [303, '}'],
      [301, '}'],
      [340, 'STYLE'],
      [9999, 'unknown'],
      [90, 123],
      ...NEXT_LINE,
    ])
    expect(ml.contentBasePosition).toEqual({ x: 1, y: 2, z: 0 })
    expect(ml.textHeight).toBe(4)
    expect(ml.textContent).toBe('Hello')
    expect(ml.leaderSections).toHaveLength(1)
    expect(ml.leaderStyleId).toBe('STYLE')
    expect(ml.propertyOverrideFlag).toBe(123)
    expect(next.handle).toBe('L2')
  })
})

describe('unknown subclass is skipped as a whole', () => {
  it('groups of a custom subclass do not overwrite fields of earlier subclasses', () => {
    const [line] = parseEntities([
      [0, 'LINE'], [5, '1A'], [100, 'AcDbEntity'], [8, '0'],
      [100, 'AcDbLine'], [10, 0], [20, 0], [30, 0], [11, 1], [21, 1], [31, 0],
      [100, 'AcDbCustomExt'], [62, 5], [39, 7], [210, 0], [220, 1], [230, 0],
    ])
    expect(line.startPoint).toEqual({ x: 0, y: 0, z: 0 })
    expect(line.endPoint).toEqual({ x: 1, y: 1, z: 0 })
    expect(line.colorIndex).toBeUndefined()
    expect(line.thickness ?? 0).toBe(0)
    expect(line.extrusionDirection ?? { x: 0, y: 0, z: 1 }).toEqual({ x: 0, y: 0, z: 1 })
  })

  it('xdata after a custom subclass is still read', () => {
    const [line] = parseEntities([
      [0, 'LINE'], [5, '1B'], [100, 'AcDbEntity'], [8, '0'],
      [100, 'AcDbLine'], [10, 0], [20, 0], [30, 0], [11, 1], [21, 1], [31, 0],
      [100, 'AcDbCustomExt'], [39, 7],
      [1001, 'APP'], [1000, 'hello'],
    ])
    expect(line.thickness ?? 0).toBe(0)
    expect(line.xdata?.[0]?.appName).toBe('APP')
  })

  it('groups of an unknown DIMENSION subtype do not go into common DIMENSION fields', () => {
    const [dim] = parseEntities([
      [0, 'DIMENSION'], [5, '1C'], [100, 'AcDbEntity'], [8, '0'],
      [100, 'AcDbDimension'], [2, '*D1'], [10, 1], [20, 2], [30, 0],
      [11, 3], [21, 4], [31, 0], [70, 32], [3, 'Standard'],
      [100, 'AcDbFutureDimension'], [53, 99], [210, 0], [220, 1], [230, 0],
    ])
    expect(dim.definitionPoint).toEqual({ x: 1, y: 2, z: 0 })
    expect(dim.styleName).toBe('Standard')
    expect(dim.textRotation).toBeUndefined()
    expect(dim.extrusionDirection ?? { x: 0, y: 0, z: 1 }).toEqual({ x: 0, y: 0, z: 1 })
  })
})
