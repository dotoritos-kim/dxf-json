# Return types

This page documents the objects returned by `DxfParser.parseSync()` /
`parseBuffer()` / `parseStream()` / `parseFromUrl()` and by
`DxfStreamParser.end()` (all give the same result for the same input). Everything here is read from the source
(`src/parser/types.ts`, `src/parser/**/types.ts` and the parsers that set
defaults). JSON examples are real parser output produced by running
`DxfParser.parseSync()` on the test fixtures in this repository
(`src/parser/entities/*/tc*.partial_dxf` wrapped in an `ENTITIES` section, and
`sample/A_000217.dxf`).

Conventions used below:

- **Code** is the DXF group code. Handles are hexadecimal strings.
- **Default** is the value set when the group code is absent. "—" means the
  field is simply omitted (`undefined`) when the code is absent.
- Fields are only present in the output when the code appears in the file,
  unless a default is listed.
- `Point3D` is `{ x: number, y: number, z: number }`. `z` is optional for
  2D points (missing `30` leaves `z` out).

## 1. `ParsedDxf`

Defined in `src/parser/types.ts`.

```ts
interface ParsedDxf {
  header: DxfHeader
  classes: DxfClass[]
  tables: {
    BLOCK_RECORD?: DxfTable<BlockRecordTableEntry>
    DIMSTYLE?: DxfTable<DimStylesTableEntry>
    STYLE?: DxfTable<StyleTableEntry>
    LAYER?: DxfTable<LayerTableEntry>
    LTYPE?: DxfTable<LTypeTableEntry>
    VPORT?: DxfTable<VPortTableEntry>
  }
  blocks: Record<string, DxfBlock>
  entities: CommonDxfEntity[]
  objects: {
    byName: Record<string, CommonDXFObject[]>
    byTree?: CommonDXFObject
  }
  thumbnailImage?: { size: number; data: string | Buffer | Uint8Array }
  acdsData?: AcdsData
}
```

| Field            | Source section        | Notes |
| ---------------- | --------------------- | ----- |
| `header`         | `HEADER`              | Header variables keyed by name without `$` (see `src/types/dxfHeader.ts`). `{}` when the section is missing. |
| `classes`        | `CLASSES`             | One `DxfClass` per `0 CLASS`, from every `CLASSES` section in file order. `[]` when the section is missing or has no `CLASS` record (before this, the key was left out). |
| `tables`         | `TABLES`              | Keyed by table name. APPID, BLOCK_RECORD, DIMSTYLE, LAYER, LTYPE, STYLE, UCS, VIEW and VPORT are parsed and all nine are declared in the type. Each `DxfTable` holds its records in `entries`. Any other table name still appears as a key (`{ name, entries: [] }`), but its records are not parsed. |
| `blocks`         | `BLOCKS`              | Keyed by block name. Each `DxfBlock` carries its own `entities` array, parsed with the same entity parsers as the `ENTITIES` section. |
| `entities`       | `ENTITIES`            | Model/paper space entities in file order. Narrow by `type` (see below). |
| `objects.byName` | `OBJECTS`             | Parsed objects grouped by object name (`DICTIONARY`, `LAYOUT`, `MLEADERSTYLE`, `MLINESTYLE`, `GROUP`, `IMAGEDEF`, `PLOTSETTINGS`, `SPATIAL_FILTER`, `LAYER_FILTER`, `LAYER_INDEX`, `DIMASSOC`, `ACDBDICTIONARYWDFLT`, `XRECORD`, `SCALE`, `DICTIONARYVAR`, `WIPEOUTVARIABLES`, `RASTERVARIABLES`, `SORTENTSTABLE`). Any other object type (e.g. `VISUALSTYLE`, `MATERIAL`, `TABLESTYLE`, `CELLSTYLEMAP`, `ACDBPLACEHOLDER`) is kept with the common object fields and its other groups raw in `groups`; see 3.13. |
| `objects.byTree` | —                     | Declared in the type but currently always `undefined`. |
| `thumbnailImage` | `THUMBNAILIMAGE`      | Present only when the section exists (usually BMP data). `data` depends on `thumbnailImageFormat`: `'base64'` (default) and `'hex'` give a string; `'buffer'` gives a Node `Buffer`, or a `Uint8Array` where `Buffer` does not exist (browsers, workers). No format needs `Buffer`. |
| `acdsData`       | `ACDSDATA`            | R2013+. Present only when the section exists (before this, the section was silently skipped). Raw, see below. |

`AcdsData` (`src/parser/acdsData/types.ts`) keeps the section as read; nothing
is decoded (the 310 data of `AcDb3DSolid_ASM_Data` records is SAB, the ACIS
data of 3DSOLID/REGION/BODY/SURFACE in R2013+ files):

| Field | Type | Notes |
| ----- | ---- | ----- |
| `groups` | `{ code, value }[]` | Groups before the first record (`70`, `71`, ...). |
| `schemas[]` | `{ schemaIndex?, name?, groups }` | One per `0 ACDSSCHEMA`. `schemaIndex` = first `90`, `name` = first `1` (e.g. `AcDb3DSolid_ASM_Data`). |
| `records[]` | `{ schemaIndex?, entityHandle?, groups }` | One per `0 ACDSRECORD`. `schemaIndex` = first `90`; `entityHandle` = the `320` after `2 AcDbDs::ID` (handle of the owning entity, e.g. a 3DSOLID). |

