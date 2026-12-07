import type { DxfArrayScanner, ScannerGroup } from '../../DxfArrayScanner.ts'
import { ensurePoint3D } from '../../../utlis.ts'
import type { DXFParserSnippet } from '../../shared/parserGenerator.ts'
import {
  createRecordParser,
  Identity,
  PointParser,
  ToBoolean,
} from '../../shared/parserGenerator.ts'
import { CommonEntitySnippets } from '../shared.ts'
import type {
  MultiLeaderBlockAttribute,
  MultiLeaderBreak,
  MultiLeaderEntity,
  MultiLeaderIndexedHandle,
} from './types.ts'

const DefaultMultiLeaderEntity = {}

const MultiLeaderEntityParserSnippets: DXFParserSnippet[] = [
  {
    code: 300,
    parser: parseContextData,
  },
  {
    code: 270,
    name: 'version',
    parser: Identity,
  },
  {
    code: 340,
    name: 'leaderStyleId',
    parser: Identity,
  },
  {
    code: 90,
    name: 'propertyOverrideFlag',
    parser: Identity,
  },
  {
    code: 170,
    name: 'leaderLineType',
    parser: Identity,
  },
  {
    code: 91,
    name: 'leaderLineColor',
    parser: Identity,
  },
  {
    code: 341,
    name: 'leaderLineTypeId',
    parser: Identity,
  },
  {
    code: 171,
    name: 'leaderLineWeight',
    parser: Identity,
  },
  {
    code: 290,
    name: 'landingEnabled',
    parser: ToBoolean,
  },
  {
    code: 291,
    name: 'doglegEnabled',
    parser: ToBoolean,
  },
  {
    code: [40, 41],
    name: 'doglegLength',
    parser: Identity,
  },
  {
    code: 342,
    name: 'arrowheadId',
    parser: Identity,
  },
  {
    code: 42,
    name: 'arrowheadSize',
    parser: Identity,
  },
  {
    code: 172,
    name: 'contentType',
    parser: Identity,
  },
  {
    code: 343,
    name: 'textStyleId',
    parser: Identity,
  },
  {
    code: 173,
    name: 'textLeftAttachmentType',
    parser: Identity,
  },
  {
    code: 95,
    name: 'textRightAttachmentType',
    parser: Identity,
  },
  {
    code: 174,
    name: 'textAngleType',
    parser: Identity,
  },
  {
    code: 175,
    name: 'textAlignmentType',
    parser: Identity,
  },
  {
    code: 292,
    name: 'textFrameEnabled',
    parser: ToBoolean,
  },
  {
    code: 344,
    parser: parseBlockContentId,
  },
  {
    code: 93,
    name: 'blockContentColor',
    parser: Identity,
  },
  {
    code: 10,
    name: 'blockContentScale',
    parser: PointParser,
  },
  {
    code: 43,
    name: 'blockContentRotation',
    parser: Identity,
  },
  {
    code: 176,
    name: 'blockContentConnectionType',
    parser: Identity,
  },
  {
    code: 293,
    name: 'annotativeScaleEnabled',
    parser: ToBoolean,
  },
  {
    code: 94,
    parser: parseArrowheadOverrideIndex,
    isMultiple: true,
  },
  {
    code: 345,
    parser: parseArrowheadOverrideHandle,
    isMultiple: true,
  },
  {
    code: 330,
    parser: parseBlockAttributeId,
    isMultiple: true,
  },
  {
    code: 177,
    parser: parseBlockAttributeIndex,
    isMultiple: true,
  },
  {
    code: 44,
    parser: parseBlockAttributeWidth,
    isMultiple: true,
  },
  {
    code: 302,
    parser: parseBlockAttributeText,
    isMultiple: true,
  },
  {
    code: 294,
    name: 'textDirectionNegative',
    parser: ToBoolean,
  },
  {
    code: 178,
    name: 'textAlignInIPE',
    parser: Identity,
  },
  {
    code: 179,
    name: 'textAttachmentPoint',
    parser: Identity,
  },
  {
    code: 271,
    name: 'textAttachmentDirection',
    parser: Identity,
  },
  {
    // 45: overall scale of the multileader (entity level)
    code: 45,
    name: 'scaleFactor',
    parser: Identity,
  },
  {
    // 295: extend leader to text
    code: 295,
    name: 'extendLeaderToText',
    parser: Identity,
  },
  {
    code: 272,
    name: 'bottomTextAttachmentDirection',
    parser: Identity,
  },
  {
    code: 273,
    name: 'topTextAttachmentDirection',
    parser: Identity,
  },
  {
    code: 100,
    name: 'subclassMarker',
    parser: Identity,
  },
  ...CommonEntitySnippets,
  {
    // 92 means two things: proxy graphics byte count in AcDbEntity and text
    // color in AcDbMLeader. Listed last so it is used before the common 92.
    code: 92,
    isMultiple: true,
    parser(curr, _, entity) {
      if (entity.subclassMarker === 'AcDbMLeader') {
        // entity-level text color; replaces a value that only came from
        // CONTEXT_DATA (the context value stays in `contextData.textColor`)
        if (!entityTextColorRead.has(entity)) {
          entity.textColor = curr.value
          entityTextColorRead.add(entity)
        }
      } else {
        entity.proxyByte ??= curr.value
      }
    },
  },
]

