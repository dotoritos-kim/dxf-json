import '@fontsource/host-grotesk/400.css'
import '@fontsource/host-grotesk/500.css'
import '@fontsource/atkinson-hyperlegible-mono/400.css'
import '@fontsource/atkinson-hyperlegible-mono/500.css'
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'
import './style.css'

import { getAcadColor } from 'dxf-json'
import type { ParsedDxf, CommonDxfEntity } from 'dxf-json'
import sampleUrl from '../../sample/A_000217.dxf?url'
import ParseWorker from './parse.worker.ts?worker'
import type { Method, ParseOptions, ParseReply, ParseRequest } from './parse.worker.ts'
import { el, formatBytes, formatValue, fmtInt } from './dom.ts'
import { jsonTree } from './tree.ts'
import { applyStatic, t, unitName } from './i18n.ts'

applyStatic()

/* ---------- elements ---------- */

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const fileInput = $<HTMLInputElement>('file')
const drop = $<HTMLLabelElement>('drop')
const sampleBtn = $<HTMLButtonElement>('sample')
const retryBtn = $<HTMLButtonElement>('retry')
const optMethod = $<HTMLSelectElement>('opt-method')
const optEncoding = $<HTMLSelectElement>('opt-encoding')
const optThumb = $<HTMLSelectElement>('opt-thumb')
const codeEl = $<HTMLElement>('code')
const states = {
  empty: $('state-empty'),
  loading: $('state-loading'),
  error: $('state-error'),
  full: $('state-full'),
}

/* ---------- options and the code they make ---------- */

function readOptions(): { method: Method; options: ParseOptions } {
  return {
    method: optMethod.value as Method,
    options: {
      encoding: optEncoding.value,
      thumbnailImageFormat: optThumb.value as ParseOptions['thumbnailImageFormat'],
    },
  }
}

function renderCode() {
  const { method, options } = readOptions()
  const args: string[] = []
  if (options.encoding !== 'utf-8') args.push(`encoding: '${options.encoding}'`)
  if (options.thumbnailImageFormat !== 'base64')
    args.push(`thumbnailImageFormat: '${options.thumbnailImageFormat}'`)
  const opts = args.length ? `{ ${args.join(', ')} }` : ''
  codeEl.textContent =
    method === 'stream'
      ? [
          `import { DxfStreamParser } from 'dxf-json'`,
          ``,
          `const parser = new DxfStreamParser(${opts})`,
          `parser.addEventListener('entity', (e) => {`,
          `  const entity = (e as CustomEvent).detail`,
          `})`,
          `const dxf = await parser.parseReadableStream(file.stream())`,
        ].join('\n')
      : [
          `import { DxfParser } from 'dxf-json'`,
          ``,
          `const parser = new DxfParser(${opts})`,
          `const bytes = new Uint8Array(await file.arrayBuffer())`,
          `const dxf = parser.parseBuffer(bytes)`,
          `// or: await parser.parseFromUrl(url)`,
        ].join('\n')
}

for (const s of [optMethod, optEncoding, optThumb]) s.addEventListener('change', renderCode)
renderCode()

/* ---------- parsing ---------- */

type Source = ParseRequest['source']
interface Loaded {
  name: string
  size: number
  dxf: ParsedDxf
  ms: number
  warnings: string[]
  method: Method
  options: ParseOptions
}

let worker: Worker | null = null
let lastSource: Source | null = null
let current: Loaded | null = null

function show(which: keyof typeof states) {
  for (const [k, node] of Object.entries(states)) node.hidden = k !== which
}

function sourceName(source: Source) {
  if (source.kind === 'file') return source.file.name
  // the built sample carries a content hash; show the name it has in the repository
  return source.url === absoluteSampleUrl ? 'A_000217.dxf' : source.url.split('/').pop()!
}

