/**
 * Local-only comparison: published dxf-json (baseline, default 0.19.0) vs the
 * current source. Not part of the vitest suite.
 *
 * Usage:
 *   npm run compare:parse -- "D:\path\to\file-or-folder" [--baseline=0.19.0] [--examples=5]
 *
 * The baseline package is installed once into a temp folder
 * (os.tmpdir()/dxf-json-baseline-<version>); the repository package.json is
 * never touched. Folders are searched recursively for .dxf files and handled
 * one file at a time. Both parsers get the same text through parseSync and the
 * results are compared with JSON semantics (undefined keys dropped,
 * NaN/Infinity -> null) without building JSON strings.
 *
 * Reported per file and in total:
 *   - added:   paths present only in the current result (new fields/items)
 *   - changed: paths whose value differs
 *   - removed: paths present only in the baseline result
 *   - entity count change per type (ENTITIES section + all blocks)
 */
import { execSync } from 'child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync } from 'fs'
import { createRequire } from 'module'
import { tmpdir } from 'os'
import { extname, join, resolve } from 'path'

import { DxfParser } from '../src/parser/DxfParser.ts'
import { setHandleCounter } from '../src/parser/shared/handleCounter.ts'

const args = process.argv.slice(2)
const input = args.find((a) => !a.startsWith('--'))
const opt = (name: string, def: string) =>
  args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? def
const baselineVersion = opt('baseline', '0.19.0')
const maxExamples = Number(opt('examples', '5'))

if (!input) {
  console.error(
    'Usage: npm run compare:parse -- <file-or-folder> [--baseline=0.19.0] [--examples=5]',
  )
  process.exit(2)
}

function loadBaseline(version: string): any {
  const dir = join(tmpdir(), `dxf-json-baseline-${version}`)
  const pkgDir = join(dir, 'node_modules', 'dxf-json')
  if (!existsSync(join(pkgDir, 'package.json'))) {
    mkdirSync(dir, { recursive: true })
    console.log(`installing dxf-json@${version} into ${dir} ...`)
    execSync(
      `npm install --prefix "${dir}" --no-save --no-audit --no-fund --no-package-lock dxf-json@${version}`,
      { stdio: 'inherit' },
    )
  }
  const require = createRequire(join(dir, 'index.cjs'))
  return require('dxf-json')
}

function collect(path: string, out: string[] = []): string[] {
  const st = statSync(path)
  if (st.isFile()) {
    if (extname(path).toLowerCase() === '.dxf') out.push(path)
  } else if (st.isDirectory()) {
    for (const name of readdirSync(path)) collect(join(path, name), out)
  }
  return out
}

function jsonValue(v: unknown): unknown {
  if (
    v !== null &&
    typeof v === 'object' &&
    typeof (v as any).toJSON === 'function'
  ) {
    v = (v as any).toJSON()
  }
  if (typeof v === 'number' && !Number.isFinite(v)) return null
  return v
}

const keep = (o: object) =>
  Object.keys(o).filter((k) => {
    const t = typeof (o as any)[k]
    return t !== 'undefined' && t !== 'function' && t !== 'symbol'
  })

function short(v: unknown) {
  const s = JSON.stringify(v) ?? String(v)
  return s.length > 100 ? s.slice(0, 100) + '…' : s
}

/** Counts leaf paths inside a value (a scalar counts as one). */
function countLeaves(v: unknown): number {
  v = jsonValue(v)
  if (v === null || typeof v !== 'object') return 1
  const keys = Array.isArray(v) ? v.map((_, i) => i) : keep(v)
  let n = 0
  for (const k of keys) n += countLeaves((v as any)[k])
  return n || 1
}

interface Diff {
  added: number
  changed: number
  removed: number
  addedTop: Map<string, number>
  changedEx: string[]
  removedEx: string[]
}

/** Label for an array item: entity type, table name or object name. */
function itemLabel(v: unknown, label: string) {
  if (v && typeof v === 'object') {
    const o = v as any
    if (typeof o.type === 'string') return o.type
    const t = /\.tables\.([^.]+)\.entries$/.exec(label)
    if (t) return `TABLE ${t[1]}`
    if (label.startsWith('$.objects') && typeof o.name === 'string')
      return `OBJECT ${o.name}`
  }
  return `${label}[]`
}

function compare(a: unknown, b: unknown, path: string, label: string, d: Diff) {
  a = jsonValue(a)
  b = jsonValue(b)
  if (a === b) return
  const ao = a !== null && typeof a === 'object'
  const bo = b !== null && typeof b === 'object'
  if (!ao || !bo || Array.isArray(a) !== Array.isArray(b)) {
    d.changed++
    if (d.changedEx.length < maxExamples)
      d.changedEx.push(`${path}: ${short(a)} -> ${short(b)}`)
    return
  }
  if (Array.isArray(a)) {
    const bb = b as unknown[]
    const n = Math.min(a.length, bb.length)
    for (let i = 0; i < n; i++)
      compare(a[i], bb[i], `${path}[${i}]`, itemLabel(bb[i], label), d)
    for (let i = n; i < a.length; i++) removed(`${path}[${i}]`, a[i], d)
    for (let i = n; i < bb.length; i++)
      added(`${label}[] (new item: ${itemLabel(bb[i], label)})`, bb[i], d)
    return
  }
  const kb = new Set(keep(b as object))
  for (const k of keep(a as object)) {
    if (kb.has(k)) {
      compare((a as any)[k], (b as any)[k], `${path}.${k}`, `${label}.${k}`, d)
      kb.delete(k)
    } else {
      removed(`${path}.${k}`, (a as any)[k], d)
    }
  }
  for (const k of kb) added(`${label}.${k}`, (b as any)[k], d)
}

