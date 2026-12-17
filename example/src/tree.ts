import { el, fmtInt } from './dom.ts'

const CHUNK = 100

function kind(v: unknown) {
  if (v === null) return 'null'
  if (Array.isArray(v)) return 'array'
  if (v instanceof Uint8Array) return 'bytes'
  return typeof v
}

function leaf(v: unknown) {
  const k = kind(v)
  if (k === 'string') return el('span', { class: 'tv tv--string' }, JSON.stringify(v))
  if (k === 'bytes') return el('span', { class: 'tv' }, `Uint8Array(${(v as Uint8Array).length})`)
  return el('span', { class: `tv tv--${k}` }, String(v))
}

function summary(v: unknown) {
  if (Array.isArray(v)) return `[${fmtInt(v.length)}]`
  const o = v as Record<string, unknown>
  const keys = Object.keys(o)
  const label = typeof o.type === 'string' ? `${o.type} ` : typeof o.name === 'string' ? `${o.name} ` : ''
  return `${label}{${fmtInt(keys.length)}}`
}

/**
 * A lazy JSON tree. Children are built the first time a branch opens, and
 * long arrays are split into ranges of 100, so a 20 MB result stays usable.
 */
export function jsonTree(value: unknown, openDepth = 1): HTMLElement {
  return el('div', { class: 'tree' }, node(null, value, 0, openDepth))
}

function node(key: string | null, value: unknown, depth: number, openDepth: number): HTMLElement {
  const k = kind(value)
  const keyEl = key === null ? null : el('span', { class: 'tk' }, key)
  if (k !== 'object' && k !== 'array') {
    return el('div', { class: 'tn' }, [keyEl, keyEl && ': ', leaf(value)])
  }
  const entries: [string, unknown][] = Array.isArray(value)
    ? value.map((v, i) => [String(i), v])
    : Object.entries(value as object)
  if (!entries.length) {
    return el('div', { class: 'tn' }, [keyEl, keyEl && ': ', el('span', { class: 'tv' }, Array.isArray(value) ? '[]' : '{}')])
  }
  return branch(keyEl, summary(value), entries, depth, openDepth)
}

function branch(keyEl: HTMLElement | null, label: string, entries: [string, unknown][], depth: number, openDepth: number) {
  const details = el('details', { class: 'tb' }, [
    el('summary', {}, [keyEl, keyEl && ': ', el('span', { class: 'ts' }, label)]),
  ])
  let built = false
  const build = () => {
    if (built) return
    built = true
    const box = el('div', { class: 'tc' })
    if (entries.length > CHUNK) {
      for (let i = 0; i < entries.length; i += CHUNK) {
        const part = entries.slice(i, i + CHUNK)
        box.append(branch(null, `${i} ~ ${i + part.length - 1}`, part, depth + 1, openDepth))
      }
    } else {
      for (const [k, v] of entries) box.append(node(k, v, depth + 1, openDepth))
    }
    details.append(box)
  }
  details.addEventListener('toggle', () => details.open && build())
  if (depth < openDepth) {
    details.open = true
    build()
  }
  return details
}
