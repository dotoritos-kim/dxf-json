import type { DxfArrayScanner, ScannerGroup } from '../../DxfArrayScanner.ts'
import {
  createRecordParser,
  DXFParserSnippet,
  Identity,
  PointParser,
} from '../../shared/parserGenerator.ts'
import { CommonEntitySnippets } from '../shared.ts'
import type { Ole2FrameEntity } from './types.ts'

const Ole2FrameEntityParserSnippets: DXFParserSnippet[] = [
  {
    code: 1,
    name: 'endMarker',
    parser: Identity,
  },
  {
    code: 310,
    name: 'binaryData',
    isMultiple: true,
    isReducible: true,
    parser: (curr, _, entity) => (entity.binaryData ?? '') + curr.value,
  },
  {
    code: 90,
    name: 'binaryDataLength',
    parser: Identity,
  },
  {
    code: 72,
    name: 'tileMode',
    parser: Identity,
  },
  {
    // 73: OLE object quality (0 = monochrome, 1 = low graphics,
    // 2 = high graphics). Written by AutoCAD, not in the DXF reference table.
    code: 73,
    name: 'oleQuality',
    parser: Identity,
  },
  {
    code: 71,
    name: 'oleObjectType',
    parser: Identity,
  },
  {
    code: 11,
    name: 'lowerRightCorner',
    parser: PointParser,
  },
  {
    code: 10,
    name: 'upperLeftCorner',
    parser: PointParser,
  },
  {
    code: 3,
    name: 'programName',
    parser: Identity,
  },
  {
    code: 70,
    name: 'version',
    parser: Identity,
  },
  {
    // separate context so 310 after the subclass marker is OLE data,
    // not the common proxy graphics (proxyEntity)
    code: 100,
    name: 'subclassMarker',
    parser: Identity,
    pushContext: true,
  },
  ...CommonEntitySnippets,
]

export class Ole2FrameEntityParser {
  static ForEntityName = 'OLE2FRAME'
  private parser = createRecordParser(Ole2FrameEntityParserSnippets)

  parseEntity(scanner: DxfArrayScanner, curr: ScannerGroup) {
    const entity = {} as any
    this.parser(curr, scanner, entity)
    return entity as Ole2FrameEntity
  }
}
