/// <reference lib="webworker" />
import { DxfParser, DxfStreamParser } from 'dxf-json'
import type { ParsedDxf } from 'dxf-json'

export type Method = 'buffer' | 'stream'

export interface ParseOptions {
  encoding: string
  thumbnailImageFormat: 'base64' | 'hex' | 'buffer'
}

export type ParseRequest = {
  method: Method
  options: ParseOptions
  source: { kind: 'file'; file: File } | { kind: 'url'; url: string }
}

export type ParseReply =
  | { type: 'progress'; loaded: number; total: number; entities: number; section?: string }
  | { type: 'done'; dxf: ParsedDxf; ms: number; warnings: string[]; bytes: number }
  | { type: 'error'; message: string }

const post = (msg: ParseReply) => (self as DedicatedWorkerGlobalScope).postMessage(msg)

async function openStream(source: ParseRequest['source']) {
  if (source.kind === 'file') {
    return { stream: source.file.stream(), total: source.file.size }
  }
  const res = await fetch(source.url)
  if (!res.ok || !res.body) {
    throw new Error(`Failed to fetch DXF: ${res.status} ${res.statusText}`)
  }
  return { stream: res.body, total: Number(res.headers.get('content-length') ?? 0) }
}

async function parseWithStream(req: ParseRequest) {
  const parser = new DxfStreamParser(req.options)
  let entities = 0
  let loaded = 0
  let lastPost = 0
  const { stream, total } = await openStream(req.source)

  parser.addEventListener('entity', () => {
    entities++
  })
  parser.addEventListener('section', (e) => {
    post({ type: 'progress', loaded, total, entities, section: (e as CustomEvent<string>).detail })
  })

  const reader = stream.getReader()
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    parser.write(value)
    loaded += value.byteLength
    const now = performance.now()
    if (now - lastPost > 50) {
      lastPost = now
      post({ type: 'progress', loaded, total, entities })
    }
  }
  return { dxf: parser.end(), bytes: loaded }
}

async function parseAtOnce(req: ParseRequest) {
  const parser = new DxfParser(req.options)
  if (req.source.kind === 'url') {
    // parseFromUrl fetches, checks the response and calls parseBuffer.
    const dxf = await parser.parseFromUrl(req.source.url)
    return { dxf, bytes: 0 }
  }
  const bytes = new Uint8Array(await req.source.file.arrayBuffer())
  post({ type: 'progress', loaded: bytes.byteLength, total: bytes.byteLength, entities: 0 })
  return { dxf: parser.parseBuffer(bytes), bytes: bytes.byteLength }
}

self.onmessage = async (e: MessageEvent<ParseRequest>) => {
  const req = e.data
  // Entity types without a parser are reported with console.warn; keep them
  // so the page can show what was skipped.
  const warnings: string[] = []
  const warn = console.warn
  console.warn = (...args: unknown[]) => {
    warnings.push(args.map(String).join(' '))
  }
  const t0 = performance.now()
  try {
    const { dxf, bytes } =
      req.method === 'stream' ? await parseWithStream(req) : await parseAtOnce(req)
    post({ type: 'done', dxf, ms: performance.now() - t0, warnings, bytes })
  } catch (err) {
    post({ type: 'error', message: err instanceof Error ? err.message : String(err) })
  } finally {
    console.warn = warn
  }
}
