import {
  type DXFParserSnippet,
  Identity,
  ToBoolean,
} from '../../shared/parserGenerator.ts'
import { CommonObjectSnippets } from '../shared.ts'

/** SCALE object (AcDbScale). Values are stored as read; no interpretation. */
export const ScaleSnippets: DXFParserSnippet[] = [
  { code: 290, name: 'isUnitScale', parser: ToBoolean },
  { code: 141, name: 'drawingUnits', parser: Identity },
  { code: 140, name: 'paperUnits', parser: Identity },
  { code: 300, name: 'scaleName', parser: Identity },
  { code: 70, name: 'flag', parser: Identity },
  { code: 100, name: 'subclassMarker', parser: Identity },
  ...CommonObjectSnippets,
]
