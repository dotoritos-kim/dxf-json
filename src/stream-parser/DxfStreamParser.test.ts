import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { Readable } from 'node:stream'
import { describe, expect, it } from 'vitest'
import { DxfParser } from '../parser/DxfParser.ts'
import { setHandleCounter } from '../parser/shared/handleCounter.ts'
import { BINARY_DXF_SENTINEL } from '../parser/shared/binaryDxf.ts'
import { DxfStreamParser } from './DxfStreamParser.ts'
import type { DxfStreamParserOptions } from './DxfStreamParser.ts'

const ROOT = join(__dirname, '..', '..')

function collectFixtures(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === 'dist' || name.startsWith('.')) continue
    const p = join(dir, name)
    if (statSync(p).isDirectory()) collectFixtures(p, out)
    else if (/\.dxf$|partial_dxf$/i.test(name)) out.push(p)
  }
  return out
}

/** Result of DxfParser, or the error message it throws. */
function reference(bytes: Uint8Array): string {
  setHandleCounter(0)
  try {
    return JSON.stringify(new DxfParser().parseBuffer(bytes))
  } catch (e) {
    return 'ERROR: ' + (e as Error).message
  }
}

function streamed(
  bytes: Uint8Array,
  chunkSize: number,
  options: Partial<DxfStreamParserOptions> = {},
): string {
  setHandleCounter(0)
  try {
    const parser = new DxfStreamParser(options)
    for (let i = 0; i < bytes.length; i += chunkSize) {
      parser.write(bytes.subarray(i, i + chunkSize))
    }
    return JSON.stringify(parser.end())
  } catch (e) {
    return 'ERROR: ' + (e as Error).message
  }
}

const enc = (s: string) => new TextEncoder().encode(s)

describe('DxfStreamParser equals DxfParser', () => {
  const fixtures = collectFixtures(join(ROOT, 'src')).concat(
    collectFixtures(join(ROOT, 'integration-test', 'src')),
    collectFixtures(join(ROOT, 'sample')),
  )

  it('finds fixtures', () => {
    expect(fixtures.length).toBeGreaterThan(10)
  })

  for (const file of fixtures) {
    it(relative(ROOT, file), () => {
      const bytes = new Uint8Array(readFileSync(file))
      const expected = reference(bytes)
      const big = bytes.length > 200_000
      const chunkSizes = big ? [65536, 4093] : [1, 2, 3, 7, 64, 1000, bytes.length || 1]
      const batches = big ? [4096, 1] : [4096, 1, 2, 5]
      for (const chunkSize of chunkSizes) {
        for (const entityBatchGroups of batches) {
          expect(
            streamed(bytes, chunkSize, { entityBatchGroups }),
            `chunk=${chunkSize} batch=${entityBatchGroups}`,
          ).toBe(expected)
        }
      }
    })
  }
})

