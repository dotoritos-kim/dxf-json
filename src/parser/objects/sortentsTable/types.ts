import type { CommonDXFObject } from '../types.ts'

export interface SortentsTableEntry {
  /** Group code 331: soft pointer to an entity */
  entityId: string
  /** Group code 5 (following 331): sort handle of that entity */
  sortHandle?: string
}

/**
 * SORTENTSTABLE object (draw order).
 *
 * Reference: AutoCAD DXF Reference, OBJECTS > SORTENTSTABLE
 */
export interface SortentsTableDXFObject extends CommonDXFObject {
  /** Group code 100: `AcDbSortentsTable` */
  subclassMarker: 'AcDbSortentsTable'
  /** Group code 330 after the subclass marker: owner block record (`*Model_Space` / `*Paper_Space`) */
  blockRecordSoftId?: string
  /** Pairs of 331 / 5 in file order */
  entries?: SortentsTableEntry[]
}
