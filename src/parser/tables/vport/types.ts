import type {
  RenderMode,
  OrthographicType,
  DefaultLightingType,
} from '../../../consts/viewport.ts'
import type { Point2D, Point3D } from '../../../types/shared.ts'
import type { CommonDxfTableEntry } from '../types.ts'

export interface VPortTableEntry extends CommonDxfTableEntry {
  subclassMarker?: 'AcDbViewportTableRecord'
  name: string
  standardFlag: number
  lowerLeftCorner: Point2D
  upperRightCorner: Point2D
  center: Point2D
  snapBasePoint: Point2D
  snapSpacing: Point2D
  gridSpacing: Point2D
  viewDirectionFromTarget: Point3D
  viewTarget: Point3D
  lensLength: number
  frontClippingPlane: number
  backClippingPlane: number
  /** View height in model-space DCS (DXF group 40 or 45). */
  viewHeight: number
  /**
   * View width ÷ view height (VPORT table DXF group 41 only).
   * Not VIEW-table width (group 41) or VIEWPORT-entity height (group 41).
   */
  aspectRatio?: number
  snapRotationAngle: number
  viewTwistAngle: number
  circleSides: number
  /** Handles of frozen layers (groups 331 and 441). `[]` when none are written. */
  frozenLayers: string[]
  styleSheet?: string
  renderMode?: RenderMode
  viewMode: number
  ucsIconSetting: number
  ucsOrigin?: Point3D
  ucsXAxis?: Point3D
  ucsYAxis?: Point3D
  orthographicType?: OrthographicType
  elevation?: number
  shadePlotSetting?: number
  majorGridLines?: number
  backgroundObjectId?: string
  shadePlotObjectId?: string
  visualStyleObjectId?: string
  isDefaultLightingOn?: boolean
  defaultLightingType?: DefaultLightingType
  brightness?: number
  contrast?: number
  /** The last of 63 (color index), 421 (true color) or 431 (color name, a string). */
  ambientColor?: number | string
  /** Group 63: ambient color as ACI index. */
  ambientColorIndex?: number
  /** Group 421: ambient color as 24-bit true color. */
  ambientTrueColor?: number
  /** Group 431: ambient color name. */
  ambientColorName?: string
  /** Group 68: viewport status (R12-era files). */
  viewportStatus?: number
  /** Group 69: viewport ID (R12-era files). */
  viewportId?: number
  /** Group 73: fast zoom setting (raw). */
  fastZoom?: number
  /** Group 75: snap on/off (raw). */
  snapOn?: number
  /** Group 76: grid on/off (raw). */
  gridOn?: number
  /** Group 77: snap style (raw). */
  snapStyle?: number
  /** Group 78: snap isopair (raw). */
  snapIsoPair?: number
  /** Group 65: 1 if UCS is saved with the viewport (UCSVP). */
  ucsPerViewport?: number
  /** Group 60: grid display flag bits (raw). */
  gridFlags?: number
  /** Group 345: handle of named UCSTABLEREC when UCS is named. */
  namedUcsSoftId?: string
  /** Group 346: handle of base UCSTABLEREC for orthographic UCS. */
  baseUcsSoftId?: string
  /** Group 361: hard-owned handle of the SUN object. */
  sunHardId?: string
}
