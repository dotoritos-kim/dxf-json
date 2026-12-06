import type { CommonDXFObject } from '../types.ts'

/**
 * RASTERVARIABLES object.
 *
 * Reference: AutoCAD DXF Reference, OBJECTS > RASTERVARIABLES
 */
export interface RasterVariablesDXFObject extends CommonDXFObject {
  /** Group code 100: `AcDbRasterVariables` */
  subclassMarker: 'AcDbRasterVariables'
  /** Group code 90: class version (0) */
  classVersion?: number
  /** Group code 70: display-image-frame flag (0 = no frame, 1 = show frame) */
  displayImageFrame?: number
  /** Group code 71: image display quality (0 = draft, 1 = high) */
  imageDisplayQuality?: number
  /** Group code 72: AutoCAD units for inserting images (0 none, 1 mm, 2 cm, 3 m, 4 km, 5 in, 6 ft, 7 yd, 8 mi) */
  units?: number
}
