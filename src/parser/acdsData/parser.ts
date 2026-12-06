import type { DxfArrayScanner, ScannerGroup } from '../DxfArrayScanner.ts'
import { isMatched } from '../shared/isMatched.ts'
import type { AcdsData, AcdsDataGroup, AcdsRecord, AcdsSchema } from './types.ts'

/**
 * Reads the ACDSDATA section (R2013+) as raw groups. `curr` is the first
 * group after `2 ACDSDATA`; reading stops at `0 ENDSEC` (or `0 EOF`), like
 * the THUMBNAILIMAGE parser. Nothing is interpreted: binary 310 data (SAB)
 * is only joined into one hex string per run.
 */
export function parseAcdsData(
  curr: ScannerGroup,
  scanner: DxfArrayScanner,
): AcdsData {
  const result: AcdsData = { groups: [], schemas: [], records: [] }
  let groups = result.groups
  let schema: AcdsSchema | null = null
  let record: AcdsRecord | null = null
  let afterIdMarker = false

  while (!isMatched(curr, 0, 'EOF') && !isMatched(curr, 0, 'ENDSEC')) {
    if (curr.code === 0) {
      schema = record = null
      if (curr.value === 'ACDSSCHEMA') {
        schema = { groups: [] }
        result.schemas.push(schema)
        groups = schema.groups
      } else if (curr.value === 'ACDSRECORD') {
        record = { groups: [] }
        result.records.push(record)
        groups = record.groups
      } else {
        // Unknown record type: keep it with the section groups.
        groups = result.groups
        groups.push({ code: curr.code, value: curr.value })
      }
      afterIdMarker = false
    } else {
      const target = schema ?? record
      if (target && curr.code === 90 && target.groups.length === 0) {
        target.schemaIndex = curr.value
      }
      if (schema && curr.code === 1 && schema.name === undefined) {
        schema.name = curr.value
      }
      if (record && afterIdMarker && curr.code === 320 && record.entityHandle === undefined) {
        record.entityHandle = String(curr.value)
      }
      pushGroup(groups, curr)
      // `2 AcDbDs::ID` [`280 <type>`] `320 <handle>`
      afterIdMarker =
        curr.code === 2
          ? curr.value === 'AcDbDs::ID'
          : afterIdMarker && curr.code === 280
    }
    curr = scanner.next()
  }

  return result
}

// 310 chunks are joined as written (no case change), like other binary
// chunk fields. Binary DXF gives lower-case hex, ASCII DXF the file's case.
function pushGroup(groups: AcdsDataGroup[], curr: ScannerGroup) {
  const last = groups[groups.length - 1]
  if (curr.code === 310) {
    const hex = String(curr.value)
    if (last?.code === 310) last.value += hex
    else groups.push({ code: 310, value: hex })
  } else {
    groups.push({ code: curr.code, value: curr.value })
  }
}