describe('DxfStreamParser edge cases', () => {
  const cases: Record<string, string> = {
    crlf: '0\r\nSECTION\r\n2\r\nENTITIES\r\n0\r\nPOINT\r\n10\r\n1\r\n20\r\n2\r\n0\r\nENDSEC\r\n0\r\nEOF\r\n',
    cr: '0\rSECTION\r2\rENTITIES\r0\rPOINT\r10\r1\r20\r2\r0\rENDSEC\r0\rEOF\r',
    bom: '﻿0\nSECTION\n2\nENTITIES\n0\nPOINT\n10\n1\n20\n2\n0\nENDSEC\n0\nEOF\n',
    noEof: '0\nSECTION\n2\nENTITIES\n0\nPOINT\n10\n1\n20\n2\n0\nLINE\n10\n0\n20\n0\n11\n1\n21\n1\n',
    noEndsecHeader: '0\nSECTION\n2\nHEADER\n9\n$ACADVER\n1\nAC1015\n',
    noEndsecHeaderEof: '0\nSECTION\n2\nHEADER\n9\n$ACADVER\n1\nAC1015\n0\nEOF\n',
    eofInEntities: '0\nSECTION\n2\nENTITIES\n0\nPOINT\n10\n1\n20\n2\n0\nEOF\n0\nSECTION\n2\nHEADER\n0\nENDSEC\n',
    strayEndblk:
      '0\nSECTION\n2\nENTITIES\n0\nPOINT\n10\n1\n20\n2\n0\nENDBLK\n0\nLINE\n10\n0\n20\n0\n0\nENDSEC\n0\nEOF\n',
    twoEntitySections:
      '0\nSECTION\n2\nENTITIES\n0\nPOINT\n10\n1\n20\n2\n0\nENDSEC\n0\nSECTION\n2\nENTITIES\n0\nLINE\n10\n0\n20\n0\n0\nENDSEC\n0\nEOF\n',
    unknownSection:
      '0\nSECTION\n2\nACDSDATA\n0\nFOO\n0\nENDSEC\n0\nSECTION\n2\nENTITIES\n0\nPOINT\n10\n1\n20\n2\n0\nENDSEC\n0\nEOF\n',
    sectionThenSection: '0\nSECTION\n0\nSECTION\n2\nENTITIES\n0\nPOINT\n10\n1\n20\n2\n0\nENDSEC\n0\nEOF\n',
    nestedSection:
      '0\nSECTION\n2\nHEADER\n9\n$ACADVER\n1\nAC1015\n0\nSECTION\n2\nENTITIES\n0\nPOINT\n10\n1\n20\n2\n0\nENDSEC\n0\nEOF\n',
    polylineAcrossBatches:
      '0\nSECTION\n2\nENTITIES\n0\nLINE\n10\n0\n20\n0\n0\nPOLYLINE\n66\n1\n0\nVERTEX\n10\n1\n20\n1\n0\nVERTEX\n10\n2\n20\n2\n0\nSEQEND\n0\nPOINT\n10\n1\n20\n2\n0\nENDSEC\n0\nEOF\n',
    attribWithMtext:
      '0\nSECTION\n2\nENTITIES\n0\nINSERT\n66\n1\n2\nB\n0\nATTRIB\n100\nAcDbEntity\n8\n0\n100\nAcDbText\n10\n0\n20\n0\n40\n1\n1\nv\n100\nAcDbAttribute\n2\nTAG\n70\n0\n0\nMTEXT\n10\n0\n20\n0\n1\nhello\n0\nSEQEND\n0\nENDSEC\n0\nEOF\n',
    oddLines: '0\nSECTION\n2\nENTITIES\n0\nPOINT\n10\n1\n20\n2\n0\nENDSEC\n0\nEOF\n0',
    empty: '',
    oneLine: '0',
    unsupported:
      '0\nSECTION\n2\nENTITIES\n0\nNOT_AN_ENTITY\n8\n0\n0\nPOINT\n10\n1\n20\n2\n0\nENDSEC\n0\nEOF\n',
  }

  for (const [name, text] of Object.entries(cases)) {
    it(name, () => {
      const bytes = enc(text)
      const expected = reference(bytes)
      for (const chunkSize of [1, 2, 3, 5, 1000]) {
        for (const entityBatchGroups of [1, 2, 3, 4096]) {
          expect(
            streamed(bytes, chunkSize, { entityBatchGroups }),
            `chunk=${chunkSize} batch=${entityBatchGroups}`,
          ).toBe(expected)
        }
      }
    })
  }

  it('splits a multi-byte character across chunks', () => {
    const bytes = enc(
      '0\nSECTION\n2\nENTITIES\n0\nTEXT\n10\n0\n20\n0\n40\n1\n1\n한글 텍스트 😀\n0\nENDSEC\n0\nEOF\n',
    )
    const expected = reference(bytes)
    for (const chunkSize of [1, 2, 3]) {
      expect(streamed(bytes, chunkSize)).toBe(expected)
    }
  })

  it('accepts string chunks', () => {
    const text = cases.polylineAcrossBatches
    const expected = reference(enc(text))
    setHandleCounter(0)
    const parser = new DxfStreamParser({ entityBatchGroups: 1 })
    for (let i = 0; i < text.length; i += 3) parser.write(text.slice(i, i + 3))
    expect(JSON.stringify(parser.end())).toBe(expected)
  })

  it('rejects binary DXF given as text like DxfParser.parseSync', () => {
    const parser = new DxfStreamParser()
    expect(() => {
      parser.write('AutoCAD Binary DXF\r\n\u001a\u0000')
      parser.end()
    }).toThrow(/Binary DXF cannot be parsed from a text string/)
  })

  it('buffers binary DXF and gives the same result', () => {
    const bytes = new Uint8Array(BINARY_DXF_SENTINEL.length + 4)
    bytes.set(BINARY_DXF_SENTINEL)
    expect(streamed(bytes, 3)).toBe(reference(bytes))
  })
})

