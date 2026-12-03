/**
 * Local-only verifier: DxfStreamParser must give the same JSON as
 * DxfParser.parseBuffer for real drawings. Not part of the vitest suite.
 *
 * Usage:
 *   npm run verify:stream-parser -- "D:\path\to\file-or-folder" [--chunk=65536] [--batch=4096,1]
 *
 * Folders are searched recursively for .dxf files. Results are compared with
 * JSON semantics (key order, undefined keys dropped, NaN/Infinity -> null,
 * toJSON) without building the JSON string, so very large files work.
 * Private fixtures stay on disk and are never committed to the repository.
 */
import { readFileSync, readdirSync, statSync } from 'fs'
import { extname, join, resolve } from 'path'

import { DxfParser } from '../src/parser/DxfParser.ts'
import { setHandleCounter } from '../src/parser/shared/handleCounter.ts'
import { DxfStreamParser } from '../src/stream-parser/DxfStreamParser.ts'

function collect(path: string, out: string[] = []): string[] {
  const st = statSync(path)
  if (st.isFile()) {
    if (extname(path).toLowerCase() === '.dxf') out.push(path)
  } else if (st.isDirectory()) {
    for (const name of readdirSync(path)) collect(join(path, name), out)
  }
  return out
}

/** Normalizes a value the way JSON.stringify would see it. */
function jsonValue(v: unknown): unknown {
  if (v !== null && typeof v === 'object' && typeof (v as any).toJSON === 'function') {
    v = (v as any).toJSON()
  }
  if (typeof v === 'number' && !Number.isFinite(v)) return null
  return v
}

/** Returns the path of the first difference, or null when JSON-equal. */
function jsonDiff(a: unknown, b: unknown, path = '$'): string | null {
  a = jsonValue(a)
  b = jsonValue(b)
  if (a === b) return null
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) {
    return `${path}: ${short(a)} !== ${short(b)}`
  }
  if (Array.isArray(a) !== Array.isArray(b)) return `${path}: array vs object`
  if (Array.isArray(a)) {
    const bb = b as unknown[]
    if (a.length !== bb.length) return `${path}.length: ${a.length} !== ${bb.length}`
    for (let i = 0; i < a.length; i++) {
      const d = jsonDiff(a[i], bb[i], `${path}[${i}]`)
      if (d) return d
    }
    return null
  }
  const keep = (o: object) =>
    Object.keys(o).filter((k) => {
      const t = typeof (o as any)[k]
      return t !== 'undefined' && t !== 'function' && t !== 'symbol'
    })
  const ka = keep(a)
  const kb = keep(b as object)
  if (ka.join('\u0000') !== kb.join('\u0000')) {
    return `${path}: keys [${ka.slice(0, 20)}] !== [${kb.slice(0, 20)}]`
  }
  for (const k of ka) {
    const d = jsonDiff((a as any)[k], (b as any)[k], `${path}.${k}`)
    if (d) return d
  }
  return null
}

function short(v: unknown) {
  const s = JSON.stringify(v) ?? String(v)
  return s.length > 80 ? s.slice(0, 80) + '…' : s
}

function run<T>(fn: () => T): { ok: true; value: T } | { ok: false; error: string } {
  setHandleCounter(0)
  try {
    return { ok: true, value: fn() }
  } catch (e) {
    return { ok: false, error: (e as Error).message }
  }
}

const args = process.argv.slice(2)
const input = args.find((a) => !a.startsWith('--'))
if (!input) {
  console.error('Usage: npm run verify:stream-parser -- <file-or-folder> [--chunk=N] [--batch=a,b]')
  process.exit(2)
}
const chunk = Number(args.find((a) => a.startsWith('--chunk='))?.slice(8) ?? 65536)
const batches = (args.find((a) => a.startsWith('--batch='))?.slice(8) ?? '4096,1')
  .split(',')
  .map(Number)

const files = collect(resolve(input))
let failed = 0
let index = 0
for (const file of files) {
  index++
  const bytes = new Uint8Array(readFileSync(file))
  const t0 = performance.now()
  const ref = run(() => new DxfParser().parseBuffer(bytes))
  const tRef = performance.now() - t0
  const problems: string[] = []
  let tStream = 0
  for (const entityBatchGroups of batches) {
    const t1 = performance.now()
    const got = run(() => {
      const p = new DxfStreamParser({ entityBatchGroups })
      for (let i = 0; i < bytes.length; i += chunk) p.write(bytes.subarray(i, i + chunk))
      return p.end()
    })
    tStream = performance.now() - t1
    let diff: string | null
    if (ref.ok !== got.ok) {
      diff = `one failed: ref=${ref.ok ? 'ok' : ref.error} stream=${got.ok ? 'ok' : got.error}`
    } else if (!ref.ok) {
      diff = ref.error === (got as { error: string }).error ? null : `errors differ`
    } else {
      diff = jsonDiff(ref.value, (got as { value: unknown }).value)
    }
    if (diff) problems.push(`batch=${entityBatchGroups}: ${diff}`)
  }
  const mb = (bytes.length / 1048576).toFixed(1)
  const status = problems.length ? 'DIFF' : 'OK  '
  if (problems.length) failed++
  console.log(
    `[${index}/${files.length}] ${status} ${mb} MiB parseBuffer ${tRef.toFixed(0)}ms stream ${tStream.toFixed(0)}ms${ref.ok ? '' : ' (both error: ' + ref.error + ')'}  ${file}`,
  )
  for (const p of problems) console.log('      ' + p)
}
console.log(`\n${files.length - failed}/${files.length} identical`)
process.exit(failed ? 1 : 0)
