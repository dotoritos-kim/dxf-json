import type { ScannerGroup } from '../DxfArrayScanner.ts'
import type { XData } from '../shared/xdata/types.ts'

export interface CommonDXFObject {
  /** Similar to CommonDXFEntity['type']. They're in captial letter */
  name: string
  /**
   * Represented by hexadecimal string
   *
   * In DXF, every entities/objects are belongs to some others.
   * Root object is defined as '0' which doesn't actually exist.
   * */
  ownerObjectId: string
  /** Represented by hexadecimal string, which is unique value */
  handle: string
  /**
   * Application specific extension by their application-name.
   * As it differs by application, you have to parse by your own.
   * Note that group codes 102 for brackets are not included in the array.
   * */
  extensions?: Record<string, ScannerGroup[]>
  /** Extended data (group 1001 and following) at the end of the object. */
  xdata?: XData[]
  /**
   * Objects without a dedicated parser only: every group other than the
   * common ones (0/5/330/102 extensions/xdata), raw `{ code, value }` in file
   * order.
   */
  groups?: { code: number; value: any }[]
}

/**
 * An object without a dedicated parser (e.g. ACDBASSOCNETWORK, FIELD,
 * TABLESTYLE, VISUALSTYLE, MATERIAL, ACAD_PROXY_OBJECT, ...): the common
 * fields plus its other groups kept raw in `groups`.
 */
export interface GenericDXFObject extends CommonDXFObject {
  groups?: { code: number; value: any }[]
}

export interface HydratedDxfObject extends CommonDXFObject {
  ownerDictionarySoft?: HydratedDxfObject
  ownerDictionaryHard?: HydratedDxfObject
  ownerObject?: HydratedDxfObject
}

export interface DxfDictionary extends HydratedDxfObject {
  entries?: Record<string, HydratedDxfObject>
}
