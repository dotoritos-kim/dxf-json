import {
  DXFParserSnippet,
  Identity,
  PointParser,
} from '../../shared/parserGenerator.ts'
import { PlotSettingsSnippets } from '../plotSettings/parser.ts'

// Snippet이 code별로 스택에 들어가기 때문에 일부로 역순으로 적음
export const LayoutSnippets: DXFParserSnippet[] = [
  {
    code: 346,
    name: 'orthographicUcsId',
    parser: Identity,
  },
  {
    code: 345,
    name: 'namedUcsId',
    parser: Identity,
  },
  {
    code: 331,
    name: 'viewportId',
    parser: Identity,
  },
  {
    code: 76,
    name: 'orthographicType',
    parser: Identity,
  },
  {
    code: 17,
    name: 'ucsYAxis',
    parser: PointParser,
  },
  {
    code: 16,
    name: 'ucsXAxis',
    parser: PointParser,
  },
  {
    code: 13,
    name: 'ucsOrigin',
    parser: PointParser,
  },
  {
    code: 146,
    name: 'elevation',
    parser: Identity,
  },
  {
    code: 15,
    name: 'maxExtent',
    parser: PointParser,
  },
  {
    code: 14,
    name: 'minExtent',
    parser: PointParser,
  },
  {
    code: 12,
    name: 'insertionPoint',
    parser: PointParser,
  },
  {
    code: 11,
    name: 'maxLimit',
    parser: PointParser,
  },
  {
    code: 10,
    name: 'minLimit',
    parser: PointParser,
  },
  {
    code: 71,
    name: 'tabOrder',
    parser: Identity,
  },
  {
    code: 70,
    name: 'controlFlag',
    parser: Identity,
  },
  {
    code: 1,
    name: 'layoutName',
    parser: Identity,
  },
  {
    code: 100,
    name: 'subclassMarker',
    parser: Identity,
  },
  ...PlotSettingsSnippets,
  // 330 appears twice in a LAYOUT: the owner (common object data, before any
  // subclass marker) and the paper space block record (inside AcDbLayout).
  // Decide by position, i.e. by the subclass the group sits in, not by
  // occurrence order: dxflib/QCAD write only the AcDbLayout 330.
  // The first value of each wins, same as other repeated groups.
  {
    code: 330,
    isMultiple: true,
    parser(curr, _scanner, target) {
      const field =
        target.subclassMarker === 'AcDbLayout'
          ? 'paperSpaceTableId'
          : 'ownerObjectId'
      if (!Object.prototype.hasOwnProperty.call(target, field)) {
        target[field] = curr.value
      }
    },
  },
]