function parse(source: Source) {
  worker?.terminate()
  worker = new ParseWorker()
  lastSource = source
  const { method, options } = readOptions()
  const started = performance.now()

  show('loading')
  $('loading-title').textContent = t('loading.title', { name: sourceName(source) })
  setProgress(0, source.kind === 'file' ? source.file.size : 0, 0)

  worker.onmessage = (e: MessageEvent<ParseReply>) => {
    const msg = e.data
    if (msg.type === 'progress') {
      setProgress(msg.loaded, msg.total, msg.entities, msg.section)
    } else if (msg.type === 'done') {
      worker?.terminate()
      worker = null
      // `classes` is typed as always present, but the parser leaves it out
      // when the file has no CLASSES section (e.g. R12 or a header-only file).
      msg.dxf.classes ??= []
      current = {
        name: sourceName(source),
        size: source.kind === 'file' ? source.file.size : msg.bytes || sampleSize,
        dxf: msg.dxf,
        ms: msg.ms,
        warnings: msg.warnings,
        method,
        options,
      }
      renderResult(current)
      show('full')
    } else {
      worker?.terminate()
      worker = null
      $('error-text').textContent = msg.message
      show('error')
      console.info('parse failed after', Math.round(performance.now() - started), 'ms')
    }
  }
  worker.onerror = (e) => {
    e.preventDefault()
    worker?.terminate()
    worker = null
    $('error-text').textContent = e.message || 'Worker error'
    show('error')
  }
  worker.postMessage({ method, options, source } satisfies ParseRequest)
}

function setProgress(loaded: number, total: number, entities: number, section?: string) {
  const ratio = total > 0 ? Math.min(1, loaded / total) : 0
  $('bar').style.transform = `scaleX(${ratio})`
  const parts = [total > 0 ? `${formatBytes(loaded)} / ${formatBytes(total)}` : formatBytes(loaded)]
  if (entities) parts.push(t('loading.entities', { n: fmtInt(entities) }))
  if (section) parts.push(t('loading.section', { name: section }))
  $('loading-text').textContent = parts.join(', ')
}

const sampleSize = 3723305
const absoluteSampleUrl = new URL(sampleUrl, location.href).href

fileInput.addEventListener('change', () => {
  const file = fileInput.files?.[0]
  if (file) parse({ kind: 'file', file })
  fileInput.value = ''
})
sampleBtn.addEventListener('click', () => {
  parse({ kind: 'url', url: absoluteSampleUrl })
})
retryBtn.addEventListener('click', () => lastSource && parse(lastSource))

for (const type of ['dragenter', 'dragover']) {
  drop.addEventListener(type, (e) => {
    e.preventDefault()
    drop.classList.add('is-over')
  })
}
for (const type of ['dragleave', 'drop']) {
  drop.addEventListener(type, () => drop.classList.remove('is-over'))
}
drop.addEventListener('drop', (e) => {
  e.preventDefault()
  const file = e.dataTransfer?.files[0]
  if (file) parse({ kind: 'file', file })
})

/* ---------- result ---------- */

const ACAD_VERSIONS: Record<string, string> = {
  AC1006: 'R10',
  AC1009: 'R11, R12',
  AC1012: 'R13',
  AC1014: 'R14',
  AC1015: 'AutoCAD 2000',
  AC1018: 'AutoCAD 2004',
  AC1021: 'AutoCAD 2007',
  AC1024: 'AutoCAD 2010',
  AC1027: 'AutoCAD 2013',
  AC1032: 'AutoCAD 2018',
}

type TabId = 'entities' | 'header' | 'tables' | 'blocks' | 'objects' | 'classes' | 'thumbnail' | 'json'

const TABS: { id: TabId; label: string }[] = (
  ['entities', 'header', 'tables', 'blocks', 'objects', 'classes', 'thumbnail', 'json'] as const
).map((id) => ({ id, label: t(`tab.${id}`) }))

function readHash() {
  const p = new URLSearchParams(location.hash.slice(1))
  const tab = (p.get('tab') as TabId) || 'entities'
  return { tab: TABS.some((t) => t.id === tab) ? tab : 'entities', p }
}

function writeHash(patch: Record<string, string | null>) {
  const p = new URLSearchParams(location.hash.slice(1))
  for (const [k, v] of Object.entries(patch)) {
    if (v === null || v === '') p.delete(k)
    else p.set(k, v)
  }
  history.replaceState(null, '', `#${p.toString()}`)
}

