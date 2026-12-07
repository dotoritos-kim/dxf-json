import { describe, expect, it } from 'vitest'
import { DxfParser } from './DxfParser.ts'

const parse = (slashed: string) =>
  new DxfParser().parseSync(slashed.split('/').join('\n') + '\n') as any

describe('XRECORD data beyond codes 1-369', () => {
  it('keeps 420 groups of layer override XRECORDs and reads to the end', () => {
    const d = parse(
      '0/SECTION/2/OBJECTS/0/XRECORD/5/2FC/330/2FB/100/AcDbXrecord/280/1/' +
        '102/{ADSK_LYR_COLOR_OVERRIDE/335/2F0/420/-1023410173/102/}/' +
        '102/{ADSK_LYR_COLOR_OVERRIDE/335/2F8/420/-1023410170/102/}/' +
        '1001/APP/1000/x/0/ENDSEC/0/EOF',
    )
    const x = d.objects.byName.XRECORD[0]
    expect(x.data).toEqual([
      { code: 102, value: '{ADSK_LYR_COLOR_OVERRIDE' },
      { code: 335, value: '2F0' },
      { code: 420, value: -1023410173 },
      { code: 102, value: '}' },
      { code: 102, value: '{ADSK_LYR_COLOR_OVERRIDE' },
      { code: 335, value: '2F8' },
      { code: 420, value: -1023410170 },
      { code: 102, value: '}' },
    ])
    expect(x.xdata).toEqual([{ appName: 'APP', value: ['x'] }])
  })
})

describe('xdata on objects and table entries', () => {
  it('LAYOUT keeps ACAD_PSEXT / AcadAnnoAV xdata', () => {
    const d = parse(
      '0/SECTION/2/OBJECTS/0/LAYOUT/5/LA1/330/1A/100/AcDbPlotSettings/1//' +
        '100/AcDbLayout/1/L1/70/1/71/1/330/D6/' +
        '1001/ACAD_PSEXT/1000/None/1001/AcadAnnoAV/1070/1/0/ENDSEC/0/EOF',
    )
    const l = d.objects.byName.LAYOUT[0]
    expect(l.paperSpaceTableId).toBe('D6')
    expect(l.xdata).toEqual([
      { appName: 'ACAD_PSEXT', value: ['None'] },
      { appName: 'AcadAnnoAV', value: [1] },
    ])
  })

  it('BLOCK_RECORD keeps xdata', () => {
    const d = parse(
      '0/SECTION/2/TABLES/0/TABLE/2/BLOCK_RECORD/5/1/70/1/0/BLOCK_RECORD/5/1F/' +
        '100/AcDbSymbolTableRecord/100/AcDbBlockTableRecord/2/*Model_Space/340/22/' +
        '1001/ACAD/1000/DesignCenter Data/0/ENDTAB/0/ENDSEC/0/EOF',
    )
    expect(d.tables.BLOCK_RECORD.entries[0].xdata).toEqual([
      { appName: 'ACAD', value: ['DesignCenter Data'] },
    ])
  })
})

describe('objects without a dedicated parser keep raw groups', () => {
  it('ACDB_TEXTOBJECTCONTEXTDATA_CLASS', () => {
    const d = parse(
      '0/SECTION/2/OBJECTS/0/ACDB_TEXTOBJECTCONTEXTDATA_CLASS/5/3A0/' +
        '102/{ACAD_REACTORS/330/39F/102/}/330/39F/100/AcDbObjectContextData/70/4/290/1/' +
        '100/AcDbAnnotScaleObjectContextData/340/2B5/70/0/50/0/10/1/20/2/' +
        '1001/AcadAnno/1070/1/0/ENDSEC/0/EOF',
    )
    const o = d.objects.byName.ACDB_TEXTOBJECTCONTEXTDATA_CLASS[0]
    expect(o.handle).toBe('3A0')
    expect(o.ownerObjectId).toBe('39F')
    expect(o.groups).toEqual([
      { code: 100, value: 'AcDbObjectContextData' },
      { code: 70, value: 4 },
      { code: 290, value: true },
      { code: 100, value: 'AcDbAnnotScaleObjectContextData' },
      { code: 340, value: '2B5' },
      { code: 70, value: 0 },
      { code: 50, value: 0 },
      { code: 10, value: 1 },
      { code: 20, value: 2 },
    ])
    expect(o.xdata).toEqual([{ appName: 'AcadAnno', value: [1] }])
  })

  it('objects with a dedicated parser get no groups field', () => {
    const d = parse(
      '0/SECTION/2/OBJECTS/0/DICTIONARY/5/C/330/0/100/AcDbDictionary/281/1/3/K/350/D/0/ENDSEC/0/EOF',
    )
    const dict = d.objects.byName.DICTIONARY[0]
    expect(dict.groups).toBeUndefined()
    expect(dict.entries).toEqual([{ name: 'K', objectSoftId: 'D' }])
  })
})

