import type { CommonDXFObject } from '../types.ts'

/**
 * SCALE object (annotation scale list entry).
 *
 * Reference: AutoCAD DXF Reference, OBJECTS > SCALE
 */
export interface ScaleDXFObject extends CommonDXFObject {
  /** Group code 100: `AcDbScale` */
  subclassMarker: 'AcDbScale'
  /** Group code 70: flag (unknown meaning; usually 0) */
  flag?: number
  /** Group code 300: scale name (e.g. `1:100`) */
  scaleName?: string
  /** Group code 140: paper units */
  paperUnits?: number
  /** Group code 141: drawing units */
  drawingUnits?: number
  /** Group code 290: unit scale flag */
  isUnitScale?: boolean
}
