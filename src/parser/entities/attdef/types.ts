import type { Point3D } from '../../../types/shared.ts'
import type { TextEntity } from '../text/types.ts'

export interface AttdefEntity extends Omit<
  TextEntity,
  'type' | 'subclassMarker'
> {
  /**
   * Multiline attribute: the MTEXT groups after `101 Embedded Object`, with
   * MTEXT field names (insertionPoint, height, width, attachmentPoint,
   * drawingDirection, text, lineSpacingStyle, lineSpacing, rotation, ...).
   * Absent for single-line attributes.
   */
  embeddedMText?: Record<string, unknown>
  type: 'ATTDEF'
  subclassMarker: 'AcDbAttributeDefinition'
  prompt: string
  tag: string
  attributeFlag: number
  isLocked: boolean
  isDuplicatedRecord: boolean
  mtextFlag: number
  isReallyLocked: boolean
  numberOfSecondaryAttributes: number
  secondaryAttributesHardIds: string[]
  alignmentPoint: Point3D
  annotationScale: number
}
