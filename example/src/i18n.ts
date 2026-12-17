/**
 * UI text in Korean and English. The language comes from `?lang=` when it is
 * given, otherwise from the browser's preferred languages; anything that is
 * not Korean falls back to English.
 */

export type Lang = 'ko' | 'en'

const SUPPORTED: Lang[] = ['ko', 'en']

function detect(): Lang {
  const forced = new URLSearchParams(location.search).get('lang')
  if (SUPPORTED.includes(forced as Lang)) return forced as Lang
  const prefs = navigator.languages?.length ? navigator.languages : [navigator.language]
  for (const pref of prefs) {
    const base = pref?.toLowerCase().split('-')[0]
    if (SUPPORTED.includes(base as Lang)) return base as Lang
  }
  return 'en'
}

export const lang: Lang = detect()

const en = {
  'meta.title': 'dxf-json example: read a DXF file as JSON in the browser',
  'meta.description':
    'Parse a DXF file in the browser with dxf-json and look through its header, entities, tables, blocks and objects.',
  'nav.label': 'Links',
  'nav.home': 'dxf-json example home',
  'nav.docs': 'Return types',
  'nav.switch': '한국어',
  'load.title': 'DXF to JSON, in your browser',
  'load.lead': 'The file never leaves this tab: dxf-json reads it in a web worker.',
  'drop.main': 'Drop a DXF file here, or click to choose one',
  'drop.sub': 'ASCII and binary DXF both work',
  'sample.button': 'Try the sample drawing',
  'options.label': 'Parser options',
  'options.method': 'Method',
  'options.method.buffer': 'parseBuffer, all at once',
  'options.method.stream': 'DxfStreamParser, chunk by chunk',
  'options.encoding': 'Encoding (ASCII DXF)',
  'options.thumb': 'Thumbnail format',
  'options.code': 'Code for these settings',
  'empty.title': 'No file read yet',
  'empty.body':
    'Choose a file or load the sample, and its header, entities, tables, blocks and objects show up here. The drawing itself is not rendered.',
  'loading.title': 'Reading {name}',
  'loading.entities': '{n} entities',
  'loading.section': '{name} section done',
  'error.title': 'This file could not be read',
  'error.body':
    'Try another encoding or the other method. If it looks like a parser bug, please open a GitHub issue.',
  'error.retry': 'Read again',
  'footer': 'dxf-json, GPL-3.0. This example lives in the repository’s example folder and uses src as is.',
  'noscript': 'This example reads files with JavaScript. Please turn scripts on.',

  'record.label': 'Summary of the parsed file',
  'record.time': 'Parse time',
  'record.readWith': 'read with {parser}',
  'record.download': 'Download JSON',
  'fact.version': 'DXF version',
  'fact.units': 'Drawing units',
  'fact.entities': 'Entities',
  'fact.layers': 'Layers',
  'fact.blocks': 'Blocks',
  'fact.objects': 'Objects',
  'fact.classes': 'Classes',
  'fact.header': 'Header variables',
  'fact.none': 'none',
  'fact.otherUnit': 'other',
  'warnings.summary': '{n} items skipped (entity types without a parser, and similar)',
  'warnings.times': '{w} ({n} times)',

  'tabs.label': 'Result views',
  'tab.entities': 'Entities',
  'tab.header': 'Header',
  'tab.tables': 'Tables',
  'tab.blocks': 'Blocks',
  'tab.objects': 'Objects',
  'tab.classes': 'Classes',
  'tab.thumbnail': 'Thumbnail',
  'tab.json': 'Full JSON',

  'detail.label': 'JSON of the chosen item',
  'detail.copy': 'Copy JSON',
  'detail.copied': 'Copied',
  'detail.copyFailed': 'Copy failed',
  'color.omitted': 'ByLayer (omitted)',

  'entities.emptyTitle': 'No entities',
  'entities.emptyBody': 'The ENTITIES section is empty, or every entity sits inside a block.',
  'entities.typesLabel': 'Entity count by type',
  'entities.allTypes': 'All types',
  'entities.allLayers': 'All layers',
  'entities.layer': 'Layer',
  'entities.handle': 'Handle',
  'entities.handlePlaceholder': 'Find by handle, e.g. 1F3',
  'entities.hint': 'Pick an entity in the table to see the JSON the parser made for it.',
  'entities.count': '{from} to {to} of {total}',
  'entities.none': 'No entity matches. Try clearing the filters.',
  'col.handle': 'Handle',
  'col.type': 'Type',
  'col.layer': 'Layer',
  'col.color': 'Color',
  'pager.prev': 'Previous',
  'pager.next': 'Next',

  'header.emptyTitle': 'No header',
  'header.emptyBody': 'This file has no HEADER section, which is common in files older than R12.',
  'header.name': 'Variable name',
  'header.placeholder': 'e.g. EXTMIN, INSUNITS',
  'header.count': '{n} variables',
  'col.variable': 'Variable',
  'col.value': 'Value',

  'tables.emptyTitle': 'No tables',
  'tables.emptyBody': 'The TABLES section is missing or empty.',
  'tables.pick': 'Choose a table',
  'tables.hint': 'Pick a row to see that entry’s JSON.',
  'col.name': 'Name',
  'col.linetype': 'Linetype',
  'col.entityCount': 'Entities',
  'col.fieldCount': 'Fields',
  'tables.noName': '(no name)',

  'blocks.emptyTitle': 'No blocks',
  'blocks.emptyBody': 'The BLOCKS section is missing or empty.',
  'blocks.hint': 'Pick a block to see its JSON.',
  'blocks.snippetName': 'block name',
  'col.entities': 'Entities',
  'col.basePoint': 'Base point',
  'col.xref': 'Xref',

  'objects.emptyTitle': 'No objects',
  'objects.emptyBody': 'This file has no OBJECTS section. R12 files never do.',
  'objects.hint': 'Pick an object name to see the JSON of that list.',
  'objects.tree': 'dictionary tree',
  'col.objectName': 'Object name',
  'col.count': 'Count',

  'classes.emptyTitle': 'No classes',
  'classes.emptyBody': 'This file has no CLASSES section.',
  'classes.hint': 'Pick a class to see its JSON.',
  'col.cppClass': 'C++ class',
  'col.app': 'App',
  'col.instances': 'Instances',

  'thumb.emptyTitle': 'No thumbnail',
  'thumb.emptyBody': 'Only files saved with a preview carry a THUMBNAILIMAGE section.',
  'thumb.alt': 'The preview image stored in the DXF file',
  'thumb.caption': '{n} bytes, received as {format}',
  'thumb.notImage': 'The browser cannot show these bytes as a BMP image. The raw data is on the right.',

  'json.note': 'Only opened branches are drawn. Arrays are split into groups of 100.',
}

