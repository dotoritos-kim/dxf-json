import type { DxfArrayScanner, ScannerGroup } from '../DxfArrayScanner.ts'
import { isMatched } from './isMatched.ts'
import { parsePoint } from './parsePoint.ts'

export const Abort = Symbol()

// Snippet은 스트림에서 code를 읽었을 때 적절한 원자 파서를
// 대응해 주는 역할을 한다.
// Snippet은 스택에 쌓이며, 여러 Snippet이 동일한 code를
// 소비할 수 있을 때, 가장 위에 쌓인 Snippet이 우선순위를 갖는다.
export interface DXFParserSnippet {
  code: number | number[] // 복수의 코드를 다 한 곳으로 몰아넣기
  name?: string // 파싱한 값을 넣을 오브젝트 속성 명, 없으면 등록 안하고 패스함

  /**
   * Define how to parse starting from given current group.
   * If it's not defined, current group will be ignored.
   *
   * Note that `parser` must consume their own domain's groups only.
   * If parser read group code which is not their domain,
   * you must call `scanner.rewind()` to reposition the scanner.
   *
   * @param curr current scanner group
   * @param scanner current scanner object
   * @param entity target object where parsed value be written.
   *               you may mutate this object for complex situation,
   *               but you must return assigining value.
   * @return parsed value or `Abort` symbol.
   *         If returned value is not `Abort`, it will be assigned to `entity[name]`
   *         If returned value is `Abort`, caller will rewind the scanner by one group.
   *         It's very rare to return `Abort`.
   */
  parser?(curr: ScannerGroup, scanner: DxfArrayScanner, entity: any): any
  /** When specific group code can be read multiple times, set this `true` */
  isMultiple?: boolean
  /** When isMultiple is `true`, save array when `false`, replace as is when `true` */
  isReducible?: boolean

  // https://github.com/connect-for-you/cadview-front/issues/41
  // 이 스니펫을 기점으로 맥락을 바꿈
  pushContext?: boolean

  /**
   * Accept only groups whose value passes this test. Among the snippets for
   * one code, a snippet whose `match` passes is used first; otherwise the
   * last snippet without `match` is used. A snippet whose `match` fails is
   * never used for that group.
   *
   * Used for the `100 AcDbEntity` marker: when a writer omits it, the next
   * subclass marker (e.g. `100 AcDbViewport`) must reach the snippet that
   * switches context instead of being eaten as `AcDbEntity`.
   */
  match?: (value: ScannerGroup['value']) => boolean
}

/** Index of the snippet to use for `curr` in `bin`, or -1. See `match`. */
function pickSnippet(bin: DXFParserSnippet[] | undefined, curr: ScannerGroup) {
  if (!bin) return -1
  for (let i = bin.length - 1; i >= 0; i--) {
    if (bin[i].match?.(curr.value)) return i
  }
  for (let i = bin.length - 1; i >= 0; i--) {
    if (!bin[i].match) return i
  }
  return -1
}

// 만약 파서가 어떤 유의미한 snippet도 찾지 못한 경우 전진하지 말고 false 반환
// 만약 파서가 유의미한 snippet을 찾아서 사용한 경우 반드시 한 칸 전진시키고 true 반환
// 즉 새로운 애를 하나는 무조건 읽어놓음
export type DXFParser = (
  curr: ScannerGroup,
  scanner: DxfArrayScanner,
  target: any,
) => boolean

export interface CreateParserOptions {
  /**
   * Parse a whole record: keep reading until the next group code 0.
   *
   * Without this flag the parser stops (and rewinds) at the first group code
   * it has no snippet for, or when a non-multiple snippet's code repeats.
   * That is required for nested sub-parsers (xdata, 102 groups, CONTEXT_DATA
   * blocks, ...) so they can hand control back to their caller, but at the
   * top level of a record (entity, table entry, object, class) it silently
   * dropped every group after the first unknown one.
   *
   * With this flag such groups are skipped (not stored) and parsing goes on
   * with the same context, so already parsed values are never overwritten
   * (a repeated non-multiple code keeps its first value).
   */
  toRecordEnd?: boolean
  /**
   * With `toRecordEnd`: instead of skipping the groups no snippet takes,
   * keep each of them as `{ code, value }` in `target[skippedGroupsField]`
   * (file order). Used for objects without a dedicated parser so their data
   * is not lost.
   */
  skippedGroupsField?: string
}