`groups` lists every group of the record in file order (the leading `0` not
included). A run of consecutive `310` groups becomes one group whose value is
the joined hex string as written (binary DXF gives lower-case hex, ASCII DXF keeps the file's case).

## 2. Common entity fields

Every entity extends `CommonDxfEntity` (`src/parser/entities/shared.ts`). These
groups are recognised for all entity types.

| Field | TS type | Code | Default | Meaning |
| ----- | ------- | ---- | ------- | ------- |
| `type` | `string` | 0 | — | Entity type name, the discriminator (`'LINE'`, `'SHAPE'`, `'ACAD_TABLE'`, ...). |
| `handle` | `string \| number` | 5 | generated | Entity handle. Files without handles (R12) get a generated numeric handle, see Parsing Notes in the README; the type says so since the R12 fix below. |
| `ownerBlockRecordSoftId` | `string?` | 330 | — | Soft pointer to the owner: the BLOCK_RECORD of the space/block, or for SEQEND/VERTEX/ATTRIB the owning POLYLINE/INSERT. |
| `isInPaperSpace` | `boolean?` | 67 | — | `true` when in paper space. |
| `layer` | `string` | 8 | — | Layer name. |
| `layoutTabName` | `string?` | 410 | — | Layout tab name. |
| `lineType` | `string?` | 6 | — | Linetype name (absent = BYLAYER). |
| `materialObjectHardId` | `string?` | 347 | — | Hard pointer to a MATERIAL object. |
| `visualStyleHardId` | `string?` | 348 | — | Hard pointer to a VISUALSTYLE object, written in the AcDbEntity subclass by newer files (e.g. AC1032). On VIEWPORT, a 348 inside AcDbViewport still goes to `visualStyleId`. |
| `colorIndex` | `ColorIndex?` | 62 | — | ACI color (0 = BYBLOCK, 256 = BYLAYER). |
| `lineweight` | `number?` | 370 | — | Lineweight enum value. |
| `lineTypeScale` | `number?` | 48 | — | Linetype scale (DXF default 1, not filled in). |
| `isVisible` | `boolean?` | 60 | — | **Raw** boolean of code 60. DXF `60 = 1` means *invisible*, so `isVisible: true` means **hidden**. Absent when code 60 is not written (visible). **Deprecated** — use `isInvisible`; removed in v1.0. |
| `isInvisible` | `boolean?` | 60 | — | `true` = entity is hidden (DXF `60 = 1`). Absent when code 60 is not written (visible). Same value as `isVisible`, correct name. |
| `proxyByte` | `number?` | 92, 160 | — | Byte count of proxy graphics. |
| `proxyEntity` | `string?` | 310 | — | Proxy graphics, all 310 chunks concatenated into one hex string. |
| `color` | `ColorInstance?` | 420 | — | True color (24-bit). No fallback from 62. |
| `colorName` | `string?` | 430 | — | Color name. |
| `transparency` | `number?` | 440 | — | Transparency value. |
| `plotStyleType` | `PlotStyleType?` | 380 | — | Plot style name type. |
| `plotStyleHardId` | `string?` | 390 | — | Hard pointer to plot style name object. |
| `shadowMode` | `ShadowMode?` | 284 | — | 0 cast+receive, 1 cast, 2 receive, 3 ignore. |
| `xdata` | `XData[]?` | 1001 + 1000..1071 | — | Extended data, one item per application (`{ appName, value }`). `1002 {`...`}` produce nested arrays; 1010-style points become `Point3D`. |
| `extensions` | `Record<string, ScannerGroup[]>?` | 102 | — | `{ACAD_XDICTIONARY`, `{ACAD_REACTORS` and other `{app` groups, keyed by name without `{`. The `102` brackets themselves are not included. Reactors appear as `{ code: 330, value: '<handle>' }` items. |

Most entity types also carry `subclassMarker` (the last `100` value read, or a
fixed string such as `'AcDbShape'`).

Common object fields (`CommonDXFObject`, `src/parser/objects/types.ts`):
`name` (object name, code 0), `handle` (5), `ownerObjectId` (330),
`extensions` (102 groups, as above), `xdata` (as above).

## 3. Entity and object reference

### 3.1 MLEADERSTYLE (object)

- Exported type: `MLeaderStyleDXFObject` (`src/parser/objects/mleaderStyle/types.ts`)
- Discriminator: `name === 'MLEADERSTYLE'` (objects use `name`, not `type`)
- Location: `parsed.objects.byName.MLEADERSTYLE` (array)

**Finding a style.** The root `DICTIONARY` (owner `'0'`) has an entry
`ACAD_MLEADERSTYLE` pointing at a dictionary whose `entries` map style names to
style handles:

```ts
const dicts = parsed.objects.byName.DICTIONARY ?? []
const root = dicts.find((d) => d.ownerObjectId === '0')
const styleDictHandle = root.entries.find((e) => e.name === 'ACAD_MLEADERSTYLE')?.objectSoftId
const styleDict = dicts.find((d) => d.handle === styleDictHandle)
const handle = styleDict.entries.find((e) => e.name === 'Standard')?.objectSoftId
const style = parsed.objects.byName.MLEADERSTYLE.find((s) => s.handle === handle)
```

MULTILEADER entities reference their style by handle (`leaderStyleId`, code 340).
The style itself references: `leaderLineTypeId` (LTYPE), `arrowheadId` (BLOCK_RECORD,
`'0'` = default arrow), `textStyleId` (STYLE), `blockContentId` (BLOCK_RECORD).
`ownerObjectId` and the `ACAD_REACTORS` extension point to the
`ACAD_MLEADERSTYLE` dictionary.

All fields are optional except `subclassMarker`; no defaults are filled in.

| Field | TS type | Code | Meaning |
| ----- | ------- | ---- | ------- |
| `subclassMarker` | `'AcDbMLeaderStyle'` | 100 | Subclass marker |
| `unknown1` | `number` | 179 | Undocumented (AutoCAD writes 2) |
| `contentType` | `number` | 170 | 0 none, 1 block, 2 MText |
| `drawMLeaderOrderType` | `number` | 171 | Draw MLeader order |
| `drawLeaderOrderType` | `number` | 172 | Draw leader order |
| `maxLeaderSegmentPoints` | `number` | 90 | Max leader points |
| `firstSegmentAngleConstraint` | `number` | 40 | First segment angle |
| `secondSegmentAngleConstraint` | `number` | 41 | Second segment angle |
| `leaderLineType` | `number` | 173 | 0 invisible, 1 straight, 2 spline |
| `leaderLineColor` | `number` | 91 | Raw color value |
| `leaderLineTypeId` | `string` | 340 | LTYPE handle |
| `leaderLineWeight` | `number` | 92 | Lineweight |
| `landingEnabled` | `boolean` | 290 | Enable landing |
| `landingGap` | `number` | 42 | Landing gap |
| `doglegEnabled` | `boolean` | 291 | Enable dogleg |
| `doglegLength` | `number` | 43 | Dogleg length |
| `description` | `string` | 3 | Style description |
| `arrowheadId` | `string` | 341 | Arrow block record handle |
| `arrowheadSize` | `number` | 44 | Arrow size |
| `defaultMTextContents` | `string` | 300 | Default MText |
| `textStyleId` | `string` | 342 | STYLE handle |
| `textLeftAttachmentType` | `number` | 174 | Left attachment |
| `textAngleType` | `number` | 175 | Text angle type |
| `textAlignmentType` | `number` | 176 | Text alignment |
| `textRightAttachmentType` | `number` | 178 | Right attachment |
| `textColor` | `number` | 93 | Raw color value |
| `textHeight` | `number` | 45 | Text height |
| `textFrameEnabled` | `boolean` | 292 | Frame text |
| `textAlignAlwaysLeft` | `boolean` | 297 | Always left-align |
| `alignSpace` | `number` | 46 | Align space |
| `blockContentId` | `string` | 343 | Block content handle |
| `blockContentColor` | `number` | 94 | Raw color value |
| `blockContentScale` | `Point3D` | 47 / 49 / 140 | x / y / z scale |
| `blockContentScaleEnabled` | `boolean` | 293 | Enable block scale |
| `blockContentRotation` | `number` | 141 | Block rotation |
| `blockContentRotationEnabled` | `boolean` | 294 | Enable block rotation |
| `blockContentConnectionType` | `number` | 177 | Connection type |
| `scale` | `number` | 142 | Overall scale |
| `overwritePropertyValue` | `boolean` | 295 | Overwrite flag |
| `annotative` | `boolean` | 296 | Annotative |
| `breakGapSize` | `number` | 143 | Break gap |
| `textAttachmentDirection` | `number` | 271 | 0 horizontal, 1 vertical |
| `bottomTextAttachmentDirection` | `number` | 272 | 9 center, 10 underline+center |
| `topTextAttachmentDirection` | `number` | 273 | 9 center, 10 overline+center |
| `unknown2` | `boolean` | 298 | Undocumented (raw value, not converted) |
| `xdata` | `XData[]` | 1001 | e.g. `ACAD_MLEADERVER` |

Example (`sample/A_000217.dxf`):

```json
{
  "name": "MLEADERSTYLE",
  "handle": "D9B071D01A0C1AB8",
  "extensions": { "ACAD_REACTORS": [{ "code": 330, "value": "D9B071D01A0C1AB7" }] },
  "ownerObjectId": "D9B071D01A0C1AB7",
  "subclassMarker": "AcDbMLeaderStyle",
  "contentType": 2, "drawMLeaderOrderType": 1, "drawLeaderOrderType": 0,
  "maxLeaderSegmentPoints": 2,
  "firstSegmentAngleConstraint": 0, "secondSegmentAngleConstraint": 0,
  "leaderLineType": 1, "leaderLineColor": -1056964608,
  "leaderLineTypeId": "D9B071D01A0ACD2D", "leaderLineWeight": -2,
  "landingEnabled": true, "landingGap": 0.09,
  "doglegEnabled": true, "doglegLength": 0.36,
  "description": "Standard",
  "arrowheadId": "0", "arrowheadSize": 0.18,
  "defaultMTextContents": "",
  "textStyleId": "D9B071D01A0ACD2B",
  "textLeftAttachmentType": 1, "textRightAttachmentType": 6,
  "textAngleType": 1, "textAlignmentType": 0,
  "textColor": -1056964608, "textHeight": 0.18,
  "textFrameEnabled": false, "textAlignAlwaysLeft": false, "alignSpace": 0.18,
  "blockContentId": "0", "blockContentColor": -1056964608,
  "blockContentScale": { "x": 1, "y": 1, "z": 1 },
  "blockContentScaleEnabled": true, "blockContentRotation": 0,
  "blockContentRotationEnabled": true, "blockContentConnectionType": 0,
  "scale": 1, "overwritePropertyValue": false, "annotative": false,
  "breakGapSize": 0.125,
  "xdata": [{ "appName": "ACAD_MLEADERVER", "value": [2] }]
}
```

The dictionary that points at it (same file):

```json
{
  "name": "DICTIONARY", "handle": "D9B071D01A0C1AB7",
  "ownerObjectId": "D9B071D01A0ACD26",
  "subclassMarker": "AcDbDictionary", "recordCloneFlag": 1,
  "entries": [{ "name": "Standard", "objectSoftId": "D9B071D01A0C1AB8" }]
}
```

### 3.2 SHAPE

- Exported type: `ShapeEntity` (`src/parser/entities/shape/types.ts`)
- Discriminator: `type === 'SHAPE'`
- References: `shapeName` is a shape name inside a shape file (.shx) that is
  registered as a STYLE table entry with the shape-file flag. The parser does
  not resolve it. Owner via `ownerBlockRecordSoftId`.

| Field | TS type | Code | Default | Meaning |
| ----- | ------- | ---- | ------- | ------- |
| `subclassMarker` | `'AcDbShape'` | 100 | — | Subclass marker |
| `thickness` | `number` | 39 | `0` | Thickness |
| `insertionPoint` | `Point3D` | 10/20/30 | — | Insertion point |
| `size` | `number` | 40 | — | Size |
| `shapeName` | `string` | 2 | — | Shape name |
| `rotation` | `number` | 50 | `0` | Rotation angle (degrees) |
| `xScale` | `number` | 41 | `1` | Relative X scale |
| `obliqueAngle` | `number` | 51 | `0` | Oblique angle (degrees) |
| `extrusionDirection` | `Point3D` | 210/220/230 | `{x:0,y:0,z:1}` | Extrusion direction |

Example (`shape/tc0.partial_dxf`):

```json
{
  "handle": "19AAD3", "ownerBlockRecordSoftId": "19AA62", "layer": "0",
  "colorIndex": 7, "subclassMarker": "AcDbShape",
  "insertionPoint": { "x": 100, "y": 200, "z": 0 },
  "size": 2.5, "shapeName": "ARROW", "rotation": 45, "xScale": 1.5,
  "obliqueAngle": 10, "thickness": 0.5,
  "extrusionDirection": { "x": 0, "y": 0, "z": 1 },
  "type": "SHAPE"
}
```

### 3.3 SURFACE family

- Exported types (`src/parser/entities/surface/types.ts`): `SurfaceEntityBase`,
  `SurfaceEntity`, `PlaneSurfaceEntity`, `NurbSurfaceEntity`,
  `ExtrudedSurfaceEntity`, `SweptSurfaceEntity`, `RevolvedSurfaceEntity`,
  `LoftedSurfaceEntity`, `SweepOptions`, and the union `AnySurfaceEntity`.
- Discriminators: `'SURFACE'`, `'PLANESURFACE'`, `'NURBSURFACE'`,
  `'EXTRUDEDSURFACE'`, `'SWEPTSURFACE'`, `'REVOLVEDSURFACE'`, `'LOFTEDSURFACE'`.
- References: `historyObjectSoftId` (350) points to the history object;
  `materialObjectHardId` (347) to a MATERIAL. Swept / revolved / lofted
  profiles are embedded as binary blobs, not handles.
- No defaults are set for any surface field.

`subclassMarker` holds `'AcDbSurface'`; the subtype marker (e.g.
`'AcDbExtrudedSurface'`) goes to `surfaceSubclassMarker`. Binary data is a
`90` size followed by `310` chunks, which are concatenated into one hex string.
Matrices (`transform` etc.) are arrays of 16 numbers collected from repeated codes.

**Base fields (all 7 types)**

| Field | TS type | Code | Meaning |
| ----- | ------- | ---- | ------- |
| `version` | `number?` | 70 | Modeler format version (R2010 and before) |
| `data` | `string?` | 1 / 3 | ACIS data (absent in R2013+, stored in AcDsData) |
| `hasRevisionGuid` | `boolean?` | 290 | AcDbModelerGeometry flag |
| `guid` | `string?` | 2 | Revision GUID |
| `historyObjectSoftId` | `string?` | 350 | History object handle |
| `uIsolineCount` | `number` | 71 | U isolines |
| `vIsolineCount` | `number` | 72 | V isolines |

**PLANESURFACE**: `surfaceSubclassMarker?` (100, `'AcDbPlaneSurface'`), `classId?` (90).
**NURBSURFACE**: `surfaceSubclassMarker?` (100). **SURFACE**: base fields only.

**SweepOptions** (shared by EXTRUDEDSURFACE and SWEPTSURFACE, all optional)

| Field | Code | | Field | Code |
| ----- | ---- |-| ----- | ---- |
| `draftAngle` | 42 | | `isSolid` | 290 |
| `draftStartDistance` | 43 | | `sweepAlignment` | 70 (0 none, 1 align, 2 translate sweep, 3 translate path) |
| `draftEndDistance` | 44 | | `isAlignedToStart` | 292 |
| `twistAngle` | 45 | | `isBanked` | 293 |
| `scaleFactor` | 48 | | `isBasePointSet` | 294 |
| `alignAngle` | 49 | | `isSweepEntityTransformComputed` | 295 |
| `sweepEntityTransform` (`number[16]`) | 46 | | `isPathEntityTransformComputed` | 296 |
| `pathEntityTransform` (`number[16]`) | 47 | | `referenceVectorForTwist` (`Point3D`) | 11 |

**EXTRUDEDSURFACE** (+ SweepOptions)

| Field | TS type | Code |
| ----- | ------- | ---- |
| `classId` | `number` | 90 |
| `sweepEntityDataSize` / `sweepEntityData` | `number` / `string` | 90 + 310... |
| `sweepVector` | `Point3D` | 10 |
| `transform` | `number[]` | 40 (x16) |

**SWEPTSURFACE** (+ SweepOptions)

| Field | TS type | Code |
| ----- | ------- | ---- |
| `sweepEntityId` | `number` | 90 |
| `sweepEntityDataSize` / `sweepEntityData` | `number` / `string` | 90 + 310... |
| `pathEntityId` | `number` | 90 |
| `pathEntityDataSize` / `pathEntityData` | `number` / `string` | 90 + 310... |
| `sweepEntityTransformMatrix` | `number[]` | 40 (x16) |
| `pathEntityTransformMatrix` | `number[]` | 41 (x16) |

**REVOLVEDSURFACE**

| Field | TS type | Code |
| ----- | ------- | ---- |
| `revolveEntityId` | `number` | 90 |
| `revolveEntityDataSize` / `revolveEntityData` | `number` / `string` | 90 + 310... |
| `axisPoint` | `Point3D` | 10 |
| `axisVector` | `Point3D` | 11 |
| `revolveAngle` | `number` | 40 |
| `startAngle` | `number` | 41 |
| `transform` | `number[]` | 42 (x16) |
| `draftAngle`, `draftStartDistance`, `draftEndDistance`, `twistAngle` | `number?` | 43, 44, 45, 46 |
| `isSolid`, `isCloseToAxis` | `boolean?` | 290, 291 |

**LOFTEDSURFACE**

| Field | TS type | Code |
| ----- | ------- | ---- |
| `transform` | `number[]` | 40 (x16) |
| `entityData` | `{ size: number; data: string }[]?` | 90 + 310... (cross sections, guides, path) |
| `planeNormalLoftingType` | `number?` | 70 (0 none, 1 first, 2 last, 3 both, 4 all) |
| `startDraftAngle`, `endDraftAngle` | `number?` | 41, 42 |
| `startDraftMagnitude`, `endDraftMagnitude` | `number?` | 43, 44 |
| `isArcLengthParameterization`, `isNoTwist`, `isAlignDirection`, `isSimpleSurfaces`, `isClosed`, `isRuled`, `isVirtualGuide` | `boolean?` | 290, 291, 292, 293, 294, 295, 296 |

Example, plain SURFACE (`surface/tc0.partial_dxf`, xdata shortened):

```json
{
  "handle": "98E3FD", "ownerBlockRecordSoftId": "98E3F2", "layer": "HA-K",
  "materialObjectHardId": "663A6E", "colorIndex": 8,
  "proxyByte": 8, "proxyEntity": "0800000000000000",
  "hasRevisionGuid": true, "guid": "{91ca2de8-6656-0c49-9bcc-02ddcf2c8f71}",
  "subclassMarker": "AcDbSurface", "uIsolineCount": 6, "vIsolineCount": 6,
  "xdata": [{ "appName": "ACAD_STEPID", "value": [604] }],
  "type": "SURFACE"
}
```

Example, EXTRUDEDSURFACE and REVOLVEDSURFACE (`surface/tc1.partial_dxf`):

```json
[
  {
    "handle": "A1", "ownerBlockRecordSoftId": "1F", "layer": "0",
    "version": 1, "data": "ACISDATA",
    "subclassMarker": "AcDbSurface", "uIsolineCount": 2, "vIsolineCount": 3,
    "surfaceSubclassMarker": "AcDbExtrudedSurface", "classId": 17,
    "sweepEntityData": "AABBCCDD", "sweepEntityDataSize": 4,
    "sweepVector": { "x": 0, "y": 0, "z": 5 },
    "transform": [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1],
    "draftAngle": 0, "draftStartDistance": 0, "draftEndDistance": 0,
    "twistAngle": 0, "scaleFactor": 1, "alignAngle": 0,
    "sweepEntityTransform": [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    "pathEntityTransform": [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    "isSolid": false, "sweepAlignment": 2, "isAlignedToStart": true,
    "isBanked": false, "isBasePointSet": false,
    "isSweepEntityTransformComputed": true, "isPathEntityTransformComputed": true,
    "referenceVectorForTwist": { "x": 1, "y": 0, "z": 0 },
    "type": "EXTRUDEDSURFACE"
  },
  {
    "handle": "A2", "layer": "0",
    "hasRevisionGuid": false, "guid": "{00000000-0000-0000-0000-000000000000}",
    "subclassMarker": "AcDbSurface", "uIsolineCount": 0, "vIsolineCount": 0,
    "surfaceSubclassMarker": "AcDbRevolvedSurface",
    "revolveEntityId": 23, "revolveEntityData": "EEFF", "revolveEntityDataSize": 2,
    "axisPoint": { "x": 1, "y": 2, "z": 3 }, "axisVector": { "x": 0, "y": 0, "z": 1 },
    "revolveAngle": 3.14, "startAngle": 0.5,
    "transform": [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1],
    "draftAngle": 0, "draftStartDistance": 0, "draftEndDistance": 0, "twistAngle": 0,
    "isSolid": true, "isCloseToAxis": false,
    "type": "REVOLVEDSURFACE"
  }
]
```

### 3.4 SEQEND

- Exported type: `SeqendEntity` (`src/parser/entities/seqend/types.ts`)
- Discriminator: `type === 'SEQEND'`
- Fields: common entity fields only (plus `subclassMarker` if a `100` group is
  written). No defaults.
- References: `ownerBlockRecordSoftId` (330) is the handle of the POLYLINE
  (end of its VERTEX list) or INSERT (end of its ATTRIB list, when INSERT
  code 66 = 1) that owns the sequence. Nothing references a SEQEND.

Example (`seqend/tc0.partial_dxf`):

```json
{ "handle": "1A3", "ownerBlockRecordSoftId": "19F", "layer": "WALL", "type": "SEQEND" }
```

### 3.5 ACAD_TABLE

- Exported types (`src/parser/entities/table/types.ts`): `TableEntity`,
  `TableCell`, `TableCellValue`
- Discriminator: `type === 'ACAD_TABLE'`
- References: `tableStyleId` (342) TABLESTYLE object; `blockRecordHandle` (343)
  the anonymous `*T` BLOCK_RECORD holding the rendered geometry (also named by
  `name`, so `parsed.blocks[table.name]`); cell `blockTableRecordHandle` (340)
  block of a block cell; `attrDefHandles` (331) ATTDEFs; `fieldObjectId` (344)
  FIELD object.

**Header (`TableEntity`)**

| Field | TS type | Code | Default | Meaning |
| ----- | ------- | ---- | ------- | ------- |
| `subclassMarker` | `'AcDbTable'` | 100 | — | Subclass marker |
| `name` | `string` | 2 | — | Anonymous block name (`*T1`) |
| `startPoint` | `Point3D` | 10/20/30 | — | Insertion point |
| `version` | `number?` | 280 | — | Table data version |
| `tableStyleId` | `string?` | 342 | — | TABLESTYLE handle |
| `blockRecordHandle` | `string?` | 343 | — | Owning block record handle |
| `directionVector` | `Point3D?` | 11/21/31 | — | Horizontal direction |
| `tableValue` | `number?` | 90 | — | Flag for table value |
| `rowCount` | `number` | 91 | — | Rows |
| `columnCount` | `number` | 92 | — | Columns |
| `overrideFlag` | `number?` | 93 | — | Table override flag |
| `borderColorOverrideFlag` | `number?` | 94 | — | Border color override |
| `borderLineweightOverrideFlag` | `number?` | 95 | — | Border lineweight override |
| `borderVisibilityOverrideFlag` | `number?` | 96 | — | Border visibility override |
| `rowHeights` | `number[]` | 141 (repeated) | `[]` | Row heights |
| `columnWidths` | `number[]` | 142 (repeated) | `[]` | Column widths |
| `extrusionDirection` | `Point3D?` | 210 | — | Extrusion |
| `cells` | `TableCell[]` | from 171 | `[]` | Cells in row-major order (`rowCount * columnCount`) |

**Cell (`TableCell`)** — a new cell starts at each `171`. All fields except
`cellType` are optional.

| Field | Code | | Field | Code |
| ----- | ---- |-| ----- | ---- |
| `cellType` (1 text, 2 block) | 171 | | `textColor` | 64 |
| `flag` | 172 | | `backgroundColor` | 63 |
| `mergedValue` | 173 | | `isBackgroundFilled` | 283 |
| `autoFit` | 174 | | `top/right/bottom/leftBorderColor` | 69 / 65 / 66 / 68 |
| `borderWidth` (columns spanned) | 175 | | `top/right/bottom/leftBorderLineweight` | 279 / 275 / 276 / 278 |
| `borderHeight` (rows spanned) | 176 | | `top/right/bottom/leftBorderVisibility` | 289 / 285 / 286 / 288 |
| `overrideFlag` | 91 | | `extendedFlags` | 92 |
| `virtualEdgeFlag` | 178 | | `blockTableRecordHandle` | 340 |
| `rotation` | 145 | | `blockScale` | 144 |
| `fieldObjectId` | 344 | | `attrDefCount` | 179 |
| `text` (legacy; 2/3 chunks + 1) | 1 | | `attrDefHandles` (`string[]`) | 331 |
| `textStyle` | 7 | | `attrDefTexts` (`string[]`) | 300 |
| `textHeight` | 140 | | `value` (`TableCellValue`) | 301 ... 304 |
| `alignment` | 170 | | | |

**Cell value (`TableCellValue`)** — the `301 CELL_VALUE` ... `304 ACVALUE_END` block.

| Field | TS type | Code | Meaning |
| ----- | ------- | ---- | ------- |
| `flags` | `number?` | 93 | Value flags |
| `dataType` | `number?` | 90 | 0 unknown, 1 long, 2 double, 4 string, 8 date, 16 point2d, 32 point3d, 64 object id, 128 buffer, 256 result buffer, 512 general |
| `string` | `string?` | 2 chunks + 1 | String value |
| `double` | `number?` | 140 | Double value |
| `long` | `number?` | 91 | Long value |
| `point` | `Point3D?` | 11/21/31 | Point value |
| `unitType` | `number?` | 94 | Unit type |
| `formatString` | `string?` | 300 | Format string |
| `formattedValue` | `string?` | 302 | Display text |

Example (`table/tc0.partial_dxf`):

```json
{
  "handle": "29F", "ownerBlockRecordSoftId": "1F", "subclassMarker": "AcDbTable",
  "layer": "0", "colorIndex": 256, "name": "*T1",
  "startPoint": { "x": 408.2, "y": 340.8, "z": 0 },
  "version": 0, "tableStyleId": "28C", "blockRecordHandle": "28D",
  "directionVector": { "x": 1, "y": 0, "z": 0 },
  "tableValue": 0, "rowCount": 1, "columnCount": 3, "overrideFlag": 0,
  "borderColorOverrideFlag": 0, "borderLineweightOverrideFlag": 0,
  "borderVisibilityOverrideFlag": 0,
  "rowHeights": [7.5], "columnWidths": [30, 20, 10],
  "cells": [
    {
      "cellType": 1, "flag": 0, "mergedValue": 0, "autoFit": 0,
      "borderWidth": 2, "borderHeight": 1, "overrideFlag": 262201,
      "virtualEdgeFlag": 0, "rotation": 0, "textStyle": "Standard",
      "textHeight": 3.5, "alignment": 5, "textColor": 0, "extendedFlags": 0,
      "value": {
        "flags": 0, "dataType": 4, "string": "Hello-World", "unitType": 0,
        "formatString": "", "formattedValue": "Hello-World"
      }
    },
    {
      "cellType": 1, "flag": 0, "mergedValue": 1, "overrideFlag": 0,
      "isBackgroundFilled": true, "backgroundColor": 3,
      "value": { "flags": 3, "dataType": 0, "unitType": 0, "formatString": "", "formattedValue": "" }
    },
    {
      "cellType": 2, "flag": 0, "blockTableRecordHandle": "1A2", "blockScale": 1.5,
      "attrDefCount": 1, "attrDefHandles": ["1B3"], "attrDefTexts": ["ATTVAL"]
    }
  ],
  "type": "ACAD_TABLE"
}
```

### 3.6 TRACE

- Exported type: `TraceEntity` (`src/parser/entities/trace/types.ts`)
- Discriminator: `type === 'TRACE'`
- Same layout as SOLID. References: owner only.

| Field | TS type | Code | Default | Meaning |
| ----- | ------- | ---- | ------- | ------- |
| `subclassMarker` | `'AcDbTrace'` | 100 | — | Subclass marker |
| `points` | `Point3D[]` | 10-13 (+20-23, 30-33) | `[]` | Four corners, in file order |
| `thickness` | `number` | 39 | `0` | Thickness |
| `extrusionDirection` | `Point3D` | 210/220/230 | `{x:0,y:0,z:1}` | Extrusion direction |

Example (`trace/tc0.partial_dxf`):

```json
{
  "handle": "7147", "ownerBlockRecordSoftId": "7129", "layer": "NOI THAT",
  "lineweight": -1, "subclassMarker": "AcDbTrace", "thickness": 2.5,
  "points": [
    { "x": -0.0000014461311366, "y": 749.9999991504999, "z": 0 },
    { "x": -0.0000014461311366, "y": 719.9999991504999, "z": 0 },
    { "x": 929.9999985538689, "y": 749.9999991504999, "z": 0 },
    { "x": 929.9999985538689, "y": 719.9999991504999, "z": 0 }
  ],
  "extrusionDirection": { "x": 0, "y": 0, "z": -1 },
  "type": "TRACE"
}
```

### 3.7 3DFACE

- Exported type: `FaceEntity` (`src/parser/entities/face/types.ts`)
- Discriminator: `type === '3DFACE'`

| Field | TS type | Code | Default | Meaning |
| ----- | ------- | ---- | ------- | ------- |
| `subclassMarker` | `'AcDbFace'` | 100 | — | Subclass marker |
| `vertices` | `Point3D[]` | 10-13 (+20-23, 30-33) | — | Corners 1-4 (index = code − 10) |
| `invisibleEdges` | `number?` | 70 | — (absent if the file has no 70) | Invisible edge flags, raw value. Bit-coded (`FaceEdgeInvisibility`): 1 = first edge, 2 = second, 4 = third, 8 = fourth edge is invisible |

`invisibleEdges` is the integer as written; the parser does not decide which
edges to draw. The older `shape` member of `FaceEntity` is never filled.

### 3.8 WIPEOUT

- Exported type: `WipeoutEntity` (`src/parser/entities/wipeout/types.ts`)
- Discriminator: `type === 'WIPEOUT'`
- Same group codes as IMAGE (subclass `AcDbRasterImage`), but existing WIPEOUT field names differ from IMAGE. Only `clipMode` is new and uses the IMAGE name.

| Field | TS type | Code | Default | Meaning |
| ----- | ------- | ---- | ------- | ------- |
| `classVersion` | `number` | 90 | — | Class version |
| `position` | `Point3D` | 10/20/30 | — | Insertion point (WCS) |
| `uDirection` / `vDirection` | `Point3D` | 11 / 12 | — | U / V vector of a single pixel |
| `imageSize` | `Point2D` | 13 | — | Image size in pixels |
| `imageDefHardId` | `string` | 340 | — | Hard reference to imagedef |
| `displayFlag` | `number` | 70 | — | Image display properties |
| `isClipping` | `boolean` | 280 | — | Clipping state |
| `brightness` / `contrast` / `fade` | `number` | 281 / 282 / 283 | `50` / — / `0` | Display values (note: the default object sets `constrast: 50`, a legacy spelling kept for compatibility) |
| `imageDefReactorHardId` | `string` | 360 | — | Hard reference to imagedef_reactor |
| `boundaryType` | `number` | 71 | — | 1 = rectangular, 2 = polygonal |
| `numberOfVertices` | `number` | 91 | — | Number of clip boundary vertices |
| `boundary` | `Point2D[]` | 14/24 (repeated) | — | Clip boundary vertices (OCS), in file order |
| `clipMode` | `boolean` (optional, new) | 290 | — | Clip mode: `false` (0) = outside, `true` (1) = inside. 290 is a boolean group, so the scanner yields a boolean, same as IMAGE `clipMode` |

### 3.9 VPORT (table entry)

`VPortTableEntry` (`src/parser/tables/vport/types.ts`). Fields added on top of
the existing ones; all are raw group values with no interpretation.

| Field | Group | Notes |
| ----- | ----- | ----- |
| `viewportStatus` | 68 | R12-era files only. |
| `viewportId` | 69 | R12-era files only. |
| `fastZoom` | 73 | Raw. |
| `snapOn` | 75 | Raw (0/1). |
| `gridOn` | 76 | Raw (0/1). |
| `snapStyle` | 77 | Raw. |
| `snapIsoPair` | 78 | Raw. |
| `ucsPerViewport` | 65 | 1 when the UCS is saved with the viewport. |
| `gridFlags` | 60 | Grid display bit flags, raw. |
| `namedUcsSoftId` | 345 | Named UCSTABLEREC handle. |
| `baseUcsSoftId` | 346 | Base UCSTABLEREC handle. |
| `sunHardId` | 361 | SUN object handle. |
| `ambientColorIndex` | 63 | ACI. |
| `ambientTrueColor` | 421 | 24-bit color. |
| `ambientColorName` | 431 | Color name. |

`ambientColor` is unchanged: it still holds the last of 63/421/431 in the record, so it is a string when 431 comes last (typed `number | string`).

`frozenLayers` (331/441) is `[]` when the record has none. 441 values are kept as the handle text written in the file; before, the scanner read them as integers (`2B` became `2`, `AB` became `NaN`).

### 3.10 LAYER (table entry)

Defined in `src/parser/tables/layer/types.ts`. Fields added on top of the
existing ones (`name`, `standardFlag`, `colorIndex`, `lineType`, `isPlotting`,
`lineweight`, `plotStyleNameObjectId`, `materialObjectId`, common table fields):

| Field | Type | Code | Description |
|---|---|---|---|
| `trueColor` | `number?` | 420 | 24-bit true color `0x00RRGGBB`, raw integer. |
| `colorName` | `string?` | 430 | Color name (color book), raw string. |
| `transparency` | `number?` | 440 | Transparency, only when written as a direct group (raw). |
| `unknown348HardId` | `string?` | 348 | Hard-pointer handle after 347 (undocumented; raw). |
| `xdata` | `XData[]?` | 1001… | Extended data, e.g. `AcCmTransparency`. Kept raw, not interpreted. |

Layer transparency is normally stored as xdata `AcCmTransparency` (1071);
the parser does not copy it into `transparency`.

### 3.11 LAYOUT (object)

`objects.byName.LAYOUT[]`. Fields of AcDbPlotSettings (see PLOTSETTINGS, e.g. `shadePlotId` 333) plus AcDbLayout:

| Field | Type | Code | Description |
| --- | --- | --- | --- |
| `layoutName` | `string` | 1 | Layout name (inside AcDbLayout). |
| `controlFlag` | `number` | 70 | Layout flags. |
| `tabOrder` | `number` | 71 | Tab order. |
| `minLimit` / `maxLimit` | `Point2D` | 10/20, 11/21 | Limits. |
| `insertionPoint` | `Point3D` | 12/22/32 | Insertion base point. |
| `minExtent` / `maxExtent` | `Point3D` | 14/24/34, 15/25/35 | Extents. |
| `elevation` | `number` | 146 | Elevation. |
| `ucsOrigin` / `ucsXAxis` / `ucsYAxis` | `Point3D` | 13/23/33, 16/26/36, 17/27/37 | UCS. |
| `orthographicType` | `number` | 76 | Orthographic UCS type. |
| `ownerObjectId` | `string?` | 330 | Owner (the 330 before any subclass marker). |
| `paperSpaceTableId` | `string?` | 330 | Paper space block record (the 330 inside AcDbLayout). |
| `viewportId` | `string?` | 331 | Last active viewport. |
| `namedUcsId` | `string?` | 345 | Named UCS (UCS table record). |
| `orthographicUcsId` | `string?` | 346 | Base orthographic UCS. |

- The two 330 groups are told apart by position (the subclass they sit in), not by order. Files that write only the AcDbLayout 330 (dxflib/QCAD) get `paperSpaceTableId` and no `ownerObjectId`. A repeated 330 in the same place keeps its first value.

### 3.12 OLE2FRAME

- Exported type: `Ole2FrameEntity` (`src/parser/entities/ole2frame/types.ts`)
- Discriminator: `type === 'OLE2FRAME'`
- The OLE data is not interpreted; `binaryData` is the raw hex from the file.
  A `310` group after `100 AcDbOle2Frame` goes to `binaryData`, not the
  common `proxyEntity`.

| Field | TS type | Code | Default | Meaning |
| ----- | ------- | ---- | ------- | ------- |
| `subclassMarker` | `'AcDbOle2Frame'` | 100 | — | Subclass marker |
| `version` | `number?` | 70 | — | OLE version number |
| `programName` | `string?` | 3 | — | Program name (e.g. `Paintbrush Picture`) |
| `upperLeftCorner` | `Point3D?` | 10/20/30 | — | Upper-left corner (WCS) |
| `lowerRightCorner` | `Point3D?` | 11/21/31 | — | Lower-right corner (WCS) |
| `oleObjectType` | `number?` | 71 | — | 1 = Link, 2 = Embedded, 3 = Static |
| `tileMode` | `number?` | 72 | — | 0 = model space, 1 = paper space |
| `oleQuality` | `number?` | 73 | — | OLE object quality: 0 = monochrome, 1 = low graphics, 2 = high graphics (written by AutoCAD, not in the reference table) |
| `binaryDataLength` | `number?` | 90 | — | Length of binary data (bytes) |
| `binaryData` | `string?` | 310 | — | All 310 chunks concatenated into one hex string |
| `endMarker` | `string?` | 1 | — | End-of-data marker, the string `OLE` |

### 3.13 Other OBJECTS

Location: `parsed.objects.byName.<NAME>` (array). All carry the common object
fields. Values are stored as read; nothing is interpreted.

| Object | Field | Type | Code | Notes |
| --- | --- | --- | --- | --- |
| `XRECORD` | `subclassMarker` | `'AcDbXrecord'` | 100 | |
| `XRECORD` | `cloneFlag` | `number?` | 280 | Duplicate record cloning flag (optional in the file) |
| `XRECORD` | `data` | `ScannerGroup[]` | any except 0 and 1001+ | All data groups after `280` (or after `100 AcDbXrecord` when 280 is absent) in file order as `{ code, value }`, up to the end of the record or the start of xdata (`1001`). Codes outside the reference range 1-369 (e.g. 420/430/440 in layer override XRECORDs) are kept too |
| `ACDBDICTIONARYWDFLT` | (all `DICTIONARY` fields) | | | `subclassMarker` stays `'AcDbDictionary'` (first 100) |
| `ACDBDICTIONARYWDFLT` | `defaultObjectHardId` | `string?` | 340 | Default object |
| `SCALE` | `subclassMarker` | `'AcDbScale'` | 100 | |
| `SCALE` | `flag` | `number?` | 70 | |
| `SCALE` | `scaleName` | `string?` | 300 | e.g. `1:100` |
| `SCALE` | `paperUnits` | `number?` | 140 | |
| `SCALE` | `drawingUnits` | `number?` | 141 | |
| `SCALE` | `isUnitScale` | `boolean?` | 290 | |
| `DICTIONARYVAR` | `subclassMarker` | `'DictionaryVariables'` | 100 | |
| `DICTIONARYVAR` | `schemaNumber` | `number?` | 280 | |
| `DICTIONARYVAR` | `value` | `string?` | 1 | The variable name is the owning dictionary's entry name |
| `WIPEOUTVARIABLES` | `subclassMarker` | `'AcDbWipeoutVariables'` | 100 | |
| `WIPEOUTVARIABLES` | `displayImageFrame` | `number?` | 70 | Raw frame flag |
| `RASTERVARIABLES` | `subclassMarker` | `'AcDbRasterVariables'` | 100 | |
| `RASTERVARIABLES` | `classVersion` | `number?` | 90 | |
| `RASTERVARIABLES` | `displayImageFrame` | `number?` | 70 | |
| `RASTERVARIABLES` | `imageDisplayQuality` | `number?` | 71 | |
| `RASTERVARIABLES` | `units` | `number?` | 72 | |
| `SORTENTSTABLE` | `subclassMarker` | `'AcDbSortentsTable'` | 100 | |
| `SORTENTSTABLE` | `blockRecordSoftId` | `string?` | 330 (after 100) | Owning block record |
| `SORTENTSTABLE` | `entries` | `{ entityId: string; sortHandle?: string }[]?` | 331 / 5 | Pairs in file order; the repeated `5` is the sort handle, not the object handle |
| `DICTIONARY` | `entries` | `{ name: string; objectSoftId?: string; objectHardId?: string }[]` | 3 + 350 / 360 | One item per entry in file order: `name` is group 3, followed by `objectSoftId` (350) or `objectHardId` (360) |
| `DICTIONARY` | `recordCloneFlag` / `isHardOwned` | `number?` / `boolean?` | 281 / 280 | |

All objects and all table entries also carry `xdata` (`XData[]`, group
`1001` and after) when the file has it, e.g. LAYOUT `ACAD_PSEXT` /
`AcadAnnoAV`, BLOCK_RECORD `ACAD`.

Object types without a dedicated parser (e.g.
`ACDB_TEXTOBJECTCONTEXTDATA_CLASS` and the other `ACDB_*OBJECTCONTEXTDATA_CLASS`,
`VISUALSTYLE`, `MATERIAL`) keep `name`, `handle` (5), `ownerObjectId` (first
330), `extensions` (102 groups) and `xdata`, and every other group in
`groups`: `{ code, value }[]` in file order, including their `100` subclass
markers. Point coordinates stay separate groups (10, 20, 30, ...).

## 4. Behaviour notes

- **R12 and other sparse files match the types.** Fields that valid files
  leave out are optional in the types: table headers and table entries without
  `handle`, `ownerObjectId` or `subclassMarker` (none exist in R12); LAYER
  `isPlotting` and `lineweight` (R2000+); VPORT, VIEW, UCS and BLOCK_RECORD
  fields added in later versions; DIMSTYLE variables, since R12 and AutoCAD
  write only some of them; BLOCK `name2`, `xrefPath` and `ownerHandle`;
  DICTIONARY `recordCloneFlag`. Where the DXF reference gives absence a
  meaning, the parser fills the value instead: BLOCK `paperSpace` is `false`
  without group 67, BLOCK `type` keeps the value `0` (it was dropped before),
  DICTIONARY and ACDBDICTIONARYWDFLT `entries` are `[]` when empty, and VPORT
  `frozenLayers` is `[]`. Generated handles (R12 files without group 5) are
  numbers, so `handle` on entities and blocks is typed `string | number`.
  DIMSTYLE `DIMFXLON` and `DIMTXTDIRECTION` are typed `boolean`, as group codes
  290-299 are read. A UCS with `79 0` followed by `71`/`13` pairs keeps the first
  pair in `orthographicType`/`orthographicOrigin`.

- **SEQEND appears in `entities`.** SEQEND is now a parsed entity, so it shows
  up in `parsed.entities` and in `block.entities` after each POLYLINE vertex
  list and each INSERT attribute list. Code that iterates entities for drawing
  should skip `type === 'SEQEND'` (and use `ownerBlockRecordSoftId` if it needs
  to find the owner). `sample/A_000217.dxf` yields 116 SEQEND entities.
- **Lenient parsing.** Boolean group codes (290-299) whose value is not `0`/`1`
  become `true` when non-zero instead of throwing. A point whose `20` (y) group
  is missing gets `y = 0`. `ENDBLK` without `100 AcDbBlockEnd` (R12) still ends
  the block.
- **Records are read to the end.** Every entity, table entry, object and
  class is read up to the next group code `0`. A group code its parser does not
  know is skipped (not stored) and the groups after it are still parsed. When a
  single-value group code appears twice in a record, the first value is kept
  and the repeat is skipped. A `100` subclass marker the parser does not know
  (a custom subclass, an unknown DIMENSION subtype) is skipped together with
  all its groups, up to the next known `100`, xdata (`1001`) or the end of the
  record, so its groups never land in fields of other subclasses. This only applies to parsers that match `100` by value; parsers whose `100` snippet accepts any value (e.g. `LINE`, stored in `subclassMarker`) keep the first `100`, read the groups after it into their own fields, and treat a later `100` as a repeat, which can skip the rest of the record. Before this, parsing of the record stopped at the
  first unknown or repeated code, so fields after it (for example a
  DIMENSION's `styleName`/`subDefinitionPoint1`, BLOCK_RECORD `insertionUnits`,
  DIMSTYLE `DIMTDEC`, trailing `xdata`) were missing. No field was renamed;
  those fields are now filled when the file has them. Nested blocks (xdata,
  `102` groups, MULTILEADER `CONTEXT_DATA{`, HATCH boundary paths, ...) keep
  their own boundaries. A `101 Embedded Object` group (for example the MTEXT
  inside a multiline ATTRIB/ATTDEF) still ends the record's own fields, so the
  embedded groups are not mistaken for the parent's fields. ATTRIB and ATTDEF
  keep those groups in `embeddedMText`; other entities skip them.
- **Entities without `100 AcDbEntity`.** The common entity groups are read
  the same way when the file has no `100 AcDbEntity` marker (R12 files).
- **Objects without a dedicated parser** keep their other groups in `groups`
  (see 3.13). Entity types without a parser are skipped with a
  `console.warn`.
- **`dataLines` (3DSOLID, BODY, REGION, SURFACE family).** New field,
  `string[]`. Every proprietary (ACIS) data line in file order: each group `1`
  starts a line and each following group `3` (continuation of a group 1
  longer than 255 characters) is appended to it. `data` keeps its old value
  (group 3 chunks before the first group 1, plus the first group 1); read
  `dataLines` for the whole data.
- **`frozenLayerHardIds` (VIEWPORT).** `string[]`, group `341` (repeated).
  Some writers (ODA TD_AUDIT, AC1015) write frozen layer handles with 341
  instead of the reference code 331. They are kept as written here and are
  not merged into `frozenLayerIds` (331).
- **`obliqueAngle` (DIMENSION).** Group `52`, read from `AcDbAlignedDimension`
  and also from the common `AcDbDimension` group (same rule as
  `insertionPoint` below: the `AcDbAlignedDimension` value is kept when both
  have it).
- **`hasStartWidth` / `hasEndWidth` (VERTEX).** `true` only when group `40` /
  `41` was written. `startWidth` / `endWidth` still default to `0`, so these
  flags tell a written `0` from "not written, use the POLYLINE default width".
- **`attributeType` / `unknown72` (ATTRIB, ATTDEF).** In the attribute group
  (`AcDbAttribute` / `AcDbAttributeDefinition`, after the lock position flag)
  71 is the attribute type: 1 = single line, 2 = multiline ATTRIB, 4 =
  multiline ATTDEF. 72 there is undocumented and kept raw as `unknown72`.
  Before, that 71 went into the text generation flag (`textGenerationFlag` /
  `generationFlag`) when the AcDbText group had no 71, so most attributes
  got 1 and multiline ATTDEFs got 4 ("upside down"). The generation flag
  now comes from the AcDbText group only (default 0). ATTRIB still copies
  the attribute-group 71 / 72 to `attachmentPoint` / `drawingDirection`, as
  before. ATTDEF `valign` (74) is now read where it was missed.
- **`embeddedMText` (ATTRIB, ATTDEF).** For a multiline attribute, the
  groups after `101 Embedded Object` are its MTEXT. They are kept in
  `embeddedMText` with the MTEXT field names: `insertionPoint` (10),
  `direction` (11), `height` (40), `width` (41), `annotationHeight` (46),
  `attachmentPoint` (71), `drawingDirection` (72), `text` (1/3),
  `lineSpacingStyle` (73), `lineSpacing` (44), `rotation` (50), ... No default
  values are added, and the attribute's own fields are not changed.
- **MULTILEADER `contextData`.** The values of `CONTEXT_DATA{` are also kept
  in `contextData`, under their own names and with the first value of a
  repeated code. The flat fields mix the two levels and keep their old
  behaviour: context 41 and 44 share `textHeight` (44 is `textDefinedHeight`
  in `contextData`), and the entity-level 92 / 42 / 343 replace the context
  90 / 140 / 340 in `textColor` / `arrowheadSize` / `textStyleId`. Read
  `contextData` for context values and the flat fields for entity-level
  ones. `contextData.leaderSections` / `blockContent` are the same objects as
  on the entity.
- **MULTILEADER 92.** In `AcDbEntity` it is the proxy graphics byte count
  (`proxyByte`); in `AcDbMLeader` it is the text color (`textColor`). Before
  this, the `AcDbMLeader` 92 was stored in `proxyByte`.
- **MULTILEADER groups that were skipped.** Entity level: `scaleFactor` (45),
  `extendLeaderToText` (295). `CONTEXT_DATA{`: `contextTextLeftAttachment`
  (174), `contextTextRightAttachment` (175), `contextTextAlignmentType` (176),
  `contextTextAttachmentType` (177), `contextTextBottomAttachment` (272),
  `contextTextTopAttachment` (273); the `context` prefix keeps them apart from
  the entity-level fields with the same meaning. `LEADER{`:
  `leaderSections[].attachmentDirection` (271). With these, every group of
  the MULTILEADER records in the test drawings is read.
- **MULTILEADER leader line overrides.** Each `leaderSections[].leaderLines[]`
  item (`LEADER_LINE{`) also has `leaderLineType` (170), `leaderLineColor`
  (92), `leaderLineTypeId` (340), `leaderLineWeight` (171), `arrowheadSize`
  (40), `arrowheadId` (341) and `propertyOverrideFlag` (93) when written. Same
  names as the entity-level fields; these apply to that line only.
- **`insertionPoint` (DIMENSION, ARC_DIMENSION).** `Point3D`, optional, group
  codes `12/22/32`: insertion point for clones of a dimension (Baseline and
  Continue), in OCS. It was read only inside `AcDbAlignedDimension`; it is now
  also read from the common `AcDbDimension` group (R12 files without subclass
  markers, and writers that put it there), for every dimension type. When both
  groups have it, the `AcDbAlignedDimension` value is kept whatever the order;
  a repeated `12` in the common group keeps its first value.

- **`hasRevisionGuid` / `guid` (3DSOLID, BODY, REGION).** New fields, groups
  `290` and `2` of AcDbModelerGeometry (R2013+), same names as the SURFACE
  family. In R2013+ files these entities have no group `1`/`3` data; their
  ACIS data is in `acdsData.records` (match `entityHandle` to the entity
  `handle`).
- **`isVisible` is inverted.** See section 2: `true` means hidden. It is deprecated; read `isInvisible` instead.
- **`DxfStreamParser` returns the full result.** It used to fill only scalar
  HEADER variables (`entities`, `blocks`, `tables` were empty and point header
  variables such as `$EXTMIN` were missing). It now parses ASCII DXF
  incrementally with the same section parsers as `DxfParser.parseBuffer`, so its
  `dxf` equals the `DxfParser` result, without keeping the whole file in memory.
- **Comparing with an older version.** `npm run compare:parse --
  <file-or-folder>` parses every `.dxf` file (folders recursively) with the
  current source and with a baseline, both through `parseSync`, and reports
  added, changed and removed paths and the entity count per type. Options:
  `--baseline=<version>` (published `dxf-json` version, default `0.19.0`,
  installed once into the OS temp folder), `--baseline-dir=<folder>` (use a
  local package folder instead, loaded with `require`), `--examples=<n>`
  (examples shown per difference, default `5`). This is a local tool, not
  part of the test suite.

## 5. Numeric precision

- **Reals are JavaScript `number` (IEEE 754 double).** Real group codes
  (10-59, 110-149, 210-239, 460-469, 1010-1059) are read from the decimal
  string with correct rounding, so the value is the double nearest to the text
  in the file. A DXF writer that prints the shortest round-trip string of a
  double (17 significant digits or fewer) is read back to exactly the same
  double. Text with more digits than a double can hold is rounded; that is a
  limit of `number`, not of the parser. Binary DXF reals are read directly as
  little-endian float64 and are exact.
- **Malformed reals become `NaN`.** A real value that is not a plain decimal or
  exponent number (for example `1,5`, MSVC `1.#INF` / `-1.#IND` / `1.#QNAN`,
  `0x10`, `12.5mm`, or an empty string) is returned as `NaN`. Before this
  change such text was cut at the first bad character and gave a wrong finite
  number (`1,5` -> `1`). `Infinity` / `-Infinity` are still accepted. Note that
  `JSON.stringify` writes `NaN` as `null`.
- **64-bit integers (160-169) are `number`.** Values above
  `Number.MAX_SAFE_INTEGER` (2^53 - 1) are rounded to the nearest double
  (`9007199254740993` -> `9007199254740992`). Fixing this would need `bigint` or
  `string`, which would change the return type, so it is a known limit. In
  practice these codes hold byte counts and stay far below 2^53. The binary DXF
  reader now passes the exact decimal text on, so only the final conversion to
  `number` rounds.
- **Other integers** (60-99, 170-179, 270-289, 370-389, 400-409, 420-429,
  440-459, 1060-1071) are 16/32-bit and are exact.
- **Handles are strings.** Handles (codes 5, 105, 320-369, 390-399, 480-481,
  1005) stay as hex strings, so no precision is lost. Generated handles for
  entities without code 5 are numbers (see Readme "Parsing Notes").
