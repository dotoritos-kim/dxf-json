import {
  type DXFParserSnippet,
  Identity,
} from '../../shared/parserGenerator.ts'
import { CommonObjectSnippets } from '../shared.ts'
import type { SortentsTableEntry } from './types.ts'

/**
 * SORTENTSTABLE object (AcDbSortentsTable).
 *
 * Group 331 (entity handle) is followed by group 5 (sort handle). The pair is
 * read here so the repeated code 5 is not confused with the object handle.
 */
export const SortentsTableSnippets: DXFParserSnippet[] = [
  {
    code: 331,
    name: 'entries',
    isMultiple: true,
    parser(curr, scanner) {
      const entry: SortentsTableEntry = { entityId: curr.value as string }
      const next = scanner.next()
      if (next.code === 5) {
        entry.sortHandle = next.value as string
      } else {
        scanner.rewind()
      }
      return entry
    },
  },
  // second 330 (after the subclass marker): owner block record
  { code: 330, name: 'blockRecordSoftId', parser: Identity },
  { code: 100, name: 'subclassMarker', parser: Identity },
  ...CommonObjectSnippets,
]