/**
 * `createParser` for the top level of a record. Reads until the next code 0;
 * unknown or repeated groups are skipped instead of ending the record.
 */
export function createRecordParser(
  snippets: DXFParserSnippet[],
  defaultObject?: any,
  options: Omit<CreateParserOptions, 'toRecordEnd'> = {},
): DXFParser {
  return createParser(snippets, defaultObject, { ...options, toRecordEnd: true })
}

export function createParser(
  snippets: DXFParserSnippet[],
  defaultObject?: any,
  options: CreateParserOptions = {},
): DXFParser {
  const { toRecordEnd = false, skippedGroupsField } = options
  return (curr, scanner, target) => {
    const snippetMaps = createSnippetMaps(snippets, scanner.debug)
    let isReadOnce = false
    let contextIndex = snippetMaps.length - 1

    while (!isMatched(curr, 0, 'EOF')) {
      const snippetMap = findSnippetMap(snippetMaps, curr.code, contextIndex)
      const snippetsForCode = snippetMap?.[curr.code]
      const snippetIndex = pickSnippet(snippetsForCode, curr)
      const snippet =
        snippetIndex >= 0 ? snippetsForCode![snippetIndex] : undefined

      if (!snippetMap || !snippet) {
        if (toRecordEnd && curr.code !== 0) {
          if (curr.code === 101) {
            // "101 Embedded Object": the rest of the record is another
            // object's data (e.g. the MTEXT of a multiline ATTRIB/ATTDEF).
            // Its groups must not be read as this record's fields, so skip
            // to the end of the record (same as skipEmbeddedObject).
            while (curr.code !== 0) curr = scanner.next()
            continue
          }
          if (skippedGroupsField) {
            // keep the raw group instead of dropping it
            ;(target[skippedGroupsField] ??= []).push({
              code: curr.code,
              value: curr.value,
            })
            curr = scanner.next()
            continue
          }
          // unknown (or already consumed) group inside the record: skip it
          curr = skipGroup(curr, scanner, snippetMaps, contextIndex)
          continue
        }
        scanner.rewind()
        break
      }

      if (!snippet.isMultiple) {
        snippetMap[curr.code].splice(snippetIndex, 1)
      }

      const { name, parser, isMultiple, isReducible } = snippet
      const parsedValue = parser?.(curr, scanner, target)

      if (parsedValue === Abort) {
        if (toRecordEnd && curr.code !== 0) {
          // the snippet declined this group; skip it and keep reading
          curr = skipGroup(curr, scanner, snippetMaps, contextIndex)
          continue
        }
        scanner.rewind()
        break
      }

      if (name) {
        const [leaf, fieldName] = getObjectByPath(target, name)

        if (isMultiple && !isReducible) {
          if (!leaf.hasOwnProperty(fieldName)) {
            leaf[fieldName] = []
          }
          leaf[fieldName].push(parsedValue)
        } else {
          leaf[fieldName] = parsedValue
        }
      }

      if (snippet.pushContext) {
        contextIndex -= 1
      }

      isReadOnce = true
      curr = scanner.next()
    }

    if (defaultObject) {
      for (const prop in defaultObject) {
        if (target.hasOwnProperty(prop)) continue

        target[prop] = deepCopy(defaultObject[prop])
      }
    }

    return isReadOnce
  }
}

function deepCopy(obj: any): any {
  if (obj === null || typeof obj !== 'object') {
    return obj
  }
  if (Array.isArray(obj)) {
    return obj.map(deepCopy)
  }
  return Object.fromEntries(
    Object.entries(obj).map(([key, value]) => [key, deepCopy(value)]),
  )
}

