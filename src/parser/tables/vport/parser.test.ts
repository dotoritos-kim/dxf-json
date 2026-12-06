import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import { DxfParser } from '../../../index.ts'

describe('parseVPortTable', () => {
  it('parses view height (group 40) and aspect ratio (group 41) from tc0', () => {
    const content = readFileSync(
      join(
        import.meta.dirname,
        '../../../../integration-test/src/tc0/tc.dxf',
      ),
      'utf-8',
    )
    const dxf = new DxfParser().parseSync(content)
    const active = dxf.tables?.VPORT?.entries?.find(
      entry => entry.name.toUpperCase() === '*ACTIVE',
    )

    expect(active?.viewHeight).toBeCloseTo(2582.878234598377, 6)
    expect(active?.aspectRatio).toBeCloseTo(1.828021978021977, 6)
  })
})

describe('parseVPortTable raw groups', () => {
  it('reads grid/snap/UCS/sun groups that used to be skipped', () => {
    const lines = [
      '0', 'SECTION', '2', 'TABLES',
      '0', 'TABLE', '2', 'VPORT', '5', '8', '330', '0', '100', 'AcDbSymbolTable', '70', '1',
      '0', 'VPORT', '5', '29', '330', '8',
      '100', 'AcDbSymbolTableRecord', '100', 'AcDbViewportTableRecord',
      '2', '*ACTIVE', '70', '0',
      '40', '10.0', '41', '2.0',
      '73', '1', '75', '1', '76', '0', '77', '0', '78', '2',
      '281', '3', '65', '1',
      '110', '1.0', '120', '2.0', '130', '3.0',
      '79', '0', '146', '0.5', '345', 'AB', '346', 'CD',
      '60', '7', '61', '5', '292', '1', '282', '1',
      '141', '0.1', '142', '0.2', '63', '250', '421', '3355443',
      '361', 'EF', '348', '12', '332', '13', '333', '14',
      '0', 'ENDTAB', '0', 'ENDSEC', '0', 'EOF',
    ]
    const dxf = new DxfParser().parseSync(lines.join('\n'))
    const v = dxf.tables?.VPORT?.entries?.[0]
    expect(v).toMatchObject({
      name: '*ACTIVE', viewHeight: 10, aspectRatio: 2,
      fastZoom: 1, snapOn: 1, gridOn: 0, snapStyle: 0, snapIsoPair: 2,
      renderMode: 3, ucsPerViewport: 1,
      ucsOrigin: { x: 1, y: 2, z: 3 },
      orthographicType: 0, elevation: 0.5,
      namedUcsSoftId: 'AB', baseUcsSoftId: 'CD',
      gridFlags: 7, majorGridLines: 5, isDefaultLightingOn: true,
      defaultLightingType: 1, brightness: 0.1, contrast: 0.2,
      ambientColor: 3355443, ambientColorIndex: 250, ambientTrueColor: 3355443, sunHardId: 'EF',
      visualStyleObjectId: '12', backgroundObjectId: '13', shadePlotObjectId: '14',
    })
  })
})
