import {
  createRecordParser,
  type DXFParserSnippet,
} from '../shared/parserGenerator.ts'
import { MTextEntityParserSnippets } from './mtext/parser.ts'
import { CommonEntitySnippets } from './shared.ts'

/** MTEXT groups only: no `101` handling and no common entity groups. */
const EmbeddedMTextSnippets: DXFParserSnippet[] = MTextEntityParserSnippets.filter(
  (snippet) => snippet.code !== 101 && !CommonEntitySnippets.includes(snippet),
)

const parseEmbeddedMText = createRecordParser(EmbeddedMTextSnippets)

/**
 * `101 Embedded Object` of a multiline ATTRIB / ATTDEF: the rest of the
 * record is the attribute's MTEXT. Its groups are read into `embeddedMText`
 * with the MTEXT field names (`insertionPoint` 10, `direction` 11,
 * `height` 40, `width` 41, `annotationHeight` 46, `attachmentPoint` 71,
 * `drawingDirection` 72, `text` 1/3, `lineSpacingStyle` 73,
 * `lineSpacing` 44, `rotation` 50, ...), so they never replace the
 * attribute's own fields. No default values are added.
 */
export const EmbeddedMTextSnippet: DXFParserSnippet = {
  code: 101,
  parser(_curr, scanner, entity) {
    const next = scanner.next()
    if (next.code === 0) {
      scanner.rewind()
      return
    }
    const embedded: Record<string, unknown> = {}
    parseEmbeddedMText(next, scanner, embedded)
    entity.embeddedMText = embedded
  },
}
