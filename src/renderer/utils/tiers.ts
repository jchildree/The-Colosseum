import { TIERS, type Player, type Tier, type Ranks, type DraftPick } from '../../shared/types'

export interface SourceEntry {
  name: string
  handle?: string
  tier?: Tier
  rating?: number
}

export interface Rank {
  tier: Tier
  rating?: number
  manual: boolean
}

const LINE = /^(.+?)[\s,;:|-]+(banga(?:\s*\/\s*f)?|[sabcdf]|\d+(?:\.\d+)?)(?:[\s-]*tier)?$/i

/** One "name, tier-or-rating" per line. Lines that don't fit are skipped. */
export function parseRankList(text: string): SourceEntry[] {
  return text.split(/\r?\n/).flatMap<SourceEntry>(line => {
    const m = line.trim().match(LINE)
    if (!m) return []
    const name = m[1].trim()
    const value = m[2].toUpperCase()
    if (/^\d/.test(value)) return [{ name, rating: Number(value) }]
    const tier: Tier = value === 'F' || value.startsWith('BANGA') ? 'Banga/F' : (value as Tier)
    return [{ name, tier }]
  })
}

/**
 * The 8s site's export. Its tiers are used as is: a rating is only kept to order
 * players inside a tier, never to work one out. Returns null if it isn't that file.
 */
export function parseEightsFile(text: string): SourceEntry[] | null {
  let rows: unknown
  try {
    rows = JSON.parse(text.replace(/^\uFEFF/, ''))
  } catch {
    return null
  }
  if (!Array.isArray(rows) || !rows.every(r => typeof r?.displayName === 'string')) return null

  const names = rows.map(r => r.displayName.trim().toLowerCase())
  return rows.map((r, i) => {
    const handle = typeof r.discordUsername === 'string' ? r.discordUsername : undefined
    // Display names aren't unique; a shared one must not match a signup by itself.
    const shared = names.indexOf(names[i]) !== names.lastIndexOf(names[i])
    const name = shared ? `${r.displayName} (${handle ?? i + 1})` : r.displayName
    const tier = r.tier === 'Banga' ? 'Banga/F' : TIERS.find(t => t === r.tier)
    if (!tier) return { name, handle }
    return { name, handle, tier, rating: typeof r.rating === 'number' ? r.rating : undefined }
  })
}

const norm = (s: string): string => s.trim().replace(/^@/, '').toLowerCase()

export function rankKey(p: Player): string {
  return norm(p.discordHandle || p.name)
}

/** Saved manual rank wins; otherwise match the source by saved alias, handle, then name. */
export function resolveRanks(players: Player[], source: SourceEntry[], saved: Ranks): Record<string, Rank> {
  const byName = new Map(source.flatMap(e => [e.name, e.handle].flatMap(k => (k ? [[norm(k), e] as const] : []))))
  const out: Record<string, Rank> = {}
  const rated: { player: string; rating: number }[] = []

  for (const p of players) {
    const mine = saved[rankKey(p)]
    const entry = [mine?.alias, p.discordHandle, p.name]
      .map(k => (k ? byName.get(norm(k)) : undefined))
      .find(Boolean)
    if (mine?.tier) out[p.name] = { tier: mine.tier, manual: true }
    else if (entry?.tier) out[p.name] = { tier: entry.tier, rating: entry.rating, manual: false }
    else if (entry?.rating !== undefined) rated.push({ player: p.name, rating: entry.rating })
  }

  // Numeric ratings: six even groups among the signups; equal ratings share a tier.
  rated.sort((a, b) => b.rating - a.rating)
  for (const { player, rating } of rated) {
    const position = rated.findIndex(r => r.rating === rating)
    out[player] = { tier: TIERS[Math.floor((position * TIERS.length) / rated.length)], rating, manual: false }
  }
  return out
}

/** Ranked names, best first. Ties are random; unrated players land at random among rated ones in their tier. */
export function orderByRank(names: string[], ranks: Record<string, Rank>): string[] {
  const keyed = names.filter(n => ranks[n]).map(name => {
    const { tier, rating } = ranks[name]
    const peers = Object.values(ranks).flatMap(r => (r.tier === tier && r.rating !== undefined ? [r.rating] : []))
    const low = peers.length ? Math.min(...peers) : 0
    const high = peers.length ? Math.max(...peers) : 0
    return { name, tier: TIERS.indexOf(tier), rating: rating ?? low + Math.random() * (high - low), tie: Math.random() }
  })
  return keyed.sort((a, b) => a.tier - b.tier || b.rating - a.rating || a.tie - b.tie).map(k => k.name)
}

/** Cut ranked players into equal categories, best first (14 into 3 -> 5, 5, 4). */
export function cutCategories(names: string[], ranks: Record<string, Rank>, categories: string[]): Record<string, string> {
  const ordered = orderByRank(names, ranks)
  const base = Math.floor(ordered.length / categories.length)
  const extra = ordered.length % categories.length
  const out: Record<string, string> = {}
  let next = 0
  categories.forEach((label, i) => {
    for (const name of ordered.slice(next, (next += base + (i < extra ? 1 : 0)))) out[name] = label
  })
  return out
}

/** Undrafted players who have a category, best rank first. */
export function substitutes(
  categoryOf: Record<string, string>,
  ranks: Record<string, Rank>,
  picks: DraftPick[],
  dropped: string[],
): string[] {
  const taken = new Set([...picks.map(p => p.playerName), ...dropped])
  const free = Object.keys(categoryOf).filter(n => !taken.has(n))
  // Players dragged into a category without a rank go to the end of the list.
  return [...orderByRank(free, ranks), ...free.filter(n => !ranks[n])]
}

/** Same category as the leaving player, else the top of the list. */
export function nextSub(subs: string[], leaving: string, categoryOf: Record<string, string>): string | undefined {
  return subs.find(s => categoryOf[s] === categoryOf[leaving]) ?? subs[0]
}