function parsePoint(curr: ScannerGroup, scanner: DxfArrayScanner) {
  return ensurePoint3D(PointParser(curr, scanner))
}

function parseBlockContentId(
  curr: ScannerGroup,
  _: DxfArrayScanner,
  entity: any,
) {
  entity.blockContentId = curr.value
  ensureBlockContent(entity).blockContentId = curr.value
}

function parseArrowheadOverrideIndex(
  curr: ScannerGroup,
  _: DxfArrayScanner,
  entity: any,
) {
  entity.arrowheadOverrides ??= []
  entity.arrowheadOverrides.push({ index: curr.value })
}

function parseArrowheadOverrideHandle(
  curr: ScannerGroup,
  _: DxfArrayScanner,
  entity: any,
) {
  ensureLastArrowheadOverride(entity).handle = curr.value
}

function parseBlockAttributeId(
  curr: ScannerGroup,
  _: DxfArrayScanner,
  entity: any,
) {
  entity.blockAttributes ??= []
  entity.blockAttributes.push({ id: curr.value })
}

function parseBlockAttributeIndex(
  curr: ScannerGroup,
  _: DxfArrayScanner,
  entity: any,
) {
  ensureLastBlockAttribute(entity).index = curr.value
}

function parseBlockAttributeWidth(
  curr: ScannerGroup,
  _: DxfArrayScanner,
  entity: any,
) {
  ensureLastBlockAttribute(entity).width = curr.value
}

function parseBlockAttributeText(
  curr: ScannerGroup,
  _: DxfArrayScanner,
  entity: any,
) {
  ensureLastBlockAttribute(entity).text = curr.value
}

/**
 * Parses AcDbMLeader context data. The native MULTILEADER payload wraps most
 * visible geometry and text information in a 300/301 block.
 */

/**
 * Writes a CONTEXT_DATA value. The old flat field on the entity keeps its
 * previous behaviour (last value, shared names). `contextData` gets the
 * context's own copy: no name is shared with entity-level fields, and the
 * first value of a repeated code is kept.
 */
/** entities whose entity-level 92 (text color) was already read */
const entityTextColorRead = new WeakSet<object>()

function put(
  entity: any,
  name: string,
  value: any,
  keepFirst: boolean,
  contextName: string = name,
) {
  if (keepFirst) entity[name] ??= value
  else entity[name] = value
  const ctx = (entity.contextData ??= {})
  ctx[contextName] ??= value
  return value
}

