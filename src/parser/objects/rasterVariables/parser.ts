import {
  type DXFParserSnippet,
  Identity,
} from '../../shared/parserGenerator.ts'
import { CommonObjectSnippets } from '../shared.ts'

/** RASTERVARIABLES object (AcDbRasterVariables). */
export const RasterVariablesSnippets: DXFParserSnippet[] = [
  { code: 72, name: 'units', parser: Identity },
  { code: 71, name: 'imageDisplayQuality', parser: Identity },
  { code: 70, name: 'displayImageFrame', parser: Identity },
  { code: 90, name: 'classVersion', parser: Identity },
  { code: 100, name: 'subclassMarker', parser: Identity },
  ...CommonObjectSnippets,
]