function renderResult(r: Loaded) {
  const { dxf } = r
  const ver = String(dxf.header['$ACADVER'] ?? '')
  const units = dxf.header['$INSUNITS'] as number | undefined
  const layerCount = dxf.tables.LAYER?.entries.length ?? 0
  const blockCount = Object.keys(dxf.blocks).length
  const objectCount = Object.values(dxf.objects.byName).reduce((n, list) => n + list.length, 0)

  const record = el('section', { class: 'record', 'aria-label': t('record.label') }, [
    el('div', { class: 'record__lead' }, [
      el('div', { class: 'record__label' }, t('record.time')),
      el('div', { class: 'reading' }, [fmtMs(r.ms), el('span', { class: 'reading__unit' }, 'ms')]),
      el('p', { class: 'record__who' }, [
        el('span', { class: 'person' }, r.name),
        ` ${formatBytes(r.size)}, `,
        ...readWith(r.method === 'stream' ? 'DxfStreamParser' : 'DxfParser'),
      ]),
      el('div', { class: 'record__actions' }, [
        el('button', { type: 'button', class: 'btn', onclick: () => downloadJson(r) }, t('record.download')),
      ]),
    ]),
    el('dl', { class: 'facts' }, [
      fact(t('fact.version'), ver || t('fact.none'), ACAD_VERSIONS[ver]),
      fact(t('fact.units'), units === undefined ? t('fact.none') : `${unitName(units) ?? t('fact.otherUnit')} (${units})`),
      fact(t('fact.entities'), fmtInt(dxf.entities.length)),
      fact(t('fact.layers'), fmtInt(layerCount)),
      fact(t('fact.blocks'), fmtInt(blockCount)),
      fact(t('fact.objects'), fmtInt(objectCount)),
      fact(t('fact.classes'), fmtInt(dxf.classes.length)),
      fact(t('fact.header'), fmtInt(Object.keys(dxf.header).length)),
    ]),
  ])

  const warnings = r.warnings.length
    ? el('details', { class: 'warnings' }, [
        el('summary', {}, t('warnings.summary', { n: fmtInt(r.warnings.length) })),
        el('ul', {}, uniqueCounts(r.warnings).map(([w, n]) => el('li', { class: 'measured' }, n > 1 ? t('warnings.times', { w, n }) : w))),
      ])
    : null

  const tablist = el('div', { class: 'tabs', role: 'tablist', 'aria-label': t('tabs.label') })
  const panel = el('div', { class: 'tabpanel', role: 'tabpanel', tabindex: '-1' })
  const tabButtons = TABS.map((t) =>
    el(
      'button',
      {
        type: 'button',
        role: 'tab',
        id: `tab-${t.id}`,
        class: 'tab',
        onclick: () => selectTab(t.id, true),
        onkeydown: (e: KeyboardEvent) => {
          const i = TABS.findIndex((x) => x.id === t.id)
          const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
          if (!step) return
          e.preventDefault()
          const next = TABS[(i + step + TABS.length) % TABS.length]
          selectTab(next.id, true)
          $(`tab-${next.id}`).focus()
        },
      },
      t.label,
    ),
  )
  tablist.append(...tabButtons)

  function selectTab(id: TabId, fromUser: boolean) {
    if (fromUser) writeHash({ tab: id, type: null, layer: null, page: null, q: null, table: null })
    for (const b of tabButtons) {
      const on = b.id === `tab-${id}`
      b.setAttribute('aria-selected', String(on))
      b.tabIndex = on ? 0 : -1
    }
    panel.setAttribute('aria-labelledby', `tab-${id}`)
    panel.replaceChildren(VIEWS[id](r))
  }

  states.full.replaceChildren(...[record, warnings, el('div', { class: 'tabbox' }, [tablist, panel])].filter(Boolean) as Node[])
  selectTab(readHash().tab, false)
}

/** "{parser} 로 읽음" with the parser name kept in the instrument colour. */
function readWith(parser: string): (string | Node)[] {
  const [before, after] = t('record.readWith', { parser: '\u0000' }).split('\u0000')
  return [before, el('span', { class: 'instrument' }, parser), after]
}

function fact(term: string, value: string, note?: string) {
  return el('div', {}, [
    el('dt', {}, term),
    el('dd', { class: 'measured' }, value),
    note ? el('dd', { class: 'facts__note' }, note) : null,
  ])
}

function fmtMs(ms: number) {
  return ms < 10 ? ms.toFixed(1) : fmtInt(Math.round(ms))
}

function uniqueCounts(list: string[]) {
  const m = new Map<string, number>()
  for (const w of list) m.set(w, (m.get(w) ?? 0) + 1)
  return [...m.entries()]
}

