# dxf-json example

A browser page that parses a DXF file with dxf-json and shows the result:
the header, entity counts by type and layer, tables, blocks, objects,
classes, the thumbnail image and the whole JSON as a tree. It does not draw
the drawing.

The page imports the library from `../src`, so it always shows what the
current source parses. Parsing runs in a web worker, with either
`DxfParser.parseBuffer` (or `parseFromUrl` for the sample) or
`DxfStreamParser`.

The text follows the browser language (Korean or English); `?lang=ko` or
`?lang=en` forces one.

```bash
npm ci            # in the repository root, for the library's dependencies
cd example
npm ci
npm run dev       # or: npm run build && npm run preview
```

The live site is https://blog.dotoritos.net/dxf-json/. It is built from the
`main` branch (with `BASE=/dxf-json/`) a few hours at most after a push.
`.github/workflows/example-build.yml` checks on pull requests that it still builds.