function createSnippetMaps(snippets: DXFParserSnippet[], isDebugMode = false) {
  return snippets.reduce(
    (acc, snippet) => {
      if (snippet.pushContext) {
        acc.push({})
      }

      const context = acc[acc.length - 1]
      const codes =
        typeof snippet.code === 'number' ? [snippet.code] : snippet.code

      for (const code of codes) {
        const bin = (context[code] ??= [])

        if (snippet.isMultiple && bin.length && isDebugMode) {
          console.warn(
            `Snippet ${
              bin[bin.length - 1].name
            } for code(${code}) is shadowed by ${snippet.name}`,
          )
        }
        bin.push(snippet)
      }

      return acc
    },
    [{}] as Record<number, DXFParserSnippet[]>[],
  )
}

/**
 * Skips one group that the record parser could not use and returns the next
 * group to look at.
 *
 * A skipped `100` subclass marker starts a subclass this parser does not know
 * (an application's custom subclass, an unknown DIMENSION subtype, ...). Its
 * groups must not be stored into fields of the subclasses before it, since the
 * same codes mean other things there. So the whole unknown subclass is skipped:
 * up to the next `100` this parser has a snippet for, the start of xdata
 * (`1001`), or the end of the record (`0`).
 */
function skipGroup(
  curr: ScannerGroup,
  scanner: DxfArrayScanner,
  snippetMaps: Record<number, DXFParserSnippet[]>[],
  contextIndex: number,
): ScannerGroup {
  if (curr.code !== 100) return scanner.next()

  let next = scanner.next()
  while (
    next.code !== 0 &&
    next.code !== 1001 &&
    !(
      next.code === 100 &&
      pickSnippet(findSnippetMap(snippetMaps, 100, contextIndex)?.[100], next) >= 0
    )
  ) {
    next = scanner.next()
  }
  return next
}

function findSnippetMap(
  snippetMaps: Record<number, DXFParserSnippet[]>[],
  code: number,
  contextIndex: number,
) {
  return snippetMaps.find(
    (map, index) => index >= contextIndex && map[code]?.length,
  )
}

/**
 * path를 .으로 나누고, 그 서브패스의 값을 설정할 수 있게 함.
 * 값이 없으면 알아서 만듦
 *
 * ex) a.b -> target[a]를 반환하여 b를 대입할 수 있게 함
 *     a.b.c -> target[a][b]를 반환하여 c를 대입할 수 있게 함
 *
 * @param target .으로 구분된 경로
 * @param path
 * @return [finalTargetObject, name]
 * @internal
 */
export function getObjectByPath(
  target: any,
  path: string,
): [any, string | number] {
  const fragments = path.split('.')

  if (!fragments.length) {
    throw new Error('[parserGenerator::getObjectByPath] Invalid empty path')
  }

  let parent = target
  for (let depth = 0; depth < fragments.length - 1; ++depth) {
    const currentName = refineName(fragments[depth])
    const nextName = refineName(fragments[depth + 1])

    // 프로토타입 오염 방지: 이 이름들로 내려가면 Object.prototype 등을 건드릴 수 있음
    if (
      currentName === '__proto__' ||
      currentName === 'constructor' ||
      currentName === 'prototype'
    ) {
      throw new Error(
        `[parserGenerator::getObjectByPath] Unsafe path fragment "${currentName}" in "${path}"`,
      )
    }

    if (!Object.prototype.hasOwnProperty.call(parent, currentName)) {
      if (typeof nextName === 'number') {
        parent[currentName] = []
      } else {
        parent[currentName] = {}
      }
    }
    parent = parent[currentName]
  }

  const leafName = refineName(fragments[fragments.length - 1])
  if (
    leafName === '__proto__' ||
    leafName === 'constructor' ||
    leafName === 'prototype'
  ) {
    throw new Error(
      `[parserGenerator::getObjectByPath] Unsafe path fragment "${leafName}" in "${path}"`,
    )
  }
  return [parent, leafName]
}

function refineName(name: string): string | number {
  const num = Number.parseInt(name)
  if (Number.isNaN(num)) return name
  return num
}

export function Identity({ value }: ScannerGroup) {
  return value
}

export function PointParser(_: any, scanner: DxfArrayScanner) {
  return parsePoint(scanner)
}

export function ToBoolean({ value }: ScannerGroup) {
  return !!value
}

export function Trim({ value }: ScannerGroup): string {
  return value.trim()
}