function added(label: string, v: unknown, d: Diff) {
  d.added += countLeaves(v)
  d.addedTop.set(label, (d.addedTop.get(label) ?? 0) + 1)
}

function removed(path: string, v: unknown, d: Diff) {
  d.removed += countLeaves(v)
  if (d.removedEx.length < maxExamples) d.removedEx.push(`${path}: ${short(v)}`)
}

function entityCounts(dxf: any) {
  const counts = new Map<string, number>()
  const add = (list: any[] | undefined) => {
    for (const e of list ?? [])
      counts.set(e.type, (counts.get(e.type) ?? 0) + 1)
  }
  add(dxf?.entities)
  for (const b of Object.values<any>(dxf?.blocks ?? {})) add(b?.entities)
  return counts
}

function run<T>(
  fn: () => T,
): { ok: true; value: T } | { ok: false; error: string } {
  setHandleCounter(0)
  // dxf-json@0.19.0 does not export setHandleCounter; its generated handles
  // (records without group 5) keep counting across files.
  Baseline?.setHandleCounter?.(0)
  try {
    return { ok: true, value: fn() }
  } catch (e) {
    return { ok: false, error: (e as Error).message }
  }
}

const baselineDir = opt('baseline-dir', '')
const Baseline = baselineDir
  ? createRequire(join(resolve(baselineDir), 'index.cjs'))(resolve(baselineDir))
  : loadBaseline(baselineVersion)
const files = collect(resolve(input))
const total = {
  files: 0,
  errors: 0,
  added: 0,
  changed: 0,
  removed: 0,
  addedTop: new Map<string, number>(),
  entityDelta: new Map<string, number>(),
  changedFiles: [] as string[],
}

let index = 0
for (const file of files) {
  index++
  let text: string | null = readFileSync(file, 'utf8')
  const base = run(() => new Baseline.DxfParser().parseSync(text))
  const curr = run(() => new DxfParser().parseSync(text!))
  text = null
  total.files++

  if (!base.ok || !curr.ok) {
    const same = !base.ok && !curr.ok
    if (!same) total.errors++
    console.log(
      `[${index}/${files.length}] ${same ? 'BOTH-ERROR' : 'ERROR'} base=${base.ok ? 'ok' : (base as any).error} curr=${curr.ok ? 'ok' : (curr as any).error}  ${file}`,
    )
    continue
  }

  const d: Diff = {
    added: 0,
    changed: 0,
    removed: 0,
    addedTop: new Map(),
    changedEx: [],
    removedEx: [],
  }
  const currValue = curr.value as any
  compare(base.value, currValue, '$', '$', d)

  const bc = entityCounts(base.value)
  const cc = entityCounts(currValue)
  const deltas: string[] = []
  for (const t of new Set([...bc.keys(), ...cc.keys()])) {
    const delta = (cc.get(t) ?? 0) - (bc.get(t) ?? 0)
    if (delta) {
      deltas.push(`${t} ${delta > 0 ? '+' : ''}${delta}`)
      total.entityDelta.set(t, (total.entityDelta.get(t) ?? 0) + delta)
    }
  }

  total.added += d.added
  total.changed += d.changed
  total.removed += d.removed
  for (const [k, v] of d.addedTop)
    total.addedTop.set(k, (total.addedTop.get(k) ?? 0) + v)
  if (d.changed || d.removed) total.changedFiles.push(file)

  const mb = (statSync(file).size / 1048576).toFixed(1)
  const status =
    d.changed || d.removed ? 'CHANGED' : d.added ? 'ADDED  ' : 'SAME   '
  console.log(
    `[${index}/${files.length}] ${status} ${mb} MiB added=${d.added} changed=${d.changed} removed=${d.removed}${deltas.length ? ' entities: ' + deltas.join(', ') : ''}  ${file}`,
  )
  for (const e of d.changedEx) console.log(`      changed ${e}`)
  for (const e of d.removedEx) console.log(`      removed ${e}`)
}

console.log('\n=== total ===')
console.log(`files: ${total.files}, one-sided errors: ${total.errors}`)
console.log(
  `added paths: ${total.added}, changed values: ${total.changed}, removed paths: ${total.removed}`,
)
const ed = [...total.entityDelta].filter(([, v]) => v)
console.log(
  `entity count change: ${ed.length ? ed.map(([t, v]) => `${t} ${v > 0 ? '+' : ''}${v}`).join(', ') : 'none'}`,
)
console.log('top added fields (path pattern: count):')
for (const [k, v] of [...total.addedTop]
  .sort((a, b) => b[1] - a[1])
  .slice(0, 40)) {
  console.log(`  ${k}: ${v}`)
}
if (total.changedFiles.length) {
  console.log('files with changed/removed values:')
  for (const f of total.changedFiles) console.log(`  ${f}`)
}
process.exit(total.changed || total.removed || total.errors ? 1 : 0)
