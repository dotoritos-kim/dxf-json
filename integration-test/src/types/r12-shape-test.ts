/*
  Compile-time checks: what the parser returns for an R12 (or other valid but
  sparse) file must be assignable to the public types. This file only has to
  type check (`npm run typetest`); it is never run.
*/

import type {
  BlockRecordTableEntry,
  CommonDxfEntity,
  DictionaryDXFObject,
  DimStylesTableEntry,
  DxfBlock,
  DxfTable,
  LayerTableEntry,
  LTypeTableEntry,
  NonOrthographicUcsTableEntry,
  VPortTableEntry,
} from 'dxf-json'

// R12 table header: no 5, 330 or 100.
export const r12Table: DxfTable<LayerTableEntry> = {
  name: 'LAYER',
  maxNumberOfEntries: 1,
  entries: [
    // R12 layer: no handle, owner, subclass marker, plotting flag or lineweight
    { name: '0', standardFlag: 0, colorIndex: 7, lineType: 'CONTINUOUS' },
  ],
}

export const r12LineType: LTypeTableEntry = {
  name: 'CONTINUOUS',
  standardFlag: 0,
  description: 'Solid line',
  numberOfLineTypes: 0,
  totalPatternLength: 0,
}

// R12 DIMSTYLE writes a subset of the variables.
export const r12DimStyle: DimStylesTableEntry = {
  name: 'STANDARD',
  standardFlag: 0,
  DIMFXLON: true,
  DIMTXTDIRECTION: false,
}

export const vport: Pick<VPortTableEntry, 'frozenLayers' | 'ambientColor'> = {
  frozenLayers: [],
  ambientColor: 'RGB:51,62,75',
}

export const ucs: Pick<NonOrthographicUcsTableEntry, 'isOrthographic' | 'orthographicType' | 'orthographicOrigin'> = {
  isOrthographic: false,
  orthographicType: 1,
  orthographicOrigin: { x: 5, y: 0, z: 0 },
}

// R12 block: number handle, no name2, xrefPath or ownerHandle.
export const r12Block: DxfBlock = {
  type: 0,
  name: 'DOOR',
  handle: 0,
  layer: '0',
  position: { x: 0, y: 0, z: 0 },
  paperSpace: false,
}

export const generatedHandle: CommonDxfEntity['handle'] = 3

export const emptyDictionary: DictionaryDXFObject = {
  name: 'DICTIONARY',
  handle: 'C',
  ownerObjectId: '0',
  subclassMarker: 'AcDbDictionary',
  entries: [],
}

// R13/R14 block record: no 340 layout pointer (R2000+).
export const r14BlockRecord: BlockRecordTableEntry = {
  handle: '1F',
  subclassMarker: 'AcDbBlockTableRecord',
  name: '*MODEL_SPACE',
}
