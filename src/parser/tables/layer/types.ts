import type { ColorIndex } from '../../../types/color.ts'
import type { XData } from '../../shared/xdata/types.ts'
import type { CommonDxfTableEntry } from '../types.ts'

export interface LayerTableEntry extends CommonDxfTableEntry {
  subclassMarker?: 'AcDbLayerTableRecord'
  name: string
  standardFlag: number
  colorIndex: ColorIndex
  lineType: string
  isPlotting?: boolean
  lineweight?: number
  plotStyleNameObjectId?: string
  materialObjectId?: string
  /** 348: hard-pointer handle written after 347 by newer AutoCAD; meaning undocumented, kept raw. */
  unknown348HardId?: string
  /** 420: 24-bit true color (0x00RRGGBB), raw integer. */
  trueColor?: number
  /** 430: color name (color book), raw string. */
  colorName?: string
  /** 440: transparency when written directly as a group (raw integer, not interpreted). */
  transparency?: number
  /** Extended data (1001...). AcCmTransparency etc. are kept raw, not interpreted. */
  xdata?: XData[]
}
