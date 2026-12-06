import {
  createRecordParser,
  DXFParserSnippet,
  Identity,
  ToBoolean,
} from '../../shared/parserGenerator.ts'
import { XDataParserSnippets } from '../../shared/xdata/parser.ts'
import { CommonTableEntryParserSnippets } from '../shared.ts'

const LayerTableParserSnippets: DXFParserSnippet[] = [
  ...XDataParserSnippets,
  {
    code: 440,
    name: 'transparency',
    parser: Identity,
  },
  {
    code: 430,
    name: 'colorName',
    parser: Identity,
  },
  {
    code: 420,
    name: 'trueColor',
    parser: Identity,
  },
  {
    code: 348,
    name: 'unknown348HardId',
    parser: Identity,
  },
  {
    code: 347,
    name: 'materialObjectId',
    parser: Identity,
  },
  {
    code: 390,
    name: 'plotStyleNameObjectId',
    parser: Identity,
  },
  {
    code: 370,
    name: 'lineweight',
    parser: Identity,
  },
  {
    code: 290,
    name: 'isPlotting',
    parser: ToBoolean,
  },
  {
    code: 6,
    name: 'lineType',
    parser: Identity,
  },
  {
    code: 62,
    name: 'colorIndex',
    parser: Identity,
  },
  {
    code: 70,
    name: 'standardFlag',
    parser: Identity,
  },
  {
    code: 2,
    name: 'name',
    parser: Identity,
  },
  {
    code: 100,
    name: 'subclassMarker',
    parser: Identity,
  },
  ...CommonTableEntryParserSnippets,
]

export const parseLayerTable = createRecordParser(LayerTableParserSnippets)
