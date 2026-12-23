import type { DxfArrayScanner, ScannerGroup } from '../DxfArrayScanner.ts'
import { parseEntities } from '../entities/parser.ts'
import { parsePoint } from '../shared/parsePoint.ts'
import { ensureHandle } from '../shared/ensureHandle.ts'
import { isMatched } from '../shared/isMatched.ts'

export function parseBlocks(curr: ScannerGroup, scanner: DxfArrayScanner) {
  let blocks: any = {}

  while (!isMatched(curr, 0, 'EOF')) {
    if (isMatched(curr, 0, 'ENDSEC')) {
      break
    }

    if (isMatched(curr, 0, 'BLOCK')) {
      curr = scanner.next()
      const block = parseBlock(curr, scanner)

      ensureHandle(block)
      if (block.name) {
        blocks[block.name] = block
      }
    }

    curr = scanner.next()
  }
  return blocks
}

export function parseBlock(curr: ScannerGroup, scanner: DxfArrayScanner) {
  // Group 67 is only written for paper space blocks; absent means model space.
  let block: any = { paperSpace: false }

  while (!isMatched(curr, 0, 'EOF')) {
    // A block cut off by the end of the section (no ENDBLK): end the block
    // and leave ENDSEC for parseBlocks. parseEntities stops on ENDSEC
    // without consuming it, so this used to loop forever.
    if (isMatched(curr, 0, 'ENDSEC')) {
      scanner.rewind()
      return block
    }
    if (isMatched(curr, 0, 'ENDBLK')) {
      // 당장 ENDBLK 파싱이 없어서 임시로 대충 소비함
      // 소비 안하면 ENTITY에 딸려들어가서 문제 생김
      // R12 등 '100 AcDbBlockEnd' 가 없는 파일도 있으므로
      // 다음 0 그룹을 만나면 블록을 끝내고 그 그룹은 되돌린다.
      curr = scanner.next()
      while (!isMatched(curr, 0, 'EOF')) {
        if (isMatched(curr, 100, 'AcDbBlockEnd')) {
          return block
        }
        if (curr.code === 0) {
          scanner.rewind()
          return block
        }
        curr = scanner.next()
      }
      break
    }

    switch (curr.code) {
      case 1:
        block.xrefPath = curr.value
        break
      case 2:
        block.name = curr.value
        break
      case 3:
        block.name2 = curr.value
        break
      case 5:
        block.handle = curr.value
        break
      case 8:
        block.layer = curr.value
        break
      case 10:
        block.position = parsePoint(scanner)
        break
      case 67:
        block.paperSpace = curr.value && curr.value == 1 ? true : false
        break
      case 70:
        // 0 is the usual value (no flags) and must be kept: DxfBlock.type is required.
        block.type = curr.value
        break
      case 100:
        // ignore class markers
        break
      case 330:
        block.ownerHandle = curr.value
        break
      case 0:
        block.entities = parseEntities(curr, scanner)
        break
    }

    curr = scanner.next()
  }
  return block
}
