import type { CommonDXFObject } from '../types.ts'

/**
 * WIPEOUTVARIABLES object.
 *
 * Reference: AutoCAD DXF Reference, OBJECTS > WIPEOUTVARIABLES
 */
export interface WipeoutVariablesDXFObject extends CommonDXFObject {
  /** Group code 100: `AcDbWipeoutVariables` */
  subclassMarker: 'AcDbWipeoutVariables'
  /** Group code 70: display-image-frame flag (0 = no frame, 1 = show frame), raw value */
  displayImageFrame?: number
}
