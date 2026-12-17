import type { XData } from '../shared/xdata/types.ts'

export interface DxfTable<T extends CommonDxfTableEntry> {
  subclassMarker?: 'AcDbSymbolTable'
  name: string
  handle?: string
  ownerDictionaryIds?: string[]
  ownerObjectId?: string
  maxNumberOfEntries: number
  entries: T[]
}

export interface CommonDxfTableEntry {
  handle?: string
  ownerObjectId?: string
  /** Extended data (group 1001 and following) at the end of the entry. */
  xdata?: XData[]
}
