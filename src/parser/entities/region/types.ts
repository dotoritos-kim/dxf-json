import type { CommonDxfEntity } from '../shared.ts'

export interface RegionEntity extends CommonDxfEntity {
  type: 'REGION'
  subclassMarker: 'AcDbModelerGeometry'
  /** Modeler format version number (currently = 1) */
  version: number
  /** Proprietary data */
  data: string
  /**
   * Every proprietary data line in file order: each group 1 starts a line,
   * each following group 3 is appended to it.
   */
  dataLines?: string[]
  /** Group 290 of AcDbModelerGeometry (R2013+) */
  hasRevisionGuid?: boolean
  /** Revision GUID (group 2 of AcDbModelerGeometry, R2013+) */
  guid?: string
}
