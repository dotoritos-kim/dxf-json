import type { DxfArrayScanner, ScannerGroup } from '../../DxfArrayScanner.ts'
import {
  DXFParserSnippet,
  Identity,
  PointParser,
  createRecordParser,
} from '../../shared/parserGenerator.ts'
import { CommonEntitySnippets } from '../shared.ts'
import type { FaceEntity } from './types.ts'

const FaceEntityParserSnippets: DXFParserSnippet[] = [
  {
    // Invisible edge flags (bit-coded, see FaceEdgeInvisibility). Raw value.
    code: 70,
    name: 'invisibleEdges',
    parser: Identity,
  },
  {
    code: 13,
    name: 'vertices.3',
    parser: PointParser,
  },
  {
    code: 12,
    name: 'vertices.2',
    parser: PointParser,
  },
  {
    code: 11,
    name: 'vertices.1',
    parser: PointParser,
  },
  {
    code: 10,
    name: 'vertices.0',
    parser: PointParser,
  },
  {
    code: 100,
    name: 'subclassMarker',
    parser: Identity,
  },
  ...CommonEntitySnippets,
]

export class FaceEntityParser {
  static ForEntityName = '3DFACE'

  private parser = createRecordParser(FaceEntityParserSnippets)

  parseEntity(scanner: DxfArrayScanner, curr: ScannerGroup): FaceEntity {
    const entity = {} as any
    this.parser(curr, scanner, entity)
    return entity
  }
}
