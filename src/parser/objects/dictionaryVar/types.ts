import type { CommonDXFObject } from '../types.ts'

/**
 * DICTIONARYVAR object. The variable name is the key of the owning
 * dictionary entry (e.g. `CANNOSCALE` in `AcDbVariableDictionary`).
 *
 * Reference: AutoCAD DXF Reference, OBJECTS > DICTIONARYVAR
 */
export interface DictionaryVarDXFObject extends CommonDXFObject {
  /** Group code 100: `DictionaryVariables` */
  subclassMarker: 'DictionaryVariables'
  /** Group code 280: object schema number (currently 0) */
  schemaNumber?: number
  /** Group code 1: value of the variable (always a string) */
  value?: string
}
