import { parseExtensions } from '../shared/extensions/parser.ts'
import { DXFParserSnippet, Identity } from '../shared/parserGenerator.ts'
import { XDataParserSnippets } from '../shared/xdata/parser.ts'

export const CommonObjectSnippets: DXFParserSnippet[] = [
  // xdata (1001 ...) at the end of any object, e.g. LAYOUT `ACAD_PSEXT`
  ...XDataParserSnippets,
  {
    code: 330,
    name: 'ownerObjectId',
    parser: Identity,
  },
  {
    code: 102, // {ACAD_XDICTIONARY
    parser: parseExtensions,
  },
  {
    code: 102, // {ACAD_REACTORS
    parser: parseExtensions,
  },
  {
    code: 102, // {application_name
    parser: parseExtensions,
  },
  {
    code: 5,
    name: 'handle',
    parser: Identity,
  },
]
