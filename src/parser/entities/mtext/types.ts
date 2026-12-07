import type { AttachmentPoint } from '../../../consts/dimension.ts'
import type { Point3D } from '../../../types/shared.ts'
import type { CommonDxfEntity } from '../shared.ts'
import type { MTextDrawingDirection } from './consts.ts'

export interface MTextEntity extends CommonDxfEntity {
  /** Default text style name ('STANDARD') filled by the parser; the group 7 value is in `styleName`. */
  textStyle?: string
  type: 'MTEXT'
  subclassMarker: 'AcDbMText'
  insertionPoint: Point3D
  height: number
  width: number
  attachmentPoint: AttachmentPoint
  drawingDirection: MTextDrawingDirection
  text: string
  styleName: string
  extrusionDirection: Point3D
  direction: Point3D
  rotation: number // radian
  lineSpacingStyle: number
  lineSpacing: number
  backgroundFill: number
  backgroundColor: number
  fillBoxScale: number
  backgroundFillColor: number
  backgroundFillTransparency: number
  columnType: number
  columnCount: number
  columnFlowReversed: number
  columnAutoHeight: number
  columnWidth: number
  columnGutter: number
  columnHeight: number
  annotationHeight: number
}
