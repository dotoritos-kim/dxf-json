/** One raw group of the ACDSDATA section. Consecutive 310 groups are joined. */
export interface AcdsDataGroup {
  code: number
  value: any
}

/** An `ACDSSCHEMA` record, kept as read. */
export interface AcdsSchema {
  /** Group 90: schema index */
  schemaIndex?: number
  /** Group 1: schema name, e.g. `AcDb3DSolid_ASM_Data` */
  name?: string
  /** Every group of the record in file order (the leading `0` excluded). */
  groups: AcdsDataGroup[]
}

/** An `ACDSRECORD` record, kept as read. Binary data (SAB) is not decoded. */
export interface AcdsRecord {
  /** Group 90: index of the schema this record follows */
  schemaIndex?: number
  /** Group 320 following `2 AcDbDs::ID`: handle of the owning entity */
  entityHandle?: string
  /**
   * Every group of the record in file order (the leading `0` excluded).
   * A run of consecutive 310 groups is joined into one group whose value is
   * the concatenated hex string.
   */
  groups: AcdsDataGroup[]
}

/** The ACDSDATA section (R2013+), e.g. ACIS data of 3DSOLID/REGION/BODY/SURFACE. */
export interface AcdsData {
  /** Groups between `2 ACDSDATA` and the first record (e.g. 70, 71). */
  groups: AcdsDataGroup[]
  schemas: AcdsSchema[]
  records: AcdsRecord[]
}