function downloadJson(r: Loaded) {
  const json = JSON.stringify(r.dxf, (_k, v) => (v instanceof Uint8Array ? Array.from(v) : v), 2)
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
  const a = el('a', { href: url, download: r.name.replace(/\.dxf$/i, '') + '.json' })
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/* ---------- views ---------- */

const VIEWS: Record<TabId, (r: Loaded) => HTMLElement> = {
  entities: entitiesView,
  header: headerView,
  tables: tablesView,
  blocks: blocksView,
  objects: objectsView,
  classes: classesView,
  thumbnail: thumbnailView,
  json: jsonView,
}

const PAGE = 50

function emptyNote(title: string, body: string) {
  return el('div', { class: 'state state--inline' }, [el('h3', {}, title), el('p', {}, body)])
}

function snippet(code: string) {
  return el('pre', { class: 'snippet' }, el('code', {}, code))
}

/** A two-column layout: a list on the left, the JSON of the chosen row on the right. */
function master(list: HTMLElement, hint: string) {
  const detail = el('aside', { class: 'detail', 'aria-label': t('detail.label') }, [
    el('p', { class: 'detail__empty' }, hint),
  ])
  const show = (title: string, value: unknown, code?: string) => {
    detail.replaceChildren(
      el('div', { class: 'detail__head' }, [
        el('h3', {}, title),
        el(
          'button',
          {
            type: 'button',
            class: 'btn btn--small',
            onclick: (e: MouseEvent) => copy(JSON.stringify(value, null, 2), e.currentTarget as HTMLButtonElement),
          },
          t('detail.copy'),
        ),
      ]),
      ...(code ? [snippet(code)] : []),
      jsonTree(value, 2),
    )
  }
  return { node: el('div', { class: 'split' }, [list, detail]), show }
}

async function copy(text: string, button: HTMLButtonElement) {
  const label = button.textContent
  try {
    await navigator.clipboard.writeText(text)
    button.textContent = t('detail.copied')
  } catch {
    button.textContent = t('detail.copyFailed')
  }
  setTimeout(() => (button.textContent = label), 1200)
}

function selectableRow(cells: (string | Node)[], onPick: () => void) {
  const tr = el('tr', { tabindex: '0', class: 'pick' }, cells.map((c) => el('td', {}, c)))
  const pick = () => {
    tr.parentElement?.querySelector('[aria-current]')?.removeAttribute('aria-current')
    tr.setAttribute('aria-current', 'true')
    onPick()
  }
  tr.addEventListener('click', pick)
  tr.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      pick()
    }
  })
  return tr
}

function table(heads: string[], numeric: number[] = []) {
  const tbody = el('tbody')
  const t = el('table', { class: 'grid' }, [
    el('thead', {}, el('tr', {}, heads.map((h, i) => el('th', { class: numeric.includes(i) ? 'num' : '', scope: 'col' }, h)))),
    tbody,
  ])
  return { node: el('div', { class: 'grid-wrap' }, t), tbody }
}

function swatch(colorIndex: number | undefined) {
  if (colorIndex === undefined) return el('span', { class: 'muted' }, t('color.omitted'))
  const label = colorIndex === 0 ? 'ByBlock' : colorIndex === 256 ? 'ByLayer' : String(colorIndex)
  const rgb = colorIndex > 0 && colorIndex < 256 ? getAcadColor(colorIndex as never) : undefined
  const chip = el('span', { class: 'swatch', 'aria-hidden': 'true' })
  if (typeof rgb === 'number') chip.style.setProperty('--swatch', `#${rgb.toString(16).padStart(6, '0')}`)
  else chip.classList.add('swatch--none')
  return el('span', { class: 'color' }, [chip, el('span', { class: 'measured' }, label)])
}

