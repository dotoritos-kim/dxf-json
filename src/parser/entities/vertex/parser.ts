import { generateIntegers } from '../../../utlis.ts'
import type { DxfArrayScanner, ScannerGroup } from '../../DxfArrayScanner.ts'
import {
  createRecordParser,
  DXFParserSnippet,
  Identity,
} from '../../shared/parserGenerator.ts'
import { CommonEntitySnippets } from '../shared.ts'
import type { VertexEntity } from './types.ts'

const DefaultVertexEntity = {
  startWidth: 0,
  endWidth: 0,
  bulge: 0,
  tangentDirection: 0,
}

const VertextParserSnippets: DXFParserSnippet[] = [
  {
    code: 91,
    name: 'id',
    parser: Identity,
  },
  {
    code: [...generateIntegers(71, 75)],
    name: 'faces',
    isMultiple: true, // isMultiple이 참이면 code가 달라도 동일한 곳에 넣어줌
    parser: Identity,
  },
  {
    code: 50,
    name: 'tangentDirection',
    parser: Identity,
  },
  {
    code: 70,
    name: 'flag',
    parser: Identity,
  },
  {
    code: 42,
    name: 'bulge',
    parser: Identity,
  },
  {
    // `endWidth` defaults to 0; `hasEndWidth` tells that 41 was written, so
    // a written 0 can be told apart from "use the POLYLINE default width"
    code: 41,
    name: 'endWidth',
    parser(curr, _, entity) {
      entity.hasEndWidth = true
      return curr.value
    },
  },
  {
    // see 41
    code: 40,
    name: 'startWidth',
    parser(curr, _, entity) {
      entity.hasStartWidth = true
      return curr.value
    },
  },
  {
    code: 30,
    name: 'z',
    parser: Identity,
  },
  {
    code: 20,
    name: 'y',
    parser: Identity,
  },
  {
    code: 10,
    name: 'x',
    parser: Identity,
  },
  {
    code: 100,
    name: 'subclassMarker',
    parser: Identity,
  },
  {
    code: 100, // skip for AcDbVertex
  },
  ...CommonEntitySnippets,
]

export class VertexParser {
  static ForEntityName = 'VERTEX'
  private parser = createRecordParser(
    VertextParserSnippets,
    DefaultVertexEntity,
  )

  parseEntity(scanner: DxfArrayScanner, curr: ScannerGroup) {
    const entity = {} as any
    this.parser(curr, scanner, entity)
    return entity as VertexEntity
  }
}
