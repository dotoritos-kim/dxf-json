import type { DxfArrayScanner, ScannerGroup } from '../DxfArrayScanner.ts'
import {
  createParser,
  createRecordParser,
  DXFParserSnippet,
} from '../shared/parserGenerator.ts'
import { LayoutSnippets } from './layout/parser.ts'
import { PlotSettingsSnippets } from './plotSettings/parser.ts'
import {
  DictionarySnippets,
  DictionaryWithDefaultSnippets,
} from './dictionary/parser.ts'
import { XRecordDXFObjectSnippet } from './xrecord/parser.ts'
import { ScaleSnippets } from './scale/parser.ts'
import { DictionaryVarSnippets } from './dictionaryVar/parser.ts'
import { WipeoutVariablesSnippets } from './wipeoutVariables/parser.ts'
import { RasterVariablesSnippets } from './rasterVariables/parser.ts'
import { SortentsTableSnippets } from './sortentsTable/parser.ts'
import { CommonObjectSnippets } from './shared.ts'
import { SpatialFilterSnippets } from './spatial_filter/parser.ts'
import { ImageDefSnippets } from './imageDef/parser.ts'
import { MLeaderStyleSnippets } from './mleaderStyle/parser.ts'
import { MLineStyleSnippets } from './mlineStyle/parser.ts'
import { GroupSnippets } from './group/parser.ts'
import { LayerFilterSnippets } from './layer_filter/parser.ts'
import { LayerIndexSnippets } from './layer_index/parser.ts'
import { DimAssocSnippets } from './dimassoc/parser.ts'
import { classify } from '../../utlis.ts'

const ObjectSchemas: Record<string, DXFParserSnippet[]> = {
  LAYOUT: LayoutSnippets,
  PLOTSETTINGS: PlotSettingsSnippets,
  DICTIONARY: DictionarySnippets,
  SPATIAL_FILTER: SpatialFilterSnippets,
  IMAGEDEF: ImageDefSnippets,
  MLEADERSTYLE: MLeaderStyleSnippets,
  MLINESTYLE: MLineStyleSnippets,
  GROUP: GroupSnippets,
  LAYER_FILTER: LayerFilterSnippets,
  LAYER_INDEX: LayerIndexSnippets,
  DIMASSOC: DimAssocSnippets,
  ACDBDICTIONARYWDFLT: DictionaryWithDefaultSnippets,
  XRECORD: XRecordDXFObjectSnippet,
  SCALE: ScaleSnippets,
  DICTIONARYVAR: DictionaryVarSnippets,
  WIPEOUTVARIABLES: WipeoutVariablesSnippets,
  RASTERVARIABLES: RasterVariablesSnippets,
  SORTENTSTABLE: SortentsTableSnippets,
}

/**
 * Values for fields whose groups may all be absent, so that the field matches
 * its declared type. An empty dictionary writes no 3/350 pairs.
 */
const ObjectDefaults: Record<string, object> = {
  DICTIONARY: { entries: [] },
  ACDBDICTIONARYWDFLT: { entries: [] },
}

export function parseObjects(curr: ScannerGroup, scanner: DxfArrayScanner) {
  const result = [] as any[]

  while (curr.code !== 0 || !['EOF', 'ENDSEC'].includes(curr.value)) {
    const objectName = curr.value as string
    // Object types without a dedicated parser still keep their common
    // fields (handle, ownerObjectId, 102 extensions) instead of being dropped.
    const hasDedicatedParser = Object.prototype.hasOwnProperty.call(
      ObjectSchemas,
      objectName,
    )
    const snippets = hasDedicatedParser
      ? ObjectSchemas[objectName]
      : CommonObjectSnippets

    if (curr.code === 0 && snippets?.length) {
      // objects without a dedicated parser also keep every other group raw
      // in `groups` ({ code, value }, file order)
      const parser = createRecordParser(
        snippets,
        Object.prototype.hasOwnProperty.call(ObjectDefaults, objectName)
          ? ObjectDefaults[objectName]
          : undefined,
        hasDedicatedParser ? {} : { skippedGroupsField: 'groups' },
      )
      const parsedObject = { name: objectName } as any

      curr = scanner.next()

      if (parser(curr, scanner, parsedObject)) {
        result.push(parsedObject)
        // 객체가 EOF 직전에 끝나면(ENDSEC 누락) peek 가 throw 하므로 EOF 로 종료
        curr = scanner.isEOF() ? { code: 0, value: 'EOF' } : scanner.peek()
      } else {
        curr = scanner.next()
      }
    } else {
      curr = scanner.next()
    }
  }

  return {
    byName: classify(result, ({ name }) => name),
  }
}
