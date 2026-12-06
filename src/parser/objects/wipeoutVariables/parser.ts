import {
  type DXFParserSnippet,
  Identity,
} from '../../shared/parserGenerator.ts'
import { CommonObjectSnippets } from '../shared.ts'

/** WIPEOUTVARIABLES object (AcDbWipeoutVariables). */
export const WipeoutVariablesSnippets: DXFParserSnippet[] = [
  { code: 70, name: 'displayImageFrame', parser: Identity },
  { code: 100, name: 'subclassMarker', parser: Identity },
  ...CommonObjectSnippets,
]
