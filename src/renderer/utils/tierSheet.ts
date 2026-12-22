/**
 * Reads an .xlsx tier sheet: a header row of tier names with players listed under
 * each. Only the first unbroken run of tier headers counts, so side tables
 * (rankings, ban list, sub list) are ignored.
 */

// The rating only orders players inside a tier: the sheet's two bottom columns share Banga/F.
const COLUMNS: Record<string, { tier: string; rating?: number }> = {
  S: { tier: 'S' },
  A: { tier: 'A' },
  B: { tier: 'B' },
  C: { tier: 'C' },
  D: { tier: 'D' },
  F: { tier: 'Banga/F' },
  'BANGA/F': { tier: 'Banga/F' },
  BANGA: { tier: 'Banga/F', rating: 1 },
  LOUDABANGA: { tier: 'Banga/F', rating: 0 },
}

/** An .xlsx is a zip: returns a reader for the files inside it. */
function unzip(buf: ArrayBuffer): Map<string, () => Promise<string>> {
  const view = new DataView(buf)
  const text = new TextDecoder()
  let end = buf.byteLength - 22
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--
  if (end < 0) throw new Error('not a zip')

  const files = new Map<string, () => Promise<string>>()
  let at = view.getUint32(end + 16, true)
  for (let i = view.getUint16(end + 10, true); i > 0; i--) {
    const method = view.getUint16(at + 10, true)
    const size = view.getUint32(at + 20, true)
    const nameLength = view.getUint16(at + 28, true)
    const local = view.getUint32(at + 42, true)
    const name = text.decode(new Uint8Array(buf, at + 46, nameLength))
    at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true)

    files.set(name, async () => {
      const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true)
      const data = new Uint8Array(buf, start, size)
      if (method === 0) return text.decode(data)
      const inflate = new DecompressionStream('deflate-raw')
      const writer = inflate.writable.getWriter()
      // A corrupt entry also fails the read below, which is where it is reported.
      writer.write(data).then(() => writer.close()).catch(() => {})
      return new Response(inflate.readable).text()
    })
  }
  return files
}

const xml = (s: string): Document => new DOMParser().parseFromString(s, 'application/xml')
const textOf = (el: Element): string =>
  [...el.getElementsByTagName('t')].map(t => t.textContent ?? '').join('')

/** The sheet's players in the 8s export shape, or null if it has no tier columns. */
export async function parseTierSheet(buf: ArrayBuffer): Promise<string | null> {
  try {
    const files = unzip(buf)
    const strings = files.get('xl/sharedStrings.xml')
    const shared = strings ? [...xml(await strings()).getElementsByTagName('si')].map(textOf) : []

    for (const [path, read] of files) {
      if (!/^xl\/worksheets\/[^/]+\.xml$/.test(path)) continue
      const rows = [...xml(await read()).getElementsByTagName('row')].map(row =>
        [...row.getElementsByTagName('c')].flatMap(c => {
          const raw = c.getElementsByTagName('v')[0]?.textContent ?? ''
          const type = c.getAttribute('t')
          const value = (type === 's' ? shared[Number(raw)] : type === 'inlineStr' ? textOf(c) : raw)?.trim()
          const column = [...(c.getAttribute('r')?.match(/^[A-Z]+/)?.[0] ?? '')]
            .reduce((n, letter) => n * 26 + letter.charCodeAt(0) - 64, 0)
          return value ? [{ column, value }] : []
        }),
      )
      const players = readColumns(rows)
      if (players.length) return JSON.stringify(players)
    }
  } catch {
    return null
  }
  return null
}

function readColumns(rows: { column: number; value: string }[][]) {
  const tierOf = (value: string) => COLUMNS[value.toUpperCase().replace(/[\s-]*TIER$/, '')]

  for (const [index, row] of rows.entries()) {
    const headers = new Map<number, { tier: string; rating?: number }>()
    for (const { column, value } of row) {
      const tier = tierOf(value)
      if (tier && (!headers.size || headers.has(column - 1))) headers.set(column, tier)
      else if (headers.size > 1) break
      else headers.clear()
    }
    if (headers.size < 2) continue

    // Highest column first, so a name listed twice keeps its best tier.
    const cells = rows.slice(index + 1).flat().filter(c => headers.has(c.column)).sort((a, b) => a.column - b.column)
    const seen = new Set<string>()
    return cells.flatMap(({ column, value }) => {
      const displayName = value.replace(/^@/, '')
      if (seen.has(displayName.toLowerCase())) return []
      seen.add(displayName.toLowerCase())
      return [{ displayName, ...headers.get(column)! }]
    })
  }
  return []
}
