type Child = Node | string | null | undefined | false
type Attrs = Record<string, string | boolean | number | EventListener | ((e: never) => void) | undefined>

/** A small element builder: `on*` attributes become listeners, booleans toggle attributes. */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Attrs = {},
  children: Child | Child[] = [],
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue
    if (k.startsWith('on') && typeof v === 'function') {
      node.addEventListener(k.slice(2), v as EventListener)
    } else if (k === 'value' && 'value' in node) {
      ;(node as HTMLInputElement).value = String(v)
    } else {
      node.setAttribute(k, v === true ? '' : String(v))
    }
  }
  for (const c of Array.isArray(children) ? children : [children]) {
    if (c === null || c === undefined || c === false) continue
    node.append(c)
  }
  return node
}

const intFmt = new Intl.NumberFormat('ko-KR')
export const fmtInt = (n: number) => intFmt.format(n)

export function formatBytes(n: number) {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / 1024 / 1024).toFixed(1)} MB`
}

function isPoint(v: unknown): v is { x: number; y: number; z?: number } {
  return (
    typeof v === 'object' &&
    v !== null &&
    typeof (v as { x: unknown }).x === 'number' &&
    typeof (v as { y: unknown }).y === 'number' &&
    Object.keys(v).length <= 3
  )
}

const num = (n: number) => (Number.isInteger(n) ? String(n) : String(Math.round(n * 1e6) / 1e6))

/** One-line text for a header value or a block's base point. */
export function formatValue(v: unknown): string {
  if (isPoint(v)) return `(${[v.x, v.y, v.z].filter((c) => c !== undefined).map((c) => num(c as number)).join(', ')})`
  if (typeof v === 'number') return num(v)
  if (typeof v === 'string') return v === '' ? '""' : v
  if (v === null || v === undefined) return String(v)
  return JSON.stringify(v)
}