type Key = keyof typeof en

const ko: Record<Key, string> = {
  'meta.title': 'dxf-json 예시: DXF 파일을 브라우저에서 JSON 으로',
  'meta.description':
    'dxf-json 으로 DXF 파일을 브라우저에서 바로 해석하고 헤더, 엔티티, 테이블, 블록, 객체를 살펴보는 예시입니다.',
  'nav.label': '외부 링크',
  'nav.home': 'dxf-json 예시 처음으로',
  'nav.docs': '반환 타입 문서',
  'nav.switch': 'English',
  'load.title': 'DXF 를 브라우저에서 JSON 으로',
  'load.lead': '파일은 서버로 가지 않고, 이 탭의 워커 안에서 dxf-json 이 읽습니다.',
  'drop.main': 'DXF 파일을 여기에 놓거나 눌러서 고르세요',
  'drop.sub': 'ASCII, 바이너리 DXF 모두 됩니다',
  'sample.button': '예제 도면으로 해보기',
  'options.label': '해석 옵션',
  'options.method': '읽는 방법',
  'options.method.buffer': 'parseBuffer, 한 번에',
  'options.method.stream': 'DxfStreamParser, 조각마다',
  'options.encoding': '인코딩 (ASCII DXF)',
  'options.thumb': '썸네일 형식',
  'options.code': '이 설정으로 쓰는 코드',
  'empty.title': '아직 읽은 파일이 없습니다',
  'empty.body':
    '파일을 고르거나 예제 도면을 불러오면 헤더, 엔티티, 테이블, 블록, 객체가 여기에 나옵니다. 도면을 그리지는 않습니다.',
  'loading.title': '{name} 읽는 중',
  'loading.entities': '엔티티 {n}개',
  'loading.section': '{name} 섹션 끝',
  'error.title': '이 파일은 읽지 못했습니다',
  'error.body': '인코딩을 바꾸거나 다른 방법으로 다시 읽어 보세요. 파서 문제라면 GitHub 이슈로 알려 주세요.',
  'error.retry': '다시 읽기',
  'footer': 'dxf-json, GPL-3.0. 이 예시는 저장소의 example 폴더에 있고 src 를 그대로 씁니다.',
  'noscript': '이 예시는 자바스크립트로 파일을 읽습니다. 스크립트를 켜 주세요.',

  'record.label': '읽은 결과 요약',
  'record.time': '해석에 걸린 시간',
  'record.readWith': '{parser} 로 읽음',
  'record.download': 'JSON 내려받기',
  'fact.version': 'DXF 버전',
  'fact.units': '도면 단위',
  'fact.entities': '엔티티',
  'fact.layers': '레이어',
  'fact.blocks': '블록',
  'fact.objects': '객체',
  'fact.classes': '클래스',
  'fact.header': '헤더 변수',
  'fact.none': '없음',
  'fact.otherUnit': '기타',
  'warnings.summary': '건너뛴 항목 {n}건 (파서가 없는 엔티티 타입 등)',
  'warnings.times': '{w} ({n}번)',

  'tabs.label': '결과 보기',
  'tab.entities': '엔티티',
  'tab.header': '헤더',
  'tab.tables': '테이블',
  'tab.blocks': '블록',
  'tab.objects': '객체',
  'tab.classes': '클래스',
  'tab.thumbnail': '썸네일',
  'tab.json': '전체 JSON',

  'detail.label': '고른 항목의 JSON',
  'detail.copy': 'JSON 복사',
  'detail.copied': '복사됨',
  'detail.copyFailed': '복사 못 함',
  'color.omitted': 'ByLayer (생략)',

  'entities.emptyTitle': '엔티티가 없습니다',
  'entities.emptyBody': 'ENTITIES 섹션이 비어 있거나, 모든 엔티티가 블록 안에 있습니다.',
  'entities.typesLabel': '엔티티 타입별 개수',
  'entities.allTypes': '모든 타입',
  'entities.allLayers': '모든 레이어',
  'entities.layer': '레이어',
  'entities.handle': '핸들',
  'entities.handlePlaceholder': '핸들로 찾기, 예: 1F3',
  'entities.hint': '표에서 엔티티를 고르면 파서가 만든 JSON 이 여기에 나옵니다.',
  'entities.count': '{total}개 중 {from}번부터 {to}번까지',
  'entities.none': '조건에 맞는 엔티티가 없습니다. 필터를 풀어 보세요.',
  'col.handle': '핸들',
  'col.type': '타입',
  'col.layer': '레이어',
  'col.color': '색',
  'pager.prev': '이전',
  'pager.next': '다음',

  'header.emptyTitle': '헤더가 없습니다',
  'header.emptyBody': 'HEADER 섹션이 없는 파일입니다. R12 이전 파일에서 흔합니다.',
  'header.name': '변수 이름',
  'header.placeholder': '예: EXTMIN, INSUNITS',
  'header.count': '{n}개 변수',
  'col.variable': '변수',
  'col.value': '값',

  'tables.emptyTitle': '테이블이 없습니다',
  'tables.emptyBody': 'TABLES 섹션이 없거나 비어 있습니다.',
  'tables.pick': '테이블 고르기',
  'tables.hint': '행을 고르면 그 항목의 JSON 이 나옵니다.',
  'col.name': '이름',
  'col.linetype': '선 종류',
  'col.entityCount': '엔티티 수',
  'col.fieldCount': '필드 수',
  'tables.noName': '(이름 없음)',

  'blocks.emptyTitle': '블록이 없습니다',
  'blocks.emptyBody': 'BLOCKS 섹션이 없거나 비어 있습니다.',
  'blocks.hint': '블록을 고르면 그 블록의 JSON 이 나옵니다.',
  'blocks.snippetName': '블록 이름',
  'col.entities': '엔티티',
  'col.basePoint': '기준점',
  'col.xref': '외부 참조',

  'objects.emptyTitle': '객체가 없습니다',
  'objects.emptyBody': 'OBJECTS 섹션이 없는 파일입니다. R12 파일에는 없습니다.',
  'objects.hint': '객체 이름을 고르면 그 객체 목록의 JSON 이 나옵니다.',
  'objects.tree': '사전 트리',
  'col.objectName': '객체 이름',
  'col.count': '개수',

  'classes.emptyTitle': '클래스가 없습니다',
  'classes.emptyBody': 'CLASSES 섹션이 없는 파일입니다.',
  'classes.hint': '클래스를 고르면 JSON 이 나옵니다.',
  'col.cppClass': 'C++ 클래스',
  'col.app': '앱',
  'col.instances': '인스턴스',

  'thumb.emptyTitle': '썸네일이 없습니다',
  'thumb.emptyBody': 'THUMBNAILIMAGE 섹션은 저장할 때 미리보기를 넣은 파일에만 있습니다.',
  'thumb.alt': 'DXF 파일에 들어 있는 미리보기 그림',
  'thumb.caption': '{n} 바이트, {format} 형식으로 받음',
  'thumb.notImage': '이 바이트는 브라우저가 BMP 그림으로 보여 주지 못합니다. 원본 데이터는 오른쪽에 있습니다.',

  'json.note': '펼친 부분만 그립니다. 배열은 100개씩 나눠 보여 줍니다.',
}

