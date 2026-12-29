import type { ScannerGroup } from '../DxfArrayScanner.ts'
import { parseExtensions } from '../shared/extensions/parser.ts'
import type { PlotStyleType } from '../../consts/plotStyleType.ts'
import type { ColorIndex, ColorInstance } from '../../types/color.ts'
import {
  type DXFParserSnippet,
  Identity,
  ToBoolean,
} from '../shared/parserGenerator.ts'
import { XDataParserSnippets } from '../shared/xdata/parser.ts'
import type { XData } from '../shared/xdata/types.ts'

export interface CommonDxfEntity {
  type: string
  handle: string
  ownerBlockRecordSoftId?: string
  isInPaperSpace?: boolean
  layer: string
  /** Layout tab name (group 410) */
  layoutTabName?: string
  lineType?: string
  materialObjectHardId?: string
  /**
   * Hard-pointer ID/handle to the visual style object (group 348 in the
   * AcDbEntity subclass). Written by newer files (e.g. AC1032) on some
   * entities. Raw handle only; not resolved.
   */
  visualStyleHardId?: string
  colorIndex?: ColorIndex
  lineweight?: number // 문서에는 무조건 있다고 하는데, 실제로는 없는 경우 많음
  /** @default 1 If not presented */
  lineTypeScale?: number
  /**
   * Raw boolean of DXF group code 60 (`!!value`).
   *
   * NOTE: In DXF, 60 means *invisibility* (0 = visible, 1 = invisible).
   * This field keeps the raw value for backward compatibility, so
   * `isVisible === true` actually means the entity is **hidden**,
   * and the field is absent when code 60 is not written (visible).
   *
   * @deprecated The name is misleading. Use {@link CommonDxfEntity.isInvisible}
   * instead. This field will be removed in v1.0.
   */
  isVisible?: boolean
  /**
   * Entity invisibility, DXF group code 60 (0 = visible, 1 = invisible).
   *
   * `true` means the entity is hidden. Absent when code 60 is not written,
   * which means the entity is visible.
   */
  isInvisible?: boolean
  /**
   * Number of bytes in the proxy entity graphics represented in the sub-sequent `310` groups,
   * which are binary chunk records.
   *
   * Parsed by group code `92` or `160`. Later one seems to be generated from 64-bit workstation.
   *
   * @see https://ljh4timm.home.xs4all.nl/libdxf/doxygen/structdxf__mline__struct.html#a09e8e35e67156951f6437a63e1338081
   */
  proxyByte?: number
  /**
   * Arbitrary binary chunks with same representation and limits as 1004 group codes:
   * hexadecimal strings of up to 254 characters represent data chunks of up to 127 bytes
   *
   * In `dxf-json`, these chunks are concatenated into a single string.
   *
   * Parsed bygroup code `310`.
   *
   * @see https://help.autodesk.com/view/OARX/2025/ENU/?guid=GUID-3F0380A5-1C15-464D-BC66-2C5F094BCFB9
   */
  proxyEntity?: string
  /**
   * A 24-bit color value that should be dealt with in terms of bytes with values of 0 to 255.
   *
   * The lowest byte is the blue value, the middle byte is the green value, and the third byte is the red value. The top byte is always 0.
   *
   * The group code cannot be used by custom entities for their own data because
   * the group code is reserved for AcDbEntity, class-level color data and AcDbEntity, class-level transparency data
   *
   * @note From v0.9.0, if there is no explicit 420 group code, no fallback will be given.
   */
  color?: ColorInstance
  /**
   * The group code cannot be used by custom entities for their own data because
   * the group code is reserved for AcDbEntity, class-level color data and AcDbEntity, class-level transparency data
   */
  colorName?: string
  transparency?: number
  plotStyleType?: PlotStyleType
  plotStyleHardId?: string
  shadowMode?: ShadowMode
  xdata?: XData[]
  /**
   * Application specific extension by their application-name.
   * As it differs by application, you have to parse by your own.
   * Note that group codes 102 for brackets are not included in the array.
   * */
  extensions?: Record<string, ScannerGroup[]>
}

export enum ShadowMode {
  CAST_AND_RECEIVE = 0,
  CAST = 1,
  RECEIVE = 2,
  IGNORE = 3,
}

