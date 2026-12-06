import type { DxfArrayScanner, ScannerGroup } from '../../DxfArrayScanner.ts'
import {
  createRecordParser,
  DXFParserSnippet,
  Identity,
  ToBoolean,
} from '../../shared/parserGenerator.ts'
import { CommonEntitySnippets, createLongStringSnippet } from '../shared.ts'
import type { RegionEntity } from './types.ts'

const RegionEntityParserSnippets: DXFParserSnippet[] = [
  {
    code: 2,
    name: 'guid',
    parser: Identity,
  },
  {
    code: 290,
    name: 'hasRevisionGuid',
    parser: ToBoolean,
  },
  ...createLongStringSnippet('data', 'dataLines'),
  {
    code: 70,
    name: 'version',
    parser: Identity,
  },
  {
    code: 100,
    name: 'subclassMarker',
    parser: Identity,
  },
  ...CommonEntitySnippets,
]

export class RegionEntityParser {
  static ForEntityName = 'REGION'
  private parser = createRecordParser(RegionEntityParserSnippets)

  parseEntity(scanner: DxfArrayScanner, curr: ScannerGroup) {
    const entity = {} as any
    this.parser(curr, scanner, entity)
    return entity as RegionEntity
  }
}
