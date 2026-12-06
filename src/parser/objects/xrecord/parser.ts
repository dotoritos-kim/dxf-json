import {
  type DXFParserSnippet,
  Identity,
} from '../../shared/parserGenerator.ts'
import { CommonObjectSnippets } from '../shared.ts'

/*
  XRECORD OBJECT has no fixed form.
  It may contain whatever between 1 ~ 369 except 5 and 105 indefinetly.
  For more information, see https://help.autodesk.com/view/OARX/2018/ENU/?guid=GUID-24668FAF-AE03-41AE-AFA4-276C3692827F
*/
export const XRecordDXFObjectSnippet: DXFParserSnippet[] = [
  {
    code: 280,
    name: 'cloneFlag',
    parser(curr, scanner, entity) {
      const flag = curr.value as number

      curr = scanner.next()
      entity.data = []

      while (checkXRecordGroup(curr.code)) {
        entity.data.push(curr)
        curr = scanner.next()
      }

      scanner.rewind()
      return flag
    },
  },
  {
    code: 100,
    name: 'subclassMarker',
    parser(curr, scanner, entity) {
      // 280 (clone flag) is optional. When it is missing, the data groups
      // follow the subclass marker directly.
      const next = scanner.next()
      if (next.code !== 280 && checkXRecordGroup(next.code) && !entity.data) {
        entity.data = []
        let g = next
        while (checkXRecordGroup(g.code)) {
          entity.data.push(g)
          g = scanner.next()
        }
      }
      scanner.rewind()
      return curr.value
    },
  },
  ...CommonObjectSnippets,
]

function checkXRecordGroup(code: number): boolean {
  return 1 <= code && code <= 369 && code !== 5 && code !== 105
}