describe('DxfStreamParser incremental behaviour', () => {
  const entityCount = 20_000
  const body = Array.from(
    { length: entityCount },
    (_, i) => `0\nPOINT\n5\n${(i + 1).toString(16)}\n8\n0\n10\n${i}\n20\n0\n30\n0\n`,
  ).join('')
  const text = `0\nSECTION\n2\nHEADER\n9\n$ACADVER\n1\nAC1015\n0\nENDSEC\n0\nSECTION\n2\nENTITIES\n${body}0\nENDSEC\n0\nEOF\n`
  const bytes = enc(text)

  it('emits entities before the input ends', () => {
    const parser = new DxfStreamParser({ entityBatchGroups: 64 })
    let seen = 0
    parser.addEventListener('entity', () => seen++)
    const half = Math.floor(bytes.length / 2)
    parser.write(bytes.subarray(0, half))
    expect(seen).toBeGreaterThan(entityCount / 3)
    expect(parser.dxf.header.$ACADVER).toBe('AC1015')
    parser.write(bytes.subarray(half))
    parser.end()
    expect(seen).toBe(entityCount)
    expect(parser.dxf.entities.length).toBe(entityCount)
  })

  it('does not retain entities when retainEntities is false', () => {
    const parser = new DxfStreamParser({ retainEntities: false })
    const types = new Set<string>()
    let seen = 0
    parser.addEventListener('entity', (e) => {
      seen++
      types.add((e as CustomEvent).detail.type)
    })
    parser.write(bytes)
    const dxf = parser.end()
    expect(seen).toBe(entityCount)
    expect([...types]).toEqual(['POINT'])
    expect(dxf.entities).toEqual([])
    expect(dxf.header.$ACADVER).toBe('AC1015')
  })

  it('emits section events in order', () => {
    const parser = new DxfStreamParser()
    const sections: string[] = []
    parser.addEventListener('section', (e) => sections.push((e as CustomEvent).detail))
    parser.write(bytes)
    parser.end()
    expect(sections).toEqual(['HEADER', 'ENTITIES'])
  })

  it('FeedFile still works', async () => {
    const parser = new DxfStreamParser()
    await parser.FeedFile(bytes.buffer.slice(0) as ArrayBuffer)
    expect(parser.dxf.entities.length).toBe(entityCount)
  })

  it('parseIterable and DxfParser.parseStream use the stream parser', async () => {
    const expected = reference(bytes)
    setHandleCounter(0)
    const viaIterable = await new DxfStreamParser().parseIterable(
      Readable.from([bytes.subarray(0, 1000), bytes.subarray(1000)]),
    )
    expect(JSON.stringify(viaIterable)).toBe(expected)

    setHandleCounter(0)
    const viaStream = await new DxfParser().parseStream(
      Readable.from([text.slice(0, 777), text.slice(777)]) as any,
    )
    expect(JSON.stringify(viaStream)).toBe(expected)
  })

  it('parseReadableStream works with a web stream', async () => {
    const expected = reference(bytes)
    setHandleCounter(0)
    const web = new ReadableStream<Uint8Array>({
      start(controller) {
        for (let i = 0; i < bytes.length; i += 4096) controller.enqueue(bytes.slice(i, i + 4096))
        controller.close()
      },
    })
    const dxf = await new DxfStreamParser().parseReadableStream(web)
    expect(JSON.stringify(dxf)).toBe(expected)
  })

  it('throws after end and on mixed chunk kinds', () => {
    const parser = new DxfStreamParser()
    parser.write('0\nEOF\n')
    expect(() => parser.write(new Uint8Array([48]))).toThrow(/mix/)
    parser.end()
    expect(() => parser.write('x')).toThrow(/after final chunk/)
    expect(() => parser.end()).toThrow(/after final chunk/)
  })
})

