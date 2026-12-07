import type { Point3D } from '../../../types/shared.ts'
import type { CommonDxfEntity } from '../shared.ts'

export interface AttributeEntity extends CommonDxfEntity {
  /** Legacy name of the attribute-group 71 (same value as `attributeType`) */
  attachmentPoint?: number
  /** Legacy name of the attribute-group 72 (same value as `unknown72`) */
  drawingDirection?: number
  /** Group 11 in the attribute group (after 71/72): second alignment point / direction, kept raw */
  direction?: Point3D
  /**
   * Group 71 in the attribute group (after the lock position flag): attribute
   * type, 1 = single line, 2 = multiline ATTRIB, 4 = multiline ATTDEF.
   * The AcDbText 71 (text generation flag) is a different field.
   */
  attributeType?: number
  /** Group 72 in the attribute group: undocumented, kept raw. */
  unknown72?: number
  /**
   * Multiline attribute: the MTEXT groups after `101 Embedded Object`, with
   * MTEXT field names (insertionPoint, height, width, attachmentPoint,
   * drawingDirection, text, lineSpacingStyle, lineSpacing, rotation, ...).
   * Absent for single-line attributes.
   */
  embeddedMText?: Record<string, unknown>
  type: 'ATTRIB'
  subclassMarker: 'AcDbAttribute'
  thickness: number
  startPoint: Point3D
  textHeight: number
  text: string
  tag: string // cannot contain spaces
  attributeFlag: number
  lineSpacing?: number
  rotation: number
  scale: number
  obliqueAngle: number
  textStyle: string
  textGenerationFlag: number
  horizontalJustification: number
  verticalJustification: number
  extrusionDirection: Point3D
  lockPositionFlag: boolean
  isDuplicatedEntriesKeep?: boolean
  mtextFlag: 2 | 4
  isReallyLocked?: boolean
  numberOfSecondaryAttributes?: number
  secondaryAttributesHardId?: string
  alignmentPoint: Point3D
  annotationScale?: number
  definitionTag?: string
}