describe('VERTEX tells written widths from defaults', () => {
  it('hasStartWidth / hasEndWidth only when 40 / 41 were written', () => {
    const d = parse(
      '0/SECTION/2/ENTITIES/0/POLYLINE/5/A1/8/0/66/1/40/2/41/3/' +
        '0/VERTEX/5/A2/8/0/10/0/20/0/30/0/' +
        '0/VERTEX/5/A3/8/0/10/5/20/0/30/0/40/0/' +
        '0/SEQEND/5/A4/8/0/0/ENDSEC/0/EOF',
    )
    const [v1, v2] = d.entities[0].vertices
    expect([v1.startWidth, v1.endWidth]).toEqual([0, 0])
    expect(v1.hasStartWidth).toBeUndefined()
    expect(v1.hasEndWidth).toBeUndefined()
    expect(v2.startWidth).toBe(0)
    expect(v2.hasStartWidth).toBe(true)
    expect(v2.hasEndWidth).toBeUndefined()
  })
})

describe('MULTILEADER LEADER_LINE overrides', () => {
  it('reads 170/92/340/171/40/341/93 inside LEADER_LINE{', () => {
    const d = parse(
      '0/SECTION/2/ENTITIES/0/MULTILEADER/5/M1/100/AcDbEntity/8/0/100/AcDbMLeader/270/2/' +
        '300/CONTEXT_DATA{/40/1/10/5/20/5/30/0/41/2.5/140/1/145/1/290/0/296/0/' +
        '302/LEADER{/290/1/291/1/10/5/20/5/30/0/11/1/21/0/31/0/90/0/40/1/' +
        '304/LEADER_LINE{/10/0/20/0/30/0/10/4/20/4/30/0/91/0/' +
        '170/1/92/-1056964608/340/LT1/171/-2/40/0.5/341/AH1/93/7/305/}/' +
        '271/0/303/}/301/}/340/MS/0/ENDSEC/0/EOF',
    )
    const line = d.entities[0].contextData?.leaders?.[0]?.leaderLines?.[0] ??
      d.entities[0].leaderSections?.[0]?.leaderLines?.[0]
    expect(line).toMatchObject({
      vertices: [{ x: 0, y: 0, z: 0 }, { x: 4, y: 4, z: 0 }],
      leaderLineIndex: 0,
      leaderLineType: 1,
      leaderLineColor: -1056964608,
      leaderLineTypeId: 'LT1',
      leaderLineWeight: -2,
      arrowheadSize: 0.5,
      arrowheadId: 'AH1',
      propertyOverrideFlag: 7,
    })
  })
})

describe('OLE2FRAME 73', () => {
  it('reads oleQuality', () => {
    const d = parse(
      '0/SECTION/2/ENTITIES/0/OLE2FRAME/5/B2/100/AcDbEntity/8/0/100/AcDbOle2Frame/' +
        '70/2/3/X/10/1/20/2/30/0/11/3/21/0/31/0/71/2/72/0/73/2/90/4/310/0A0B0C0D/1/OLE/0/ENDSEC/0/EOF',
    )
    expect(d.entities[0].oleQuality).toBe(2)
    expect(d.entities[0].tileMode).toBe(0)
  })
})