describe('DxfStreamParser review fixes', () => {
  it('rejects bytes starting with the binary marker text like parseBuffer', () => {
    const bytes = enc('AutoCAD Binary DXF\r\n0\nSECTION\n2\nENTITIES\n0\nLINE\n0\nENDSEC\n0\nEOF\n')
    const expected = reference(bytes)
    expect(expected).toMatch(/^ERROR: Binary DXF cannot be parsed/)
    for (const chunkSize of [1, 3, 7, 1000]) {
      expect(streamed(bytes, chunkSize)).toBe(expected)
    }
  })

  it('emits section events after falling back to buffering', () => {
    const text =
      '0\nSECTION\n2\nHEADER\n9\n$ACADVER\n1\nAC1015\n0\nSECTION\n2\nTABLES\n0\nENDSEC\n0\nSECTION\n2\nENTITIES\n0\nLINE\n10\n0\n20\n0\n0\nENDSEC\n0\nEOF\n'
    const expected = reference(enc(text))
    setHandleCounter(0)
    const parser = new DxfStreamParser()
    const sections: string[] = []
    let entities = 0
    parser.addEventListener('section', (e) => sections.push((e as CustomEvent).detail))
    parser.addEventListener('entity', () => entities++)
    parser.write(text)
    expect(JSON.stringify(parser.end())).toBe(expected)
    // HEADER has no ENDSEC, so DxfParser reads TABLES as part of HEADER.
    expect(sections).toEqual(['HEADER', 'ENTITIES'])
    expect(entities).toBe(1)
  })

  it('handles a very long line fed in tiny chunks', () => {
    const long = 'x'.repeat(200_000)
    const text = `0\nSECTION\n2\nENTITIES\n0\nTEXT\n10\n0\n20\n0\n40\n1\n1\n${long}\r\n0\nENDSEC\r0\nEOF\r\n`
    const bytes = enc(text)
    const expected = reference(bytes)
    const started = performance.now()
    expect(streamed(bytes, 16)).toBe(expected)
    expect(performance.now() - started).toBeLessThan(5000)
  })

  it('splits CRLF across chunk boundaries', () => {
    const bytes = enc('0\r\nSECTION\r\n2\r\nENTITIES\r\n0\r\nPOINT\r\n10\r\n1\r\n20\r\n2\r\n0\r\nENDSEC\r\n0\r\nEOF\r')
    const expected = reference(bytes)
    for (let c = 1; c <= 9; c++) expect(streamed(bytes, c)).toBe(expected)
  })
})

describe('DxfStreamParser fuzz regressions', () => {
  for (const [name, text] of Object.entries({
    danglingCodeInObjects: '0\nSECTION\n2\nOBJECTS\n0\nDICTIONARY\n5\n13C\n280',
    danglingCodeInEntities: '0\nSECTION\n2\nENTITIES\n0\nPOINT\n10\n1\n20',
    loneCrAtEnd: '0\rSECTION\r2\rENTITIES\r0\rLINE\r8\r',
    lineEndingCr: '8\r',
  })) {
    it(name, () => {
      const bytes = enc(text)
      const expected = reference(bytes)
      for (const chunkSize of [1, 2, 100, 100000]) {
        for (const entityBatchGroups of [1, 2, 4096]) {
          expect(streamed(bytes, chunkSize, { entityBatchGroups })).toBe(expected)
        }
      }
    })
  }
})
