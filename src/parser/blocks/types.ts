import type { Point3D } from '../../types/shared.ts'
import type { CommonDxfEntity } from '../entities/shared.ts'

export interface DxfBlock {
  /** Group code 70, bit flags of BlockTypeFlag. `0` for an ordinary block. */
  type: number
  name: string
  name2?: string
  /**
   * Group code 5, a hexadecimal string. When the file has no handle (e.g. R12
   * with handles off), a generated **number** from a module-wide counter
   * (see `ensureHandle`), kept for backward compatibility.
   */
  handle: string | number
  ownerHandle?: string
  layer: string
  position: Point3D
  /** Group code 67. `false` when 67 is not written (model space). */
  paperSpace: boolean
  xrefPath?: string
  entities?: CommonDxfEntity[]
}