function entitiesView({ dxf }: Loaded) {
  if (!dxf.entities.length) return emptyNote(t('entities.emptyTitle'), t('entities.emptyBody'))

  const { p } = readHash()
  let type = p.get('type') ?? ''
  let layer = p.get('layer') ?? ''
  let q = p.get('q') ?? ''
  let page = Number(p.get('page') ?? 0)

  const byType = new Map<string, number>()
  const layers = new Set<string>()
  for (const e of dxf.entities) {
    byType.set(e.type, (byType.get(e.type) ?? 0) + 1)
    layers.add(e.layer)
  }
  const types = [...byType.entries()].sort((a, b) => b[1] - a[1])

  // type counts: the filter and the statistic in one list
  const typeList = el('ul', { class: 'typelist', 'aria-label': t('entities.typesLabel') })
  const typeButtons: HTMLButtonElement[] = []
  const max = types[0][1]
  const addType = (name: string, count: number, label: string) => {
    const b = el('button', { type: 'button', class: 'typebtn', 'aria-pressed': String(type === name), onclick: () => setType(name) }, [
      el('span', { class: 'typebtn__name' }, label),
      el('span', { class: 'typebtn__count measured' }, fmtInt(count)),
      el('span', { class: 'typebtn__bar', 'aria-hidden': 'true' }),
    ]) as HTMLButtonElement
    b.dataset.type = name
    ;(b.lastElementChild as HTMLElement).style.transform = `scaleX(${count / max})`
    typeButtons.push(b)
    typeList.append(el('li', {}, b))
  }
  addType('', dxf.entities.length, t('entities.allTypes'))
  for (const [name, count] of types) addType(name, count, name)

  const layerSelect = el(
    'select',
    { id: 'f-layer', name: 'layer', onchange: (e: Event) => { layer = (e.target as HTMLSelectElement).value; page = 0; update() } },
    [el('option', { value: '' }, t('entities.allLayers')), ...[...layers].sort().map((l) => el('option', { value: l }, l))],
  ) as HTMLSelectElement
  layerSelect.value = layer
  const search = el('input', {
    id: 'f-q',
    type: 'search',
    name: 'q',
    autocomplete: 'off',
    placeholder: t('entities.handlePlaceholder'),
    value: q,
    oninput: (e: Event) => { q = (e.target as HTMLInputElement).value.trim(); page = 0; update() },
  }) as HTMLInputElement

  const { node: tableNode, tbody } = table([t('col.handle'), t('col.type'), t('col.layer'), t('col.color')])
  const pager = el('div', { class: 'pager' })
  const count = el('p', { class: 'muted count' })
  const m = master(
    el('div', { class: 'stack' }, [
      el('div', { class: 'filters' }, [
        el('div', { class: 'field' }, [el('label', { for: 'f-layer' }, t('entities.layer')), layerSelect]),
        el('div', { class: 'field' }, [el('label', { for: 'f-q' }, t('entities.handle')), search]),
      ]),
      count,
      tableNode,
      pager,
    ]),
    t('entities.hint'),
  )

  function setType(name: string) {
    type = name
    page = 0
    update()
  }

  function update() {
    writeHash({ type, layer, q, page: page ? String(page) : null })
    for (const b of typeButtons) b.setAttribute('aria-pressed', String(b.dataset.type === type))
    const needle = q.toLowerCase()
    const rows = dxf.entities.filter(
      (e) =>
        (!type || e.type === type) &&
        (!layer || e.layer === layer) &&
        (!needle || String(e.handle).toLowerCase().includes(needle)),
    )
    const pages = Math.max(1, Math.ceil(rows.length / PAGE))
    page = Math.min(page, pages - 1)
    count.textContent = t('entities.count', { total: fmtInt(rows.length), from: fmtInt(Math.min(rows.length, page * PAGE + 1)), to: fmtInt(Math.min(rows.length, (page + 1) * PAGE)) })
    tbody.replaceChildren(
      ...rows.slice(page * PAGE, (page + 1) * PAGE).map((e) =>
        selectableRow(
          [el('span', { class: 'measured instrument' }, String(e.handle)), e.type, e.layer, swatch(e.colorIndex)],
          () => m.show(`${e.type} ${e.handle}`, e, entityCode(e)),
        ),
      ),
    )
    if (!rows.length) {
      tbody.replaceChildren(el('tr', {}, el('td', { colspan: '4', class: 'muted' }, t('entities.none'))))
    }
    pager.replaceChildren(
      el('button', { type: 'button', class: 'btn btn--small', disabled: page === 0, onclick: () => { page--; update() } }, t('pager.prev')),
      el('span', { class: 'measured' }, `${page + 1} / ${pages}`),
      el('button', { type: 'button', class: 'btn btn--small', disabled: page >= pages - 1, onclick: () => { page++; update() } }, t('pager.next')),
    )
  }
  update()

  return el('div', { class: 'entities' }, [typeList, m.node])
}

