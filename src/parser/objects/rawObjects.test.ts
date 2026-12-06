import { describe, expect, it } from 'vitest'
import { DxfParser } from '../DxfParser.ts'

type Pair = [number, string | number]

const toText = (pairs: Pair[]) =>
  pairs.map(([c, v]) => `${c}\n${v}`).join('\n') + '\n'

const parseObjects = (body: Pair[]) =>
  (
    new DxfParser().parseSync(
      toText([[0, 'SECTION'], [2, 'OBJECTS'], ...body, [0, 'ENDSEC'], [0, 'EOF']]),
    ) as any
  ).objects.byName

describe('OBJECTS without a dedicated parser before', () => {
  it('XRECORD appears in byName with data', () => {
    const byName = parseObjects([
      [0, 'XRECORD'],
      [5, '14EF'],
      [102, '{ACAD_REACTORS'],
      [330, 'B'],
      [102, '}'],
      [330, 'B'],
      [100, 'AcDbXrecord'],
      [280, 1],
      [300, 'ACD'],
      [40, 1.5],
      [330, 'C'],
    ])
    expect(byName.XRECORD).toHaveLength(1)
    expect(byName.XRECORD[0]).toMatchObject({
      name: 'XRECORD',
      handle: '14EF',
      ownerObjectId: 'B',
      subclassMarker: 'AcDbXrecord',
      cloneFlag: 1,
      extensions: { ACAD_REACTORS: [{ code: 330, value: 'B' }] },
      data: [
        { code: 300, value: 'ACD' },
        { code: 40, value: 1.5 },
        { code: 330, value: 'C' },
      ],
    })
  })

  it('XRECORD without 280 still keeps data', () => {
    const byName = parseObjects([
      [0, 'XRECORD'],
      [5, 'A1'],
      [330, 'B'],
      [100, 'AcDbXrecord'],
      [1, 'hello'],
      [70, 3],
    ])
    expect(byName.XRECORD[0].cloneFlag).toBeUndefined()
    expect(byName.XRECORD[0].data).toEqual([
      { code: 1, value: 'hello' },
      { code: 70, value: 3 },
    ])
  })

  it('SCALE', () => {
    const byName = parseObjects([
      [0, 'SCALE'],
      [5, '1F'],
      [330, '1E'],
      [100, 'AcDbScale'],
      [70, 0],
      [300, '1:100'],
      [140, 1],
      [141, 100],
      [290, 0],
    ])
    expect(byName.SCALE[0]).toEqual({
      name: 'SCALE',
      handle: '1F',
      ownerObjectId: '1E',
      subclassMarker: 'AcDbScale',
      flag: 0,
      scaleName: '1:100',
      paperUnits: 1,
      drawingUnits: 100,
      isUnitScale: false,
    })
  })

  it('DICTIONARYVAR', () => {
    const byName = parseObjects([
      [0, 'DICTIONARYVAR'],
      [5, '2A'],
      [330, '29'],
      [100, 'DictionaryVariables'],
      [280, 0],
      [1, '1:1'],
    ])
    expect(byName.DICTIONARYVAR[0]).toMatchObject({
      handle: '2A',
      ownerObjectId: '29',
      subclassMarker: 'DictionaryVariables',
      schemaNumber: 0,
      value: '1:1',
    })
  })

  it('WIPEOUTVARIABLES and RASTERVARIABLES', () => {
    const byName = parseObjects([
      [0, 'WIPEOUTVARIABLES'],
      [5, '30'],
      [330, '31'],
      [100, 'AcDbWipeoutVariables'],
      [70, 1],
      [0, 'RASTERVARIABLES'],
      [5, '32'],
      [330, '33'],
      [100, 'AcDbRasterVariables'],
      [90, 0],
      [70, 1],
      [71, 1],
      [72, 1],
    ])
    expect(byName.WIPEOUTVARIABLES[0]).toMatchObject({
      handle: '30',
      displayImageFrame: 1,
    })
    expect(byName.RASTERVARIABLES[0]).toMatchObject({
      handle: '32',
      classVersion: 0,
      displayImageFrame: 1,
      imageDisplayQuality: 1,
      units: 1,
    })
  })

  it('SORTENTSTABLE keeps handle and 331/5 pairs', () => {
    const byName = parseObjects([
      [0, 'SORTENTSTABLE'],
      [5, '40'],
      [102, '{ACAD_REACTORS'],
      [330, '41'],
      [102, '}'],
      [330, '41'],
      [100, 'AcDbSortentsTable'],
      [330, '1F'],
      [331, 'A0'],
      [5, 'B0'],
      [331, 'A1'],
      [5, 'B1'],
    ])
    expect(byName.SORTENTSTABLE[0]).toMatchObject({
      handle: '40',
      ownerObjectId: '41',
      blockRecordSoftId: '1F',
      entries: [
        { entityId: 'A0', sortHandle: 'B0' },
        { entityId: 'A1', sortHandle: 'B1' },
      ],
    })
  })

  it('ACDBDICTIONARYWDFLT keeps entries and default', () => {
    const byName = parseObjects([
      [0, 'ACDBDICTIONARYWDFLT'],
      [5, '50'],
      [330, 'C'],
      [100, 'AcDbDictionary'],
      [281, 1],
      [3, 'Normal'],
      [350, '51'],
      [100, 'AcDbDictionaryWithDefault'],
      [340, '51'],
    ])
    expect(byName.ACDBDICTIONARYWDFLT[0]).toMatchObject({
      handle: '50',
      subclassMarker: 'AcDbDictionary',
      entries: [{ name: 'Normal', objectSoftId: '51' }],
      defaultObjectHardId: '51',
    })
  })

  it('unknown object types keep common fields and other groups raw', () => {
    const byName = parseObjects([
      [0, 'VISUALSTYLE'],
      [5, '60'],
      [102, '{ACAD_XDICTIONARY'],
      [360, '61'],
      [102, '}'],
      [330, '62'],
      [100, 'AcDbVisualStyle'],
      [2, '2dWireframe'],
      [70, 4],
      [0, 'ACDBPLACEHOLDER'],
      [5, '63'],
      [330, '64'],
      [0, 'DICTIONARY'],
      [5, 'C'],
      [330, '0'],
      [100, 'AcDbDictionary'],
    ])
    expect(byName.VISUALSTYLE[0]).toEqual({
      name: 'VISUALSTYLE',
      handle: '60',
      ownerObjectId: '62',
      extensions: { ACAD_XDICTIONARY: [{ code: 360, value: '61' }] },
      groups: [
        { code: 100, value: 'AcDbVisualStyle' },
        { code: 2, value: '2dWireframe' },
        { code: 70, value: 4 },
      ],
    })
    expect(byName.ACDBPLACEHOLDER[0]).toEqual({
      name: 'ACDBPLACEHOLDER',
      handle: '63',
      ownerObjectId: '64',
    })
    expect(byName.DICTIONARY[0].handle).toBe('C')
  })
})
