import type { CommonDXFObject } from '../types.ts'
import type { RecordCloneFlag } from '../consts.ts'

export interface DictionaryDXFObject extends CommonDXFObject {
  subclassMarker: 'AcDbDictionary'
  isHardOwned?: boolean
  recordCloneFlag?: RecordCloneFlag
  entries: { name: string; objectSoftId?: string; objectHardId?: string }[]
}

export interface DictionaryWithDefaultDXFObject extends DictionaryDXFObject {
  /** Group code 340: hard pointer to the default object */
  defaultObjectHardId?: string
}