function entityCode(e: CommonDxfEntity) {
  return `dxf.entities.find((e) => e.handle === '${e.handle}')`
}

function headerView({ dxf }: Loaded) {
  const entries = Object.entries(dxf.header)
  if (!entries.length) return emptyNote(t('header.emptyTitle'), t('header.emptyBody'))
  const { p } = readHash()
  const { node, tbody } = table([t('col.variable'), t('col.value')])
  const input = el('input', {
    id: 'h-q',
    type: 'search',
    name: 'q',
    autocomplete: 'off',
    placeholder: t('header.placeholder'),
    value: p.get('q') ?? '',
    oninput: () => update(),
  }) as HTMLInputElement
  const count = el('p', { class: 'muted count' })
  function update() {
    const needle = input.value.trim().toUpperCase().replace(/^\$/, '')
    writeHash({ q: input.value.trim() })
    const rows = entries.filter(([k]) => !needle || k.toUpperCase().includes(needle))
    count.textContent = t('header.count', { n: fmtInt(rows.length) })
    tbody.replaceChildren(
      ...rows.map(([k, v]) => el('tr', {}, [el('td', { class: 'measured' }, k), el('td', { class: 'measured value' }, formatValue(v))])),
    )
  }
  update()
  return el('div', { class: 'stack' }, [
    el('div', { class: 'filters' }, [el('div', { class: 'field' }, [el('label', { for: 'h-q' }, t('header.name')), input])]),
    snippet(`dxf.header['$INSUNITS']`),
    count,
    node,
  ])
}

function tablesView({ dxf }: Loaded) {
  const names = Object.entries(dxf.tables).filter(([, t]) => t && t.entries.length) as unknown as [string, { entries: Record<string, unknown>[] }][]
  if (!names.length) return emptyNote(t('tables.emptyTitle'), t('tables.emptyBody'))
  const { p } = readHash()
  let current = names.some(([n]) => n === p.get('table')) ? p.get('table')! : names.find(([n]) => n === 'LAYER')?.[0] ?? names[0][0]

  const picker = el('div', { class: 'chips', role: 'group', 'aria-label': t('tables.pick') })
  const body = el('div')
  const entityCountByLayer = new Map<string, number>()
  for (const e of dxf.entities) entityCountByLayer.set(e.layer, (entityCountByLayer.get(e.layer) ?? 0) + 1)

  function render() {
    writeHash({ table: current })
    picker.replaceChildren(
      ...names.map(([n, t]) =>
        el('button', { type: 'button', class: 'chip', 'aria-pressed': String(n === current), onclick: () => { current = n; render() } }, [
          n,
          el('span', { class: 'measured chip__n' }, fmtInt(t.entries.length)),
        ]),
      ),
    )
    const entries = names.find(([n]) => n === current)![1].entries
    const isLayer = current === 'LAYER'
    const { node, tbody } = table(isLayer ? [t('col.name'), t('col.color'), t('col.linetype'), t('col.entityCount')] : [t('col.name'), t('col.handle'), t('col.fieldCount')], isLayer ? [3] : [2])
    const m = master(el('div', { class: 'stack' }, [snippet(`dxf.tables.${current}?.entries`), node]), t('tables.hint'))
    tbody.append(
      ...entries.map((entry) => {
        const name = String(entry.name ?? '')
        const cells = isLayer
          ? [name, swatch(entry.colorIndex as number), String(entry.lineType ?? ''), el('span', { class: 'measured' }, fmtInt(entityCountByLayer.get(name) ?? 0))]
          : [name || t('tables.noName'), el('span', { class: 'measured instrument' }, String(entry.handle ?? '')), el('span', { class: 'measured' }, String(Object.keys(entry).length))]
        return selectableRow(cells, () => m.show(`${current} ${name}`, entry))
      }),
    )
    body.replaceChildren(m.node)
  }
  render()
  return el('div', { class: 'stack' }, [picker, body])
}