describe('DIMENSION 52 in the common group', () => {
  it('reads obliqueAngle from AcDbDimension', () => {
    const d = parse(
      '0/SECTION/2/ENTITIES/0/DIMENSION/5/D1/100/AcDbEntity/8/0/100/AcDbDimension/2/*D1/' +
        '10/1/20/2/30/0/11/3/21/4/31/0/70/0/52/30/3/Standard/0/ENDSEC/0/EOF',
    )
    expect(d.entities[0].obliqueAngle).toBe(30)
  })

  it('AcDbAlignedDimension value is kept when both groups have 52', () => {
    const d = parse(
      '0/SECTION/2/ENTITIES/0/DIMENSION/5/D2/100/AcDbEntity/8/0/100/AcDbDimension/2/*D2/' +
        '10/1/20/2/30/0/11/3/21/4/31/0/70/0/52/30/3/Standard/' +
        '100/AcDbAlignedDimension/13/0/23/0/33/0/14/10/24/0/34/0/52/45/0/ENDSEC/0/EOF',
    )
    expect(d.entities[0].obliqueAngle).toBe(45)
  })
})

describe('VIEWPORT 341', () => {
  it('keeps 341 frozen layer handles raw in frozenLayerHardIds', () => {
    const d = parse(
      '0/SECTION/2/ENTITIES/0/VIEWPORT/5/V1/100/AcDbEntity/67/1/8/0/100/AcDbViewport/' +
        '10/5/20/5/30/0/40/10/41/8/68/2/69/2/72/1000/341/C1/341/C2/90/65536/340/B2/0/ENDSEC/0/EOF',
    )
    const vp = d.entities[0]
    expect(vp.frozenLayerHardIds).toEqual(['C1', 'C2'])
    expect(vp.frozenLayerIds).toBeUndefined()
    expect(vp.statusBitFlags).toBe(65536)
    expect(vp.clippingBoundaryId).toBe('B2')
  })
})

describe('DIMENSION 52 before AcDbAlignedDimension (cadview repro)', () => {
  it('reads obliqueAngle -90', () => {
    const d = parse(
      '0/SECTION/2/ENTITIES/0/DIMENSION/5/D1/100/AcDbEntity/8/0/100/AcDbDimension/2/*D1/' +
        '10/1/20/2/30/0/11/3/21/4/31/0/70/32/42/10/52/-90.0/3/STD/' +
        '100/AcDbAlignedDimension/13/0/23/0/33/0/14/10/24/0/34/0/50/0/0/ENDSEC/0/EOF',
    )
    expect(d.entities[0].obliqueAngle).toBe(-90)
    expect(d.entities[0].styleName).toBe('STD')
  })
})

describe('MULTILEADER groups that were skipped', () => {
  it('reads context 174-177/272/273, leader 271 and entity 45/295', () => {
    const d = parse(
      '0/SECTION/2/ENTITIES/0/MULTILEADER/5/M2/100/AcDbEntity/8/0/100/AcDbMLeader/270/2/' +
        '300/CONTEXT_DATA{/40/1/10/5/20/5/30/0/41/2.5/140/1/145/1/' +
        '174/1/175/2/176/0/177/3/290/0/296/0/' +
        '110/0/120/0/130/0/111/1/121/0/131/0/112/0/122/1/132/0/297/0/' +
        '302/LEADER{/290/1/291/1/10/5/20/5/30/0/11/1/21/0/31/0/90/0/40/1/' +
        '304/LEADER_LINE{/10/0/20/0/30/0/91/0/305/}/271/1/303/}/' +
        '272/9/273/8/301/}/' +
        '340/MS/90/0/170/1/45/2.5/271/0/272/9/273/9/295/0/0/ENDSEC/0/EOF',
    )
    const e = d.entities[0]
    expect(e).toMatchObject({
      contextTextLeftAttachment: 1,
      contextTextRightAttachment: 2,
      contextTextAlignmentType: 0,
      contextTextAttachmentType: 3,
      contextTextBottomAttachment: 9,
      contextTextTopAttachment: 8,
      scaleFactor: 2.5,
      extendLeaderToText: false,
      textAttachmentDirection: 0,
      planeYAxisDirection: { x: 0, y: 1, z: 0 },
    })
    expect(e.leaderSections[0].attachmentDirection).toBe(1)
  })
})

