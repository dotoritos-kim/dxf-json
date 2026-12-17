import {
  createRecordParser,
  DXFParserSnippet,
  Identity,
  PointParser,
  ToBoolean,
} from '../../shared/parserGenerator.ts'
import { CommonTableEntryParserSnippets } from '../shared.ts'

/**
 * Parser for the VPORT symbol table (`AcDbViewportTableRecord`).
 *
 * The `*ACTIVE` entry stores the model-space view AutoCAD restores on open
 * (center, height, aspect ratio). See also `applyVPortTableEntryDefaults`.
 *
 * ## View height and aspect ratio (groups 40 / 41 / 45)
 *
 * AutoCAD emits view height under **two** group codes depending on version:
 * - **40** — view height (legacy; still written by current AutoCAD, e.g. when
 *   group 45 is absent)
 * - **45** — view height (same meaning as 40 in newer DXF references)
 *
 * Both map to `viewHeight`; if a file contains both, the later group wins.
 *
 * - **41** — viewport aspect ratio (view width ÷ view height). Used to compute
 *   the visible WCS width: `viewWidth = viewHeight × aspectRatio`.
 *
 * The online ObjectARX VPORT page may not list 40/41, but they appear in real
 * files and in the archived R12 DXF reference.
 *
 * ## Do not confuse with other DXF objects that reuse 40/41
 *
 * | Object            | Group 40        | Group 41           |
 * |-------------------|-----------------|--------------------|
 * | VPORT table       | view height     | aspect ratio       |
 * | VIEW table        | view height     | view **width**     |
 * | VIEWPORT entity   | paper **width** | paper **height**   |
 *
 * Group **45** on a **VIEWPORT entity** is model-space view height — that is a
 * different subclass (`AcDbViewport`), not this table parser.
 */
const VPortTableParserSnippets: DXFParserSnippet[] = [
  // Groups below were previously skipped; raw values, no interpretation.
  { code: 361, name: 'sunHardId', parser: Identity },
  { code: 346, name: 'baseUcsSoftId', parser: Identity },
  { code: 345, name: 'namedUcsSoftId', parser: Identity },
  { code: 60, name: 'gridFlags', parser: Identity },
  { code: 65, name: 'ucsPerViewport', parser: Identity },
  { code: 78, name: 'snapIsoPair', parser: Identity },
  { code: 77, name: 'snapStyle', parser: Identity },
  { code: 76, name: 'gridOn', parser: Identity },
  { code: 75, name: 'snapOn', parser: Identity },
  { code: 73, name: 'fastZoom', parser: Identity },
  { code: 69, name: 'viewportId', parser: Identity },
  { code: 68, name: 'viewportStatus', parser: Identity },
  {
    code: [63, 421, 431],
    name: 'ambientColor',
    // `ambientColor` keeps its historical value (last of 63/421/431);
    // each group is also kept separately so none is lost.
    parser(curr, _scanner, entity) {
      const key =
        curr.code === 63
          ? 'ambientColorIndex'
          : curr.code === 421
            ? 'ambientTrueColor'
            : 'ambientColorName'
      entity[key] ??= curr.value
      return curr.value
    },
  },
  {
    code: 142,
    name: 'contrast',
    parser: Identity,
  },
  {
    code: 141,
    name: 'brightness',
    parser: Identity,
  },
  {
    code: 282,
    name: 'defaultLightingType',
    parser: Identity,
  },
  {
    code: 292,
    name: 'isDefaultLightingOn',
    parser: ToBoolean,
  },
  {
    code: 348,
    name: 'visualStyleObjectId',
    parser: Identity,
  },
  {
    code: 333,
    name: 'shadePlotObjectId',
    parser: Identity,
  },
  {
    code: 332,
    name: 'backgroundObjectId',
    parser: Identity,
  },
  {
    code: 61,
    name: 'majorGridLines',
    parser: Identity,
  },
  {
    code: 170,
    name: 'shadePlotSetting',
    parser: Identity,
  },
  {
    code: 146,
    name: 'elevation',
    parser: Identity,
  },
  {
    code: 79,
    name: 'orthographicType',
    parser: Identity,
  },
  {
    code: 112,
    name: 'ucsYAxis',
    parser: PointParser,
  },
  {
    code: 111,
    name: 'ucsXAxis',
    parser: PointParser,
  },
  {
    code: 110,
    name: 'ucsOrigin',
    parser: PointParser,
  },
  {
    code: 74,
    name: 'ucsIconSetting',
    parser: Identity,
  },
  {
    code: 71,
    name: 'viewMode',
    parser: Identity,
  },
  {
    code: 281,
    name: 'renderMode',
    parser: Identity,
  },
  {
    code: 1,
    name: 'styleSheet',
    parser: Identity,
  },
  {
    code: [331, 441],
    name: 'frozenLayers',
    // 441 is a handle, but the scanner reads 440-459 as integers ('2B' would
    // become 2), so take the text as written.
    parser: (curr, scanner) =>
      curr.code === 441 ? scanner.lastRawValue() : curr.value,
    isMultiple: true,
  },
  {
    code: 72,
    name: 'circleSides',
    parser: Identity,
  },
  {
    code: 51,
    name: 'viewTwistAngle',
    parser: Identity,
  },
  {
    code: 50,
    name: 'snapRotationAngle',
    parser: Identity,
  },
  // View height — newer DXF; same semantic as group 40 below.
  {
    code: 45,
    name: 'viewHeight',
    parser: Identity,
  },
  {
    code: 44,
    name: 'backClippingPlane',
    parser: Identity,
  },
  {
    code: 43,
    name: 'frontClippingPlane',
    parser: Identity,
  },
  {
    code: 42,
    name: 'lensLength',
    parser: Identity,
  },
  // Aspect ratio (width / height). Not VIEW-table width (41) or VIEWPORT height.
  {
    code: 41,
    name: 'aspectRatio',
    parser: Identity,
  },
  // View height — legacy; AutoCAD still writes this when 45 is omitted.
  {
    code: 40,
    name: 'viewHeight',
    parser: Identity,
  },
  {
    code: 17,
    name: 'viewTarget',
    parser: PointParser,
  },
  {
    code: 16,
    name: 'viewDirectionFromTarget',
    parser: PointParser,
  },
  {
    code: 15,
    name: 'gridSpacing',
    parser: PointParser,
  },
  {
    code: 14,
    name: 'snapSpacing',
    parser: PointParser,
  },
  {
    code: 13,
    name: 'snapBasePoint',
    parser: PointParser,
  },
  {
    code: 12,
    name: 'center',
    parser: PointParser,
  },
  {
    code: 11,
    name: 'upperRightCorner',
    parser: PointParser,
  },
  {
    code: 10,
    name: 'lowerLeftCorner',
    parser: PointParser,
  },
  {
    code: 70,
    name: 'standardFlag',
    parser: Identity,
  },
  {
    code: 2,
    name: 'name',
    parser: Identity,
  },
  {
    code: 100,
    name: 'subclassMarker',
    parser: Identity,
  },
  ...CommonTableEntryParserSnippets,
]

export const parseVPortTable = createRecordParser(VPortTableParserSnippets, {
  frozenLayers: [],
})
