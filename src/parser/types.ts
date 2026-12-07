import type { DxfHeader } from '../types/dxfHeader.ts'
import type { DxfClass } from './classes/types.ts'
import type { DxfBlock } from './blocks/types.ts'
import type { CommonDxfEntity } from './entities/shared.ts'
import type { CommonDXFObject } from './objects/types.ts'
import type { BlockRecordTableEntry } from './tables/blockRecord/types.ts'
import type { DimStylesTableEntry } from './tables/dimStyle/types.ts'
import type { LayerTableEntry } from './tables/layer/types.ts'
import type { LTypeTableEntry } from './tables/ltype/types.ts'
import type { StyleTableEntry } from './tables/style/types.ts'
import type { VPortTableEntry } from './tables/vport/types.ts'
import type { DxfTable } from './tables/types.ts'
import type { AppIdTableEntry } from './tables/appId/types.ts'
import type { UcsTableEntry } from './tables/ucs/types.ts'
import type { ViewTableEntry } from './tables/view/types.ts'
import type { AcdsData } from './acdsData/types.ts'

export interface ParsedDxf {
  header: DxfHeader
  classes: DxfClass[]
  blocks: Record<string, DxfBlock>
  entities: CommonDxfEntity[]
  tables: {
    BLOCK_RECORD?: DxfTable<BlockRecordTableEntry>
    DIMSTYLE?: DxfTable<DimStylesTableEntry>
    STYLE?: DxfTable<StyleTableEntry>
    LAYER?: DxfTable<LayerTableEntry>
    LTYPE?: DxfTable<LTypeTableEntry>
    VPORT?: DxfTable<VPortTableEntry>
    APPID?: DxfTable<AppIdTableEntry>
    UCS?: DxfTable<UcsTableEntry>
    VIEW?: DxfTable<ViewTableEntry>
  }
  objects: {
    byName: Record<string, CommonDXFObject[]>
    byTree?: CommonDXFObject
  }
  thumbnailImage?: {
    size: number
    data: string | Buffer | Uint8Array
  }
  /** ACDSDATA section (R2013+), raw. Present only when the file has one. */
  acdsData?: AcdsData
}
