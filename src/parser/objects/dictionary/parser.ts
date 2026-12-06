import {
  DXFParserSnippet,
  Identity,
  ToBoolean,
} from '../../shared/parserGenerator.ts'
import { CommonObjectSnippets } from '../shared.ts'
import type { DictionaryDXFObject } from './types.ts'

export const DictionarySnippets: DXFParserSnippet[] = [
  {
    code: 3,
    name: 'entries',
    parser: (curr, scanner) => {
      const entry = {
        name: curr.value,
      } as DictionaryDXFObject['entries'][0]

      curr = scanner.next()

      if (curr.code === 350) {
        entry.objectSoftId = curr.value
      } else if (curr.code === 360) {
        entry.objectHardId = curr.value
      } else {
        // 만약 본인 토큰 아니면 스트림에 되돌려놔야 함
        scanner.rewind()
      }

      return entry
    },
    isMultiple: true,
  },
  {
    code: 281,
    name: 'recordCloneFlag',
    parser: Identity,
  },
  {
    code: 280,
    name: 'isHardOwned',
    parser: ToBoolean,
  },
  {
    code: 100,
    name: 'subclassMarker',
    parser: Identity,
  },
  ...CommonObjectSnippets,
]

/**
 * ACDBDICTIONARYWDFLT (DXF name of DICTIONARYWDFLT): a DICTIONARY (AcDbDictionary) followed by
 * `100 AcDbDictionaryWithDefault` and `340` (hard pointer to the default object).
 */
export const DictionaryWithDefaultSnippets: DXFParserSnippet[] = [
  {
    // second marker `100 AcDbDictionaryWithDefault`; `subclassMarker` keeps
    // the first one (AcDbDictionary)
    code: 100,
  },
  {
    code: 340,
    name: 'defaultObjectHardId',
    parser: Identity,
  },
  ...DictionarySnippets,
]