describe('MULTILEADER CONTEXT_DATA kept apart from entity-level fields', () => {
  const text =
    '0/SECTION/2/ENTITIES/0/MULTILEADER/5/A1/100/AcDbEntity/8/0/100/AcDbMLeader/270/2/' +
    '300/CONTEXT_DATA{/40/1/10/0/20/0/30/0/41/2.5/140/3.5/145/1/290/1/' +
    '304/TXT/11/0/21/0/31/1/340/C1/12/0/22/0/32/0/13/1/23/0/33/0/42/0/43/0/44/7.7/45/1/' +
    '170/1/90/-1023410174/171/1/172/5/91/-1073741824/141/0/92/0/291/0/292/0/' +
    '302/LEADER{/290/1/291/1/10/5/20/5/30/0/11/1/21/0/31/0/90/0/40/2/' +
    '304/LEADER_LINE{/10/0/20/0/30/0/91/0/305/}/271/0/303/}/301/}/' +
    '340/S1/90/0/170/1/42/9.9/343/C2/92/-1023410177/0/ENDSEC/0/EOF'

  it('contextData has the context values under their own names', () => {
    const m = parse(text).entities[0]
    expect(m.contextData).toMatchObject({
      textHeight: 2.5,
      textDefinedHeight: 7.7,
      textColor: -1023410174,
      arrowheadSize: 3.5,
      textStyleId: 'C1',
      textContent: 'TXT',
      textBackgroundTransparency: 0,
    })
    expect(m.contextData.leaderSections).toBe(m.leaderSections)
    expect(m.leaderSections).toHaveLength(1)
  })

  it('entity-level 92 is the text color, not proxyByte', () => {
    const m = parse(text).entities[0]
    expect(m.textColor).toBe(-1023410177)
    expect(m.proxyByte).toBeUndefined()
    expect(m.arrowheadSize).toBe(9.9)
    expect(m.textStyleId).toBe('C2')
  })

  it('92 in AcDbEntity is still proxyByte', () => {
    const m = parse(
      '0/SECTION/2/ENTITIES/0/MULTILEADER/5/A2/100/AcDbEntity/8/0/92/16/310/00/100/AcDbMLeader/270/2/0/ENDSEC/0/EOF',
    ).entities[0]
    expect(m.proxyByte).toBe(16)
    expect(m.textColor).toBeUndefined()
  })

  it('a repeated context code keeps its first value in contextData', () => {
    const m = parse(
      '0/SECTION/2/ENTITIES/0/MULTILEADER/5/A3/100/AcDbEntity/8/0/100/AcDbMLeader/270/2/' +
        '300/CONTEXT_DATA{/40/1/41/2.5/41/9/301/}/0/ENDSEC/0/EOF',
    ).entities[0]
    expect(m.contextData.textHeight).toBe(2.5)
  })
})