function blocksView({ dxf }: Loaded) {
  const blocks = Object.values(dxf.blocks)
  if (!blocks.length) return emptyNote(t('blocks.emptyTitle'), t('blocks.emptyBody'))
  const { node, tbody } = table([t('col.name'), t('col.entities'), t('col.basePoint'), t('col.xref')], [1])
  const m = master(el('div', { class: 'stack' }, [snippet(`dxf.blocks['${t('blocks.snippetName')}'].entities`), node]), t('blocks.hint'))
  tbody.append(
    ...blocks.map((b) =>
      selectableRow(
        [b.name, el('span', { class: 'measured' }, fmtInt(b.entities?.length ?? 0)), el('span', { class: 'measured' }, formatValue(b.position)), b.xrefPath || ''],
        () => m.show(b.name, b),
      ),
    ),
  )
  return m.node
}

function objectsView({ dxf }: Loaded) {
  const groups = Object.entries(dxf.objects.byName).sort((a, b) => b[1].length - a[1].length)
  if (!groups.length) return emptyNote(t('objects.emptyTitle'), t('objects.emptyBody'))
  const { node, tbody } = table([t('col.objectName'), t('col.count')], [1])
  const m = master(el('div', { class: 'stack' }, [snippet(`dxf.objects.byName['LAYOUT']\ndxf.objects.byTree // ${t('objects.tree')}`), node]), t('objects.hint'))
  tbody.append(
    ...groups.map(([name, list]) =>
      selectableRow([name, el('span', { class: 'measured' }, fmtInt(list.length))], () => m.show(name, list)),
    ),
  )
  return m.node
}

function classesView({ dxf }: Loaded) {
  if (!dxf.classes.length) return emptyNote(t('classes.emptyTitle'), t('classes.emptyBody'))
  const { node, tbody } = table([t('col.name'), t('col.cppClass'), t('col.app'), t('col.instances')], [3])
  const m = master(el('div', { class: 'stack' }, [snippet('dxf.classes'), node]), t('classes.hint'))
  tbody.append(
    ...dxf.classes.map((c) =>
      selectableRow(
        [c.name, el('span', { class: 'measured' }, c.cppClassName), c.appName, el('span', { class: 'measured' }, fmtInt(c.instanceCount ?? 0))],
        () => m.show(c.name, c),
      ),
    ),
  )
  return m.node
}

function thumbnailView({ dxf, options }: Loaded) {
  const thumb = dxf.thumbnailImage
  if (!thumb) return emptyNote(t('thumb.emptyTitle'), t('thumb.emptyBody'))
  let bytes: Uint8Array
  if (typeof thumb.data === 'string') {
    bytes =
      options.thumbnailImageFormat === 'hex'
        ? Uint8Array.from(thumb.data.match(/../g) ?? [], (h) => parseInt(h, 16))
        : Uint8Array.from(atob(thumb.data), (c) => c.charCodeAt(0))
  } else {
    bytes = new Uint8Array(thumb.data)
  }
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'image/bmp' }))
  const preview = typeof thumb.data === 'string' ? thumb.data.slice(0, 120) + (thumb.data.length > 120 ? '…' : '') : `Uint8Array(${bytes.length})`
  return el('div', { class: 'thumb' }, [
    el('figure', {}, [
      el('img', {
        src: url,
        alt: t('thumb.alt'),
        width: '320',
        height: '240',
        onerror: (e: Event) => (e.currentTarget as HTMLElement).replaceWith(el('p', { class: 'state state--inline muted' }, t('thumb.notImage'))),
      }),
      el('figcaption', { class: 'muted' }, t('thumb.caption', { n: fmtInt(thumb.size), format: options.thumbnailImageFormat })),
    ]),
    el('div', { class: 'stack' }, [
      snippet(
        options.thumbnailImageFormat === 'base64'
          ? '<img src={`data:image/bmp;base64,${dxf.thumbnailImage.data}`} />'
          : `dxf.thumbnailImage.data // ${options.thumbnailImageFormat}`,
      ),
      el('pre', { class: 'measured raw' }, preview),
    ]),
  ])
}

function jsonView({ dxf }: Loaded) {
  return el('div', { class: 'stack' }, [
    el('p', { class: 'muted' }, t('json.note')),
    el('div', { class: 'json-root' }, jsonTree(dxf, 1)),
  ])
}

/* re-open the last tab when the hash changes by hand */
window.addEventListener('hashchange', () => current && renderResult(current))
