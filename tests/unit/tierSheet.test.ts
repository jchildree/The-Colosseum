// @vitest-environment jsdom
import { deflateRawSync } from 'node:zlib'
import { parseTierSheet } from '../../src/renderer/utils/tierSheet'
import { parseEightsFile } from '../../src/renderer/utils/tiers'

/** Just enough of a zip for the reader: local headers, central directory, end record. */
function zip(files: Record<string, string>): ArrayBuffer {
  const locals: Buffer[] = []
  const central: Buffer[] = []
  let offset = 0
  for (const [name, content] of Object.entries(files)) {
    const data = deflateRawSync(content)
    const local = Buffer.alloc(30)
    local.writeUInt16LE(name.length, 26)
    const entry = Buffer.alloc(46)
    entry.writeUInt16LE(8, 10)
    entry.writeUInt32LE(data.length, 20)
    entry.writeUInt16LE(name.length, 28)
    entry.writeUInt32LE(offset, 42)
    locals.push(local, Buffer.from(name), data)
    central.push(entry, Buffer.from(name))
    offset += 30 + name.length + data.length
  }
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(Object.keys(files).length, 10)
  end.writeUInt32LE(offset, 16)
  return new Uint8Array(Buffer.concat([...locals, ...central, end])).buffer
}

const sheet = (rows: Record<string, string>[]): ArrayBuffer =>
  zip({
    'xl/worksheets/sheet1.xml': `<worksheet><sheetData>${rows
      .map(
        row =>
          `<row>${Object.entries(row)
            .map(([ref, v]) => `<c r="${ref}" t="inlineStr"><is><t>${v}</t></is></c>`)
            .join('')}</row>`,
      )
      .join('')}</sheetData></worksheet>`,
  })

describe('parseTierSheet', () => {
  it('reads players under the tier headers and ignores side tables', async () => {
    const text = await parseTierSheet(
      sheet([
        { A1: 'S', B1: 'Banga', C1: 'LouDaBanga', E1: 'A' },
        { A2: 'ace', B2: '@bee', C2: 'cee', E2: '44' },
        { B3: 'Ace', E3: 'SUB LIST' },
      ]),
    )
    expect(parseEightsFile(text!)).toEqual([
      { name: 'ace', tier: 'S' },
      { name: 'bee', tier: 'Banga/F', rating: 1 },
      { name: 'cee', tier: 'Banga/F', rating: 0 },
    ])
  })

  it('rejects files without tier columns', async () => {
    expect(await parseTierSheet(sheet([{ A1: 'name', B1: 'score' }]))).toBeNull()
    expect(await parseTierSheet(new TextEncoder().encode('not a zip at all, sorry').buffer)).toBeNull()
  })
})
