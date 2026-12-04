import {
  type DXFParserSnippet,
  Identity,
} from '../../shared/parserGenerator.ts'
import { CommonObjectSnippets } from '../shared.ts'

/** DICTIONARYVAR object (DictionaryVariables). */
export const DictionaryVarSnippets: DXFParserSnippet[] = [
  { code: 1, name: 'value', parser: Identity },
  { code: 280, name: 'schemaNumber', parser: Identity },
  { code: 100, name: 'subclassMarker', parser: Identity },
  ...CommonObjectSnippets,
]
