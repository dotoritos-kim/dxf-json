import { describe, expect, test } from 'vitest'
import { DxfParser } from '../DxfParser.js'

function parseLine(extra: string) {
  const dxf = `0\nSECTION\n2\nENTITIES\n0\nLINE\n5\n1\n8\n0\n${extra}10\n0\n20\n0\n11\n1\n21\n1\n0\nENDSEC\n0\nEOF\n`
  return new DxfParser().parseSync(dxf).entities[0] as any
}

describe('issue #148: isInvisible', () => {
  test('60=1 → isInvisible true (isVisible kept for compat)', () => {
    const e = parseLine('60\n1\n')
    expect(e.isInvisible).toBe(true)
    expect(e.isVisible).toBe(true)
  })
  test('60=0 → isInvisible false', () => {
    expect(parseLine('60\n0\n').isInvisible).toBe(false)
  })
  test('no 60 → both absent', () => {
    const e = parseLine('')
    expect(e.isInvisible).toBeUndefined()
    expect(e.isVisible).toBeUndefined()
  })
})
