import type { Point3D } from '../../../types/shared.ts'
import type { CommonDxfEntity } from '../shared.ts'

export interface SplineEntity extends CommonDxfEntity {
  /** Default value (empty array) filled by the parser; the group 40 knot values are in `knots`. */
  knotValues?: number[]
  type: 'SPLINE'
  subclassMarker: 'AcDbSpline'
  normal?: Point3D
  flag: number
  degree: number
  numberOfKnots: number
  numberOfControlPoints: number
  numberOfFitPoints: number
  knotTolerance: number
  controlTolerance: number
  fitTolerance: number
  startTangent?: Point3D
  endTangent?: Point3D
  knots: number[]
  weights?: number[]
  controlPoints: Point3D[]
  fitPoints: Point3D[]
}
