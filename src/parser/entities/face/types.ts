import type { Point3D } from '../../../types/shared.ts'
import type { CommonDxfEntity } from '../shared.ts'

export interface FaceEntity extends CommonDxfEntity {
  subclassMarker: 'AcDbFace'
  vertices: Point3D[]
  shape: number
  /**
   * Group 70, invisible edge flags as written in the file (absent when the
   * file omits 70). Bit-coded, see `FaceEdgeInvisibility`:
   * 1 = first edge, 2 = second, 4 = third, 8 = fourth edge is invisible.
   */
  invisibleEdges?: number
}
