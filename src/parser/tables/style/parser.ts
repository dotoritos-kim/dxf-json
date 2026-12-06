import {
  createRecordParser,
  DXFParserSnippet,
  Identity,
} from '../../shared/parserGenerator.ts'
import { CommonTableEntryParserSnippets } from '../shared.ts'
import { parseXData } from '../../shared/xdata/parser.ts'

const StyleTableParserSnippets: DXFParserSnippet[] = [
  {
    code: 4,
    name: 'bigFont',
    parser: Identity,
  },
  {
    code: 3,
    name: 'font',
    parser: Identity,
  },
  {
    code: 42,
    name: 'lastHeight',
    parser: Identity,
  },
  {
    code: 71,
    name: 'textGenerationFlag',
    parser: Identity,
  },
  {
    code: 50,
    name: 'obliqueAngle',
    parser: Identity,
  },
  {
    code: 41,
    name: 'widthFactor',
    parser: Identity,
  },
  {
    code: 40,
    name: 'fixedTextHeight',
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
  {
    // xdata, kept in `xdata` like every table entry. `extendedFont` (the
    // first 1000 string, e.g. `ACAD` / `Arial`) is filled from it as before.
    // Listed last so it is used instead of the common xdata snippet.
    code: 1001,
    name: 'xdata',
    isMultiple: true,
    parser(curr, scanner, entity) {
      const xdata = parseXData(curr, scanner)
      if (entity.extendedFont === undefined) {
        const font = xdata.value.find((v) => typeof v === 'string')
        if (font !== undefined) entity.extendedFont = font
      }
      return xdata
    },
  },
]

export const parseStyleTable = createRecordParser(StyleTableParserSnippets)