const UNITS: Record<Lang, Record<number, string>> = {
  en: {
    0: 'unitless', 1: 'inches', 2: 'feet', 3: 'miles', 4: 'millimeters', 5: 'centimeters', 6: 'meters',
    7: 'kilometers', 8: 'microinches', 9: 'mils', 10: 'yards', 13: 'microns', 14: 'decimeters',
  },
  ko: {
    0: '단위 없음', 1: '인치', 2: '피트', 3: '마일', 4: '밀리미터', 5: '센티미터', 6: '미터',
    7: '킬로미터', 8: '마이크로인치', 9: '밀', 10: '야드', 13: '마이크로미터', 14: '데시미터',
  },
}

export const unitName = (n: number) => UNITS[lang][n]

const dict = lang === 'ko' ? ko : en

export function t(key: Key, vars: Record<string, string | number> = {}): string {
  return dict[key].replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`))
}

/** Fill the static page: `data-i18n` sets text, `data-i18n-<attr>` sets that attribute. */
export function applyStatic(root: ParentNode = document) {
  document.documentElement.lang = lang
  document.title = t('meta.title')
  document.querySelector('meta[name="description"]')?.setAttribute('content', t('meta.description'))
  for (const node of root.querySelectorAll<HTMLElement>('*')) {
    for (const attr of node.getAttributeNames()) {
      if (!attr.startsWith('data-i18n')) continue
      const key = node.getAttribute(attr) as Key
      if (attr === 'data-i18n') node.textContent = t(key)
      else node.setAttribute(attr.slice('data-i18n-'.length), t(key))
    }
  }
  // the switch link keeps the current hash and flips the language
  const other: Lang = lang === 'ko' ? 'en' : 'ko'
  const sw = document.getElementById('lang-switch') as HTMLAnchorElement | null
  if (sw) {
    sw.href = `?lang=${other}${location.hash}`
    sw.hreflang = other
    sw.lang = other
  }
}