function parseContextData(
  curr: ScannerGroup,
  scanner: DxfArrayScanner,
  entity?: any,
): void {
  if (curr.value !== 'CONTEXT_DATA{') return

  let group: ScannerGroup
  while (scanner.hasNext()) {
    group = scanner.next()
    if (group.code === 301) break

    switch (group.code) {
      case 10:
        put(entity, 'contentBasePosition', parsePoint(group, scanner), false)
        break
      case 11:
        put(entity, 'normal', parsePoint(group, scanner), false)
        break
      case 12:
        put(entity, 'textAnchor', parsePoint(group, scanner), false)
        break
      case 13:
        put(entity, 'textDirection', parsePoint(group, scanner), false)
        break
      case 14:
        ensureBlockContent(entity).normal = parsePoint(group, scanner)
        break
      case 15:
        ensureBlockContent(entity).position = parsePoint(group, scanner)
        break
      case 16:
        ensureBlockContent(entity).scale = parsePoint(group, scanner)
        break
      case 40:
        put(entity, 'contentScale', group.value, false)
        break
      case 41:
        put(entity, 'textHeight', group.value, false)
        break
      case 42:
        put(entity, 'textRotation', group.value, false)
        break
      case 43:
        put(entity, 'textWidth', group.value, false)
        break
      case 44:
        put(entity, 'textHeight', group.value, false, 'textDefinedHeight')
        break
      case 45:
        put(entity, 'textLineSpacingFactor', group.value, false)
        break
      case 46:
        ensureBlockContent(entity).rotation = group.value
        break
      case 47:
        ensureBlockContent(entity).transformationMatrix ??= []
        ensureBlockContent(entity).transformationMatrix?.push(group.value)
        break
      case 90:
        put(entity, 'textColor', group.value, false)
        break
      case 91:
        put(entity, 'textBackgroundColor', group.value, false)
        break
      case 92:
        put(entity, 'textBackgroundTransparency', group.value, false)
        break
      case 93:
        ensureBlockContent(entity).color = group.value
        break
      case 110:
        put(entity, 'planeOrigin', parsePoint(group, scanner), false)
        break
      case 111:
        put(entity, 'planeXAxisDirection', parsePoint(group, scanner), false)
        break
      case 112:
        put(entity, 'planeYAxisDirection', parsePoint(group, scanner), false)
        break
      case 140:
        put(entity, 'arrowheadSize', group.value, false)
        break
      case 141:
        put(entity, 'textBackgroundScaleFactor', group.value, false)
        break
      case 142:
        put(entity, 'textColumnWidth', group.value, false)
        break
      case 143:
        put(entity, 'textColumnGutterWidth', group.value, false)
        break
      case 144:
        put(entity, 'textColumnHeight', group.value, false)
        break
      case 145:
        put(entity, 'landingGap', group.value, false)
        break
      case 170:
        put(entity, 'textLineSpacingStyle', group.value, false)
        break
      case 171:
        put(entity, 'textAttachment', group.value, false)
        break
      case 172:
        put(entity, 'textFlowDirection', group.value, false)
        break
      case 173:
        put(entity, 'textColumnType', group.value, false)
        break
      // text attachment of the context (same meaning as the entity-level
      // 173/95/174/175 and 271/272/273, but for this context; `context`
      // prefix keeps them apart from the entity-level fields)
      case 174:
        put(entity, 'contextTextLeftAttachment', group.value, true)
        break
      case 175:
        put(entity, 'contextTextRightAttachment', group.value, true)
        break
      case 176:
        put(entity, 'contextTextAlignmentType', group.value, true)
        break
      case 177:
        put(entity, 'contextTextAttachmentType', group.value, true)
        break
      case 272:
        put(entity, 'contextTextBottomAttachment', group.value, true)
        break
      case 273:
        put(entity, 'contextTextTopAttachment', group.value, true)
        break
      case 290:
        put(entity, 'hasMText', group.value, false)
        break
      case 291:
        put(entity, 'textBackgroundColorOn', group.value, false)
        break
      case 292:
        put(entity, 'textFillOn', group.value, false)
        break
      case 293:
        put(entity, 'textUseAutoHeight', group.value, false)
        break
      case 294:
        put(entity, 'textColumnFlowReversed', group.value, false)
        break
      case 295:
        put(entity, 'textUseWordBreak', group.value, false)
        break
      case 296:
        put(entity, 'hasBlock', group.value, false)
        break
      case 297:
        put(entity, 'planeNormalReversed', group.value, false)
        break
      case 302:
        if (group.value === 'LEADER{') {
          entity.leaderSections ??= []
          ;(entity.contextData ??= {}).leaderSections = entity.leaderSections
          entity.leaderSections.push(parseLeaderSection(group, scanner))
        }
        break
      case 304:
        if (group.value !== 'LEADER_LINE{') {
          put(entity, 'textContent', group.value, false)
          put(entity, 'contentType', 2, true)
        }
        break
      case 340:
        put(entity, 'textStyleId', group.value, false)
        break
      case 341:
        put(entity, 'blockContentId', group.value, false)
        ensureBlockContent(entity).blockContentId = group.value
        break
      default:
        break
    }
  }
  if (entity?.blockContent) (entity.contextData ??= {}).blockContent = entity.blockContent
}

