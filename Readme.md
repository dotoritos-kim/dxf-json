# DXF-JSON

<p align="center">
  <img width="100%" src="https://github.com/dotoritos-kim/dxf-json/assets/14037015/a534bedc-3191-4f7b-a610-f3291a77ca6c">
</p>

[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](https://www.gnu.org/licenses/gpl-3.0)

![GitHub](https://img.shields.io/badge/github-%23121011.svg?style=for-the-badge&logo=github&logoColor=white)![GitHub Actions](https://img.shields.io/badge/github%20actions-%232671E5.svg?style=for-the-badge&logo=githubactions&logoColor=white)

![Visual Studio Code](https://img.shields.io/badge/Visual%20Studio%20Code-0078d7.svg?style=for-the-badge&logo=visual-studio-code&logoColor=white)![TypeScript](https://img.shields.io/badge/typescript-%23007ACC.svg?style=for-the-badge&logo=typescript&logoColor=white)

[![NPM](https://img.shields.io/badge/NPM-%23CB3837.svg?style=for-the-badge&logo=npm&logoColor=white)](https://www.npmjs.com/package/dxf-json)

DXF parser with rich type definitions.

Try it in the browser: **[example site](https://dotoritos-kim.github.io/dxf-json/)** (drop a DXF file and look through the parsed JSON; source in [`example/`](example/)).

> [!CAUTION]
> This is parser is not in stable state yet. Until version 1.0, we may often change name or type of the variables. We're adding rich unit/integration test, but there might be unexpected bug or uncovered situation. Note that [official DXF specification](https://documentation.help/AutoCAD-DXF/) is poorly documented, so that many informations are missing and even errors exist. Use your own risk. Thank you for your consideration.

## Quick Start

```
npm i dxf-json # or your loved package manager
```

```ts
import { readFileSync } from 'fs'
import { DxfParser } from 'dxf-json'

const content = readFileSync('foo.dxf', 'utf-8')
const parser = new DxfParser()
const parsedDxf = parser.parseSync(content)

// play with your dxf file
const lwPolylines = parsedDxf.entities.filter(
  (entity) => entity.type === 'LWPOLYLINE',
)
```

### About `moduleResolution` in TypeScript

It's impossible to support both ESM and CJS with `node16`, because they detect type of modules only by `type` field in `package.json` or the extension of files. To support CJS with `node16`, we have to rename every `.d.ts` files into `.d.cts`, not only the file name but also every `import` expression in source files.

But Node16 is already deprecated, and to maintain the open source society healthy, we decided not to support `require` at that version. Also we **highly recommend to use ESM styled `import`** consistently throughout your source code.

| Module Resolution | From ESM | From CJS |
| ----------------- | -------- | -------- |
| `node10`          | ✅       | ✅       |
| `node16`          | ✅       | ❌       |
| `bundler`         | ✅       | ✅       |

## Features

- Synchronous parsing (`parseSync`, `parseBuffer`), stream parsing
  (`parseStream`, `DxfStreamParser`) and url fetch (`parseFromUrl`).
- ASCII and binary DXF (`parseBuffer`, `parseFromUrl`, `parseStream`,
  `DxfStreamParser`).
- Works in Node.js, browsers and web workers. No Node `Buffer` is required.
- Support both ESM and CJS
- Support TypeScript
- The parser only reads the file; it does not draw, fix or convert anything.
  Every record is read to its end, so groups after an unknown or repeated
  group code are not lost (see [Parsing Notes](#parsing-notes)).

> [!NOTE]
> We support standard specification of dxf and AutoCAD features only. We're trying our best to support universal dxf files, but we don't support 3rd party specification.

<details><summary>Current Coverage</summary>

For `dev` branch status, see [#52](https://github.com/dotoritos-kim/dxf-json/issues/52)

Based on [AutoCAD 2024 DXF Reference](https://help.autodesk.com/view/OARX/2024/ENU/?guid=GUID-235B22E0-A567-4CF6-92D3-38A2306D73F3)

- [x] HEADER Section
- [x] CLASSES Section
- [x] TABLES Section
  - [x] APPID
  - [x] BLOCK_RECORD
  - [x] DIMSTYLE
  - [x] LAYER
  - [x] LTYPE
  - [x] STYLE
  - [x] UCS
  - [x] VIEW
  - [x] VPORT
- [x] BLOCKS Section
- [ ] ENTITIES Section
  - [x] 3DFACE
  - [x] 3DSOLID
  - [x] ACAD_PROXY_ENTITY
  - [x] ARC
  - [x] ARC_DIMENSION
  - [x] ATTDEF
  - [x] ATTRIB
  - [x] BODY
  - [x] CIRCLE
  - [ ] COORDINATION MODEL
  - [x] DIMENSION
  - [x] ELLIPSE
  - [x] HATCH
  - [ ] HELIX
  - [x] IMAGE
  - [x] INSERT
  - [x] LEADER
  - [x] LIGHT
  - [x] LINE
  - [x] LWPOLYLINE
  - [x] MESH
  - [x] MLINE
  - [x] MTEXT
  - [x] MULTILEADER
  - [ ] OLEFRAME
  - [x] OLE2FRAME
  - [x] POINT
  - [x] POLYLINE
  - [x] RAY
  - [x] REGION
  - [x] SECTION
  - [x] SEQEND
  - [x] SHAPE
  - [x] SOLID
  - [x] SPLINE
  - [x] SUN
  - [x] SURFACE (also EXTRUDEDSURFACE, LOFTEDSURFACE, NURBSURFACE, PLANESURFACE, REVOLVEDSURFACE, SWEPTSURFACE)
  - [x] TABLE (`ACAD_TABLE`)
  - [x] TEXT
  - [x] TOLERANCE
  - [x] TRACE
  - [ ] UNDERLAY
  - [x] VERTEX
  - [x] VIEWPORT
  - [x] WIPEOUT
  - [x] XLINE
- [x] OBJECTS Section (objects without a dedicated parser are kept with their raw `groups`)
  - [x] ACDBDICTIONARYWDFLT
  - [x] DICTIONARY
  - [x] DICTIONARYVAR
  - [x] DIMASSOC
  - [x] GROUP
  - [x] IMAGEDEF
  - [x] LAYER_FILTER
  - [x] LAYER_INDEX
  - [x] LAYOUT
  - [x] MLEADERSTYLE
  - [x] MLINESTYLE
  - [x] PLOTSETTINGS
  - [x] RASTERVARIABLES
  - [x] SCALE
  - [x] SORTENTSTABLE
  - [x] SPATIAL_FILTER
  - [x] WIPEOUTVARIABLES
  - [x] XRECORD
  - Raw `groups` only: DATATABLE, FIELD, GEODATA, IDBUFFER, IMAGEDEF_REACTOR, LIGHTLIST, MATERIAL, OBJECT_PTR, RENDER, SECTION, SPATIAL_INDEX, SUNSTUDY, TABLESTYLE, UNDERLAYDEFINITION, VBA_PROJECT, VISUALSTYLE, `ACDB_*OBJECTCONTEXTDATA_CLASS`, ...
- [x] THUMBNAILIMAGE Section
- [x] ACDSDATA Section (raw, `acdsData`)

An entity type without a parser is skipped with a `console.warn`.

</details>

> [!NOTE]
> See [docs/return-types.md](docs/return-types.md) for the returned TypeScript types (`ParsedDxf`, common entity fields, field/group-code tables for several entities and objects, and behaviour notes). For other types, check the source code [#1](https://github.com/dotoritos-kim/dxf-json/blob/main/src/parser/types.ts) and [#2](https://github.com/dotoritos-kim/dxf-json/blob/main/integration-test/src/types/import-test.ts)

## Parsing Options

`DxfParser` options: `encoding` (default `'utf-8'`, used for bytes input),
`encodingFailureFatal` (default `false`) and `thumbnailImageFormat`.

### Thumbnail Image Format

You can configure how the `THUMBNAILIMAGE` section is parsed by setting the `thumbnailImageFormat` option:

```ts
import { DxfParser } from 'dxf-json'

// Default: base64 format (ready for web display)
const parser1 = new DxfParser()
const result1 = parser1.parseSync(dxfContent)
// result1.thumbnailImage.data is a base64 string
// Usage: <img src="data:image/bmp;base64,${result1.thumbnailImage.data}" />

// Hex format (raw hexadecimal string)
const parser2 = new DxfParser({ thumbnailImageFormat: 'hex' })
const result2 = parser2.parseSync(dxfContent)
// result2.thumbnailImage.data is a hex string

// Buffer format (bytes)
const parser3 = new DxfParser({ thumbnailImageFormat: 'buffer' })
const result3 = parser3.parseSync(dxfContent)
// Node.js: result3.thumbnailImage.data is a Buffer
// Save to file: fs.writeFileSync('thumbnail.bmp', result3.thumbnailImage.data)
```

**Available formats:**
- `'base64'` (default): Base64-encoded string, ideal for web applications
- `'hex'`: Raw hexadecimal string from the DXF file
- `'buffer'`: A Node.js `Buffer` when `Buffer` exists, otherwise a `Uint8Array`
  with the same bytes (browsers, web workers)

All three formats work without Node.js `Buffer`, so `'base64'` also works in
browsers and web workers. The type of `data` is `string | Buffer | Uint8Array`.

> [!NOTE]
> The thumbnail image in DXF files is typically in BMP format.

### `parseSync`

```ts
const parser = new DxfParser()
return parser.parseSync(dxfText) // ASCII DXF as a string
```

### `parseBuffer`

```ts
const parser = new DxfParser({ encoding: 'utf-8' })
return parser.parseBuffer(new Uint8Array(bytes)) // ASCII or binary DXF
```

Binary DXF is detected from its sentinel. ASCII bytes are decoded with the
`encoding` option.

### `parseStream`

```ts
import fs from 'fs'
const parser = new DxfParser()
const fileStream = fs.createReadStream('dxf file path')
return await parser.parseStream(fileStream)
```

The stream is parsed while it is read (see `DxfStreamParser` below), so the
file text is never held in memory as a whole.

If the stream emits strings (e.g. `{ encoding: 'utf8' }`), they are used as
already-decoded text and the `encoding` option does not apply; emit raw bytes
to decode with another encoding. A stream must not mix string and byte chunks.

### `DxfStreamParser` (large files)

Push chunks as they arrive and receive entities one by one. The final
`dxf` is the same as `DxfParser.parseBuffer` returns for the same input.

```ts
import fs from 'fs'
import { DxfStreamParser } from 'dxf-json'

const parser = new DxfStreamParser({ retainEntities: false })
parser.addEventListener('entity', (e) => {
  const entity = (e as CustomEvent).detail // one parsed entity
})
parser.addEventListener('section', (e) => console.log('done:', (e as CustomEvent).detail))

for await (const chunk of fs.createReadStream('big.dxf')) parser.write(chunk)
const dxf = parser.end() // header, tables, blocks, objects (entities empty when retainEntities is false)

// or: await parser.parseIterable(readable)
//     await parser.parseReadableStream((await fetch(url)).body!)
```

`write()` accepts `Uint8Array`, `ArrayBuffer` or `string` chunks.

Options: `encoding`, `encodingFailureFatal`, `thumbnailImageFormat`,
`retainEntities` (default `true`), `entityBatchGroups` (groups per entity batch,
default `4096`).

- ASCII DXF is parsed incrementally: each section when its `ENDSEC` arrives,
  ENTITIES in batches. Only the current section/batch is kept as raw text.
- Malformed input that a section parser cannot handle in isolation is
  buffered from that point and parsed exactly like `DxfParser`.
- Binary DXF is accepted but buffered until `end()`.

### `parseFromUrl`

```ts
const parser = new DxfParser()
return await parser.parseFromUrl(url, requestInit) // requestInit is optional
```

The response body is parsed with `parseBuffer` (ASCII or binary DXF). It
throws when the response is not ok or the body is empty.

## Parsing Notes

How records are read:

- Every entity, table entry, object and class is read to the end of its
  record (the next group code `0`).
- A group code the parser does not know is skipped and the groups after it
  are still parsed.
- When a single-value group code appears twice in a record, the first value
  is kept.
- A `100` subclass marker the parser does not know is skipped together with
  all its groups, up to the next known `100`, xdata (`1001`) or the end of
  the record. This only applies to parsers that match `100` by value. Parsers
  whose `100` snippet takes any value (e.g. `LINE`, which stores it in
  `subclassMarker`) take the first `100` as is, read the groups after it into
  their own fields, and treat a later `100` as a repeat, so the rest of that
  record may be skipped.
- `xdata` (group `1001` and after) is an array with one item per
  application. Entities, table entries and objects all carry it.
- Objects without a dedicated parser (e.g. `VISUALSTYLE`, `MATERIAL`) keep
  the common object fields and every other group in `groups`
  (`{ code, value }[]` in file order).
- MULTILEADER: the `CONTEXT_DATA{` values are kept in `contextData` under
  their own names. The flat fields on the entity keep their old meaning,
  which mixes context and entity-level values. Read `contextData` for context
  values.
- ATTRIB / ATTDEF: for a multiline attribute, the MTEXT groups after
  `101 Embedded Object` are kept in `embeddedMText`.
- Entities without `100 AcDbEntity` (e.g. R12 files) are parsed the same way.

See [docs/return-types.md](docs/return-types.md#4-behaviour-notes) for the full list.

Behaviours kept for backward compatibility:

- `isInvisible` is `true` when DXF group code 60 is `1` (the entity is hidden).
  It is omitted when code 60 is not written (the entity is visible).
- `isVisible` is **deprecated** (removed in v1.0). It is the raw boolean of
  code 60, so `isVisible: true` actually means *hidden*. Use `isInvisible`.
- Entities/blocks without a handle (code 5, e.g. R12 files) get a generated
  **numeric** handle (`0`, `1`, `2`, ...) from a counter shared by the process,
  not a hex string.

Malformed input that is tolerated:

- Boolean group codes (290-299) with values other than `0`/`1` are read as
  `true` when non-zero instead of throwing.
- A point whose `20` (y) group is missing gets `y = 0` instead of throwing.
- `ENDBLK` without `100 AcDbBlockEnd` (R12) ends the block at the next `0` group.

Numeric precision:

- Real values are JavaScript `number` (IEEE 754 double), read with correct
  rounding, so a shortest round-trip string written by a CAD program is read
  back to exactly the same double. Binary DXF reals are exact.
- A malformed real (`1,5`, `1.#INF`, `-1.#IND`, `12.5mm`, empty) becomes `NaN`
  instead of a truncated finite number. `Infinity` is still accepted.
- 64-bit integer codes (160-169) are `number`, so values above 2^53 are rounded.
  This is a known limit; changing it would change the return type.
- Handles stay hex strings and are never rounded.

See [docs/return-types.md](docs/return-types.md#5-numeric-precision) for details.

## Contribution

See [CONTRIBUTING.md](https://github.com/dotoritos-kim/dxf-json/blob/main/CONTRIBUTING.md)