// 이게 top에 와야함. 우선순위가 더 높다.
export const CommonEntitySnippets: DXFParserSnippet[] = [
  ...XDataParserSnippets,
  {
    code: 284,
    name: 'shadowMode',
    parser: Identity,
  },
  {
    code: 390,
    name: 'plotStyleHardId',
    parser: Identity,
  },
  {
    code: 380,
    name: 'plotStyleType',
    parser: Identity,
  },
  {
    code: 440,
    name: 'transparency',
    parser: Identity,
  },
  {
    code: 430,
    name: 'colorName',
    parser: Identity,
  },
  {
    code: 420,
    name: 'color',
    parser: Identity,
  },
  {
    code: 310,
    name: 'proxyEntity',
    isMultiple: true,
    isReducible: true,
    parser: (curr, _, entity) => (entity.proxyEntity ?? '') + curr.value,
  },
  {
    code: [92, 160],
    name: 'proxyByte',
    parser: Identity,
  },
  {
    code: 60,
    name: 'isVisible',
    parser: (curr, _, entity) => {
      const invisible = ToBoolean(curr)
      entity.isInvisible = invisible
      return invisible
    },
  },
  {
    code: 48,
    name: 'lineTypeScale',
    parser: Identity,
  },
  {
    code: 370,
    name: 'lineweight',
    parser: Identity,
  },
  {
    code: 62,
    name: 'colorIndex',
    parser: Identity,
  },
  {
    code: 348,
    name: 'visualStyleHardId',
    parser: Identity,
  },
  {
    code: 347,
    name: 'materialObjectHardId',
    parser: Identity,
  },
  {
    code: 6,
    name: 'lineType',
    parser: Identity,
  },
  {
    code: 8,
    name: 'layer',
    parser: Identity,
  },
  {
    code: 410,
    name: 'layoutTabName',
    parser: Identity,
  },
  {
    code: 67,
    name: 'isInPaperSpace',
    parser: ToBoolean,
  },
  {
    // consumes `100 AcDbEntity` only; any other subclass marker goes to the
    // entity's own 100 snippet even when `AcDbEntity` is not written
    code: 100,
    match: (value) => value === 'AcDbEntity',
  },
  {
    code: 330,
    name: 'ownerBlockRecordSoftId',
    parser: Identity,
  },
  {
    code: 102, // {ACAD_XDICTIONARY
    parser: parseExtensions,
  },
  {
    code: 102, // {ACAD_REACTORS
    parser: parseExtensions,
  },
  {
    code: 102, // {application_name
    parser: parseExtensions,
  },
  {
    code: 5,
    name: 'handle',
    parser: Identity,
  },
]

interface LongStringState {
  /** Joined group 3 chunks */
  code3Text: string
  /** The first group 1 */
  code1Text?: string
  /** The long string is complete: a second group 1 was seen. */
  isClosed: boolean
}

// Parsing state of the long string of each record.
// Kept outside the entity so nothing extra shows up in the output.
const longStringStates = new WeakMap<object, LongStringState>()

function getLongStringState(entity: object): LongStringState {
  let state = longStringStates.get(entity)
  if (!state) {
    state = { code3Text: '', isClosed: false }
    longStringStates.set(entity, state)
  }
  return state
}

/**
 * This embeds the text separated in mulitple code 1 and code 3.
 * This shouldn't be used for public.
 *
 * `fieldName` keeps its historical value: the group 3 chunks plus the first
 * group 1. Groups 1/3 after a second group 1 (multi-line ACIS data) do not
 * change it. When `linesFieldName` is given, every line is also collected
 * there in file order: each group 1 starts a new line and each group 3 is
 * appended to the current line ("additional lines of proprietary data if the
 * previous group 1 string is greater than 255 characters").
 *
 * @internal
 */
export function createLongStringSnippet(
  fieldName: string,
  linesFieldName?: string,
): DXFParserSnippet[] {
  const pushLine = (entity: any, value: unknown, append: boolean) => {
    if (!linesFieldName) return
    const lines: string[] = (entity[linesFieldName] ??= [])
    if (append && lines.length) {
      lines[lines.length - 1] += String(value)
    } else {
      lines.push(String(value))
    }
  }

  return [
    {
      code: 3,
      name: fieldName,
      parser(curr, _, entity) {
        pushLine(entity, curr.value, true)
        const state = getLongStringState(entity)
        if (state.isClosed) return entity[fieldName]
        state.code3Text += curr.value
        return state.code3Text + (state.code1Text ?? '')
      },
      isMultiple: true,
      isReducible: true,
    },
    {
      code: 1,
      name: fieldName,
      parser(curr, _, entity) {
        pushLine(entity, curr.value, false)
        const state = getLongStringState(entity)
        if (state.code1Text !== undefined) state.isClosed = true
        if (state.isClosed) return entity[fieldName]
        state.code1Text = String(curr.value)
        return state.code3Text + state.code1Text
      },
      isMultiple: true,
      isReducible: true,
    },
  ]
}
