import type { Point3D } from '../../../types/shared.ts'
import type { CommonDxfEntity } from '../shared.ts'

/**
 * OLE2FRAME entity. The OLE data itself is kept as the raw hex string
 * found in the file; it is not interpreted.
 *
 * @see https://help.autodesk.com/view/OARX/2025/ENU/?guid=GUID-77747CE6-82C6-4452-97ED-4CEEB38BE960
 */
export interface Ole2FrameEntity extends CommonDxfEntity {
  type: 'OLE2FRAME'
  subclassMarker: 'AcDbOle2Frame'
  /** OLE version number, code 70 */
  version?: number
  /** Length of binary data, code 90 */
  binaryDataLength?: number
  /** Program name, code 3 (e.g. "Paintbrush Picture") */
  programName?: string
  /** Upper-left corner (WCS), code 10/20/30 */
  upperLeftCorner?: Point3D
  /** Lower-right corner (WCS), code 11/21/31 */
  lowerRightCorner?: Point3D
  /** OLE object type, code 71 (1 = Link, 2 = Embedded, 3 = Static) */
  oleObjectType?: number
  /** Tile mode descriptor, code 72 (0 = model space, 1 = paper space) */
  tileMode?: number
  /** 73: OLE object quality (0 = monochrome, 1 = low graphics, 2 = high graphics). */
  oleQuality?: number
  /** Binary data, all code 310 chunks concatenated into one hex string */
  binaryData?: string
  /** End of OLE data marker, code 1 (the string "OLE") */
  endMarker?: string
}
