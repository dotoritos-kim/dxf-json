import { BoundaryPathEdgeType } from '../../../../consts/hatch.ts'
import { parsePoint } from '../../../shared/parsePoint.ts'
import type { DxfArrayScanner } from '../../../DxfArrayScanner.ts'
import {
  createParser,
  DXFParserSnippet,
  Identity,
  PointParser,
  ToBoolean,
} from '../../../shared/parserGenerator.ts'
import { CommonBoundaryPathDataSnippets } from './shared.ts'

export const LineEdgeSnippets: DXFParserSnippet[] = [
  {
    code: 11,
    name: 'end',
    parser: PointParser,
  },
  {
    code: 10,
    name: 'start',
    parser: PointParser,
  },
]

export const CircularEdgeSnippets: DXFParserSnippet[] = [
  {
    code: 73,
    name: 'isCCW',
    parser: ToBoolean,
  },
  {
    code: 51,
    name: 'endAngle',
    parser: Identity,
  },
  {
    code: 50,
    name: 'startAngle',
    parser: Identity,
  },
  {
    code: 40,
    name: 'radius',
    parser: Identity,
  },
  {
    code: 10,
    name: 'center',
    parser: PointParser,
  },
]

export const EllipseEdgeSnippets: DXFParserSnippet[] = [
  {
    code: 73,
    name: 'isCCW',
    parser: ToBoolean,
  },
  {
    code: 51,
    name: 'endAngle',
    parser: Identity,
  },
  {
    code: 50,
    name: 'startAngle',
    parser: Identity,
  },
  {
    code: 40,
    name: 'lengthOfMinorAxis',
    parser: Identity,
  },
  {
    code: 11,
    name: 'end',
    parser: PointParser,
  },
  {
    code: 10,
    name: 'center',
    parser: PointParser,
  },
]

export const SplineEdgeSnippets: DXFParserSnippet[] = [
  {
    code: 13,
    name: 'endTangent',
    parser: PointParser,
  },
  {
    code: 12,
    name: 'startTangent',
    parser: PointParser,
  },
  {
    code: 11,
    name: 'fitDatum',
    isMultiple: true,
    parser: PointParser,
  },
  {
    code: 97,
    name: 'numberOfFitData',
    parser: Identity,
  },
  {
    code: 10,
    name: 'controlPoints',
    isMultiple: true,
    parser(curr, scanner) {
      const controlPoint = { ...parsePoint(scanner), weight: 1 }
      curr = scanner.next()

      if (curr.code === 42) {
        controlPoint.weight = curr.value
      } else {
        scanner.rewind()
      }

      return controlPoint
    },
  },
  {
    code: 40,
    name: 'knots',
    isMultiple: true,
    parser: Identity,
  },
  {
    code: 96,
    name: 'numberOfControlPoints',
    parser: Identity,
  },
  {
    code: 95,
    name: 'numberOfKnots',
    parser: Identity,
  },
  {
    code: 74,
    name: 'isPeriodic',
    parser: ToBoolean,
  },
  {
    code: 73,
    name: 'splineFlag',
    parser: Identity,
  },
  {
    code: 94,
    name: 'degree',
    parser: Identity,
  },
]

const EdgeSnippetMap = {
  [BoundaryPathEdgeType.Line]: LineEdgeSnippets,
  [BoundaryPathEdgeType.Circular]: CircularEdgeSnippets,
  [BoundaryPathEdgeType.Elliptic]: EllipseEdgeSnippets,
  [BoundaryPathEdgeType.Spline]: SplineEdgeSnippets,
}

/**
 * Codes that end the data of an edge: the next edge (72), the source boundary
 * objects (330), the next path (92), the HATCH groups after the paths, and
 * codes that start something else in any record.
 * None of them is used inside an edge of a known type.
 */
const CodesAfterEdge = new Set([
  0, 41, 47, 52, 53, 72, 75, 76, 77, 78, 92, 98, 100, 101, 102, 210, 330, 450,
  1001,
])

/**
 * Skips the data of an edge of unknown type, so that its points are not read
 * as groups of the path or of the HATCH (seed points, offset vector, ...).
 */
function skipUnknownEdge(scanner: DxfArrayScanner) {
  while (scanner.hasNext() && !CodesAfterEdge.has(scanner.peek().code)) {
    if (scanner.next().code !== 97) continue

    // 97 is the number of source boundary objects of the path when the path
    // ends there (330 or a group after the path comes next). Otherwise it is
    // the number of fit data of a spline-like edge.
    const nextCode = scanner.hasNext() ? scanner.peek().code : 0
    if (nextCode !== 72 && CodesAfterEdge.has(nextCode)) {
      scanner.rewind()
      return
    }
  }
}

export const EdgeBoundaryPathDataSnippets: DXFParserSnippet[] = [
  ...CommonBoundaryPathDataSnippets,
  {
    code: 72,
    // stores into `edges` itself, to leave out edges of unknown type
    parser(curr, scanner, entity) {
      const edges = (entity.edges ??= [])
      const edge = { type: curr.value }
      const snippets = EdgeSnippetMap[edge.type as BoundaryPathEdgeType]

      if (!snippets) {
        // leave the edge out and go on with the rest of the file
        if (scanner.debug) console.warn(`Invalid edge type ${edge.type}`)
        skipUnknownEdge(scanner)
        return
      }
      curr = scanner.next()
      createParser(snippets)(curr, scanner, edge)
      edges.push(edge)
    },
    isMultiple: true,
  },
  {
    code: 93,
    name: 'numberOfEdges',
    parser: Identity,
  },
]