function parseLeaderSection(curr: ScannerGroup, scanner: DxfArrayScanner): any {
  if (curr.value !== 'LEADER{') return { leaderLines: [] }

  const section: any = { leaderLines: [] }
  let currentBreak: Partial<MultiLeaderBreak> | undefined
  let group: ScannerGroup
  while (scanner.hasNext()) {
    group = scanner.next()
    if (group.code === 303) {
      pushBreak(section, currentBreak)
      break
    }
    switch (group.code) {
      case 290:
        section.lastLeaderLinePointSet = group.value
        break
      case 291:
        section.doglegVectorSet = group.value
        break
      case 10:
        section.lastLeaderLinePoint = parsePoint(group, scanner)
        break
      case 11:
        section.doglegVector = parsePoint(group, scanner)
        break
      case 12:
        currentBreak ??= {}
        currentBreak.start = parsePoint(group, scanner)
        break
      case 13:
        currentBreak ??= {}
        currentBreak.end = parsePoint(group, scanner)
        pushBreak(section, currentBreak)
        currentBreak = undefined
        break
      case 90:
        section.leaderBranchIndex = group.value
        break
      case 40:
        section.doglegLength = group.value
        break
      case 271:
        // attachment direction of this leader (0 = horizontal, 1 = vertical)
        section.attachmentDirection ??= group.value
        break
      case 304:
        if (group.value === 'LEADER_LINE{') {
          section.leaderLines.push(parseLeaderLine(group, scanner))
        }
        break
      default:
        break
    }
  }
  return section
}

function parseLeaderLine(curr: ScannerGroup, scanner: DxfArrayScanner): any {
  if (curr.value !== 'LEADER_LINE{') return { vertices: [] }

  const leaderLine: any = { vertices: [] }
  let currentBreak: Partial<MultiLeaderBreak> | undefined
  let group: ScannerGroup
  while (scanner.hasNext()) {
    group = scanner.next()
    if (group.code === 305) {
      pushBreak(leaderLine, currentBreak)
      break
    }
    switch (group.code) {
      case 10:
        leaderLine.vertices.push(parsePoint(group, scanner))
        break
      case 11:
        currentBreak ??= {}
        currentBreak.start = parsePoint(group, scanner)
        break
      case 12:
        currentBreak ??= {}
        currentBreak.end = parsePoint(group, scanner)
        pushBreak(leaderLine, currentBreak)
        currentBreak = undefined
        break
      case 90:
        leaderLine.breakPointIndexes ??= []
        leaderLine.breakPointIndexes.push(group.value)
        currentBreak ??= {}
        currentBreak.index = group.value
        break
      case 91:
        leaderLine.leaderLineIndex = group.value
        break
      // per-line overrides; names follow the entity-level fields
      case 170:
        leaderLine.leaderLineType ??= group.value
        break
      case 92:
        leaderLine.leaderLineColor ??= group.value
        break
      case 340:
        leaderLine.leaderLineTypeId ??= group.value
        break
      case 171:
        leaderLine.leaderLineWeight ??= group.value
        break
      case 40:
        leaderLine.arrowheadSize ??= group.value
        break
      case 341:
        leaderLine.arrowheadId ??= group.value
        break
      case 93:
        leaderLine.propertyOverrideFlag ??= group.value
        break
      default:
        break
    }
  }
  return leaderLine
}

function pushBreak(target: any, value?: Partial<MultiLeaderBreak>) {
  if (!value?.start && !value?.end) return
  target.breaks ??= []
  target.breaks.push(value)
}

function ensureBlockContent(entity: any) {
  return (entity.blockContent ??= {})
}

function ensureLastArrowheadOverride(entity: any) {
  entity.arrowheadOverrides ??= []
  if (!entity.arrowheadOverrides.length) {
    entity.arrowheadOverrides.push({})
  }
  return entity.arrowheadOverrides[
    entity.arrowheadOverrides.length - 1
  ] as Partial<MultiLeaderIndexedHandle>
}

function ensureLastBlockAttribute(entity: any) {
  entity.blockAttributes ??= []
  if (!entity.blockAttributes.length) {
    entity.blockAttributes.push({})
  }
  return entity.blockAttributes[
    entity.blockAttributes.length - 1
  ] as MultiLeaderBlockAttribute
}

export class MultiLeaderEntityParser {
  static ForEntityName = 'MULTILEADER'
  private parser = createRecordParser(
    MultiLeaderEntityParserSnippets,
    DefaultMultiLeaderEntity,
  )

  parseEntity(scanner: DxfArrayScanner, curr: ScannerGroup) {
    const entity = {} as any
    this.parser(curr, scanner, entity)
    return entity as MultiLeaderEntity
  }
}
