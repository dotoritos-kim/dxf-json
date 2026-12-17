import type { DxfArrayScanner } from './DxfArrayScanner.ts'
import { parseHeader } from './header/parser.ts'
import { parseDxfClasses } from './classes/parser.ts'
import { parseTables } from './tables/parser.ts'
import { parseBlocks } from './blocks/parser.ts'
import { parseEntities } from './entities/parser.ts'
import { parseObjects } from './objects/parser.ts'
import { parseThumbnailImage } from './thumbnailImage/parser.ts'
import { parseAcdsData } from './acdsData/parser.ts'
import { isMatched } from './shared/isMatched.ts'
import type { ParsedDxf } from './types.ts'
import type { DxfHeader } from '../types/dxfHeader.ts'

/** Thumbnail image output format (see `DxfParserOptions.thumbnailImageFormat`). */
export type ThumbnailImageFormat = 'base64' | 'hex' | 'buffer'

/** Returns an empty {@link ParsedDxf} skeleton. */
export function createEmptyDxf(): ParsedDxf {
  return {
    // Only the header is cast: it is filled from the file, so its default
    // variables are not known here. Every other field is checked, so a field
    // added to ParsedDxf cannot be left out by mistake.
    header: {} as DxfHeader,
    // Stays [] when the file has no CLASSES section or no CLASS record;
    // parseDxfClasses appends to it.
    classes: [],
    blocks: {},
    entities: [],
    tables: {},
    objects: {
      byName: {},
      byTree: undefined,
    },
  }
}

/**
 * Top-level DXF loop: reads groups from `scanner` until `0 EOF` and fills
 * `dxf` section by section. Shared by {@link DxfParser} and
 * `DxfStreamParser` so both produce the same result.
 */
export function parseDxfInto(
  dxf: ParsedDxf,
  scanner: DxfArrayScanner,
  thumbnailImageFormat: ThumbnailImageFormat = 'base64',
): void {
  let curr = scanner.next()

  while (!isMatched(curr, 0, 'EOF')) {
    if (isMatched(curr, 0, 'SECTION')) {
      curr = scanner.next()
      if (curr.code === 2) {
        parseSectionInto(dxf, curr.value as string, scanner, thumbnailImageFormat)
      }
    }
    curr = scanner.next()
  }
}

/**
 * Parses the body of section `name` (the scanner is just after the
 * `2 <name>` group) into `dxf`. Unknown section names are ignored.
 * @returns whether `name` is a known section.
 */
export function parseSectionInto(
  dxf: ParsedDxf,
  name: string,
  scanner: DxfArrayScanner,
  thumbnailImageFormat: ThumbnailImageFormat = 'base64',
): boolean {
  switch (name) {
    case 'HEADER':
      dxf.header = parseHeader(scanner.next(), scanner)
      return true
    case 'CLASSES':
      parseDxfClasses(scanner.next(), scanner, dxf)
      return true
    case 'BLOCKS':
      dxf.blocks = parseBlocks(scanner.next(), scanner)
      return true
    case 'ENTITIES':
      dxf.entities = parseEntities(scanner.next(), scanner)
      return true
    case 'TABLES':
      dxf.tables = parseTables(scanner.next(), scanner)
      return true
    case 'OBJECTS':
      dxf.objects = parseObjects(scanner.next(), scanner)
      return true
    case 'THUMBNAILIMAGE':
      dxf.thumbnailImage = parseThumbnailImage(
        scanner.next(),
        scanner,
        thumbnailImageFormat,
      )
      return true
    case 'ACDSDATA':
      dxf.acdsData = parseAcdsData(scanner.next(), scanner)
      return true
  }
  return false
}