describe('multiline ATTDEF / ATTRIB: MTEXT after 101 Embedded Object', () => {
  const body = (type: string, sub: string) =>
    `0/${type}/5/2C3/330/2C0/100/AcDbEntity/8/0/100/AcDbText/10/-5.0/20/-12.5/30/0.0/40/2.5/1//` +
    `11/-5.0/21/-10.0/31/0.0/100/${sub}/280/0/3/MLA/2/MLA/70/0/74/3/280/1/71/4/72/0/` +
    '11/-5.0/21/-10.0/31/0.0/101/Embedded Object/10/-5.0/20/-10.0/30/0.0/40/2.5/41/20.0/46/0.0/' +
    '71/1/72/5/1/LINE ONE\PLINE TWO/73/1/44/1.0/50/0.5/11/1/21/0/31/0'

  it('ATTDEF keeps the embedded MTEXT in embeddedMText', () => {
    const d = parse(
      `0/SECTION/2/ENTITIES/${body('ATTDEF', 'AcDbAttributeDefinition')}/0/LINE/5/L9/8/0/10/0/20/0/11/1/21/1/0/ENDSEC/0/EOF`,
    )
    const a = d.entities[0]
    expect(a.embeddedMText).toMatchObject({
      insertionPoint: { x: -5, y: -10, z: 0 },
      height: 2.5,
      width: 20,
      attachmentPoint: 1,
      drawingDirection: 5,
      text: 'LINE ONE\PLINE TWO',
      lineSpacingStyle: 1,
      lineSpacing: 1,
      rotation: 0.5,
      direction: { x: 1, y: 0, z: 0 },
    })
    // the attribute's own fields are not replaced by the embedded groups
    expect(a.startPoint).toEqual({ x: -5, y: -12.5, z: 0 })
    expect(a.textHeight).toBe(2.5)
    expect(a.tag).toBe('MLA')
    expect(d.entities.map((e: any) => e.type)).toEqual(['ATTDEF', 'LINE'])
  })

  it('ATTRIB after INSERT keeps the embedded MTEXT', () => {
    const d = parse(
      '0/SECTION/2/ENTITIES/0/INSERT/5/I1/8/0/66/1/2/B/10/0/20/0/30/0/' +
        `${body('ATTRIB', 'AcDbAttribute')}/0/SEQEND/5/S1/8/0/0/ENDSEC/0/EOF`,
    )
    const attrib = d.entities[0].attributes?.[0] ?? d.entities.find((e: any) => e.type === 'ATTRIB')
    expect(attrib.embeddedMText).toMatchObject({
      attachmentPoint: 1,
      height: 2.5,
      text: 'LINE ONE\PLINE TWO',
    })
  })

  it('101 right before the end of the record does not swallow the next entity', () => {
    const d = parse(
      '0/SECTION/2/ENTITIES/0/ATTDEF/5/A9/8/0/100/AcDbText/10/0/20/0/30/0/40/1/1/x/' +
        '100/AcDbAttributeDefinition/3/P/2/T/70/0/101/Embedded Object/0/LINE/5/L9/8/0/10/0/20/0/11/1/21/1/0/ENDSEC/0/EOF',
    )
    expect(d.entities.map((e: any) => e.type)).toEqual(['ATTDEF', 'LINE'])
    expect(d.entities[0].embeddedMText).toBeUndefined()
  })
})

describe('attribute-group 71/72 do not go into the text generation flag', () => {
  it('ATTRIB without AcDbText 71', () => {
    const d = parse(
      '0/SECTION/2/ENTITIES/0/INSERT/5/I1/8/0/66/1/2/B/10/0/20/0/30/0/' +
        '0/ATTRIB/5/A1/100/AcDbEntity/8/0/100/AcDbText/10/0/20/0/30/0/40/2.5/1/v/' +
        '100/AcDbAttribute/280/0/2/TAG/70/0/280/0/71/1/72/0/11/0/21/0/31/0/0/SEQEND/5/S1/8/0/0/ENDSEC/0/EOF',
    )
    const a = d.entities[0].attributes?.[0] ?? d.entities[1]
    expect(a.textGenerationFlag).toBe(0)
    expect(a.attributeType).toBe(1)
    expect(a.unknown72).toBe(0)
    expect(a.attachmentPoint).toBe(1)
    expect(a.drawingDirection).toBe(0)
  })

  it('ATTDEF keeps the AcDbText 71 and reads attributeType 4', () => {
    const d = parse(
      '0/SECTION/2/ENTITIES/0/ATTDEF/5/A2/100/AcDbEntity/8/0/100/AcDbText/10/0/20/0/30/0/40/2.5/1/v/' +
        '71/2/72/1/11/1/21/1/31/0/100/AcDbAttributeDefinition/280/0/3/P/2/T/70/0/74/0/' +
        '280/0/71/4/72/0/11/0/21/0/31/0/0/ENDSEC/0/EOF',
    )
    const a = d.entities[0]
    expect(a.generationFlag).toBe(2)
    expect(a.halign).toBe(1)
    expect(a.attributeType).toBe(4)
    expect(a.unknown72).toBe(0)
  })
})
