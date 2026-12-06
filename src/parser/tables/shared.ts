import { DXFParserSnippet, Identity } from '../shared/parserGenerator.ts'
import { isMatched } from '../shared/isMatched.ts'
import { XDataParserSnippets } from '../shared/xdata/parser.ts'

export const CommonTableEntryParserSnippets: DXFParserSnippet[] = [
  // xdata (1001 ...) at the end of any table entry
  ...XDataParserSnippets,
  {
    code: 100,
    name: 'subclassMarker',
    parser: Identity,
  },
  {
    code: 330,
    name: 'ownerObjectId',
    parser: Identity,
  },
  {
    code: 102,
    isMultiple: true,
    parser(curr, scanner) {
      while (!isMatched(curr, 0, 'EOF') && !isMatched(curr, 102, '}')) {
        curr = scanner.next()
      }
    },
  },
  {
    // DIMSTYLE만 예외적으로 미적용
    code: 5,
    name: 'handle',
    parser: Identity,
  },
]
