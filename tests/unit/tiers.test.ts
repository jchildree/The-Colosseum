import { describe, it, expect } from 'vitest'
import { parseRankList, parseEightsFile, resolveRanks, cutCategories, substitutes, nextSub } from '../../src/renderer/utils/tiers'
import type { Player } from '../../src/shared/types'

const player = (name: string, discordHandle = ''): Player => ({ name, discordHandle, submittedAt: '2026-01-01T00:00:00Z' })

describe('parseRankList', () => {
  it('reads Excel tabs, dashes and Banga, and skips headers', () => {
    expect(parseRankList('Name\tTier\nAl\tS\nBo - a tier\nCy, Banga/F\nDee Jay 1520\nEve F')).toEqual([
      { name: 'Al', tier: 'S' },
      { name: 'Bo', tier: 'A' },
      { name: 'Cy', tier: 'Banga/F' },
      { name: 'Dee Jay', rating: 1520 },
      { name: 'Eve', tier: 'Banga/F' },
    ])
  })
})

describe('resolveRanks', () => {
  it('matches by handle then name, and keeps manual ranks over the source', () => {
    const players = [player('Alan', '@al'), player('Bo'), player('Cy'), player('Newbie')]
    const ranks = resolveRanks(players, parseRankList('AL S\nbo B\nCyrus C'), {
      bo: { tier: 'D' },
      cy: { alias: 'Cyrus' },
    })
    expect(ranks).toEqual({
      Alan: { tier: 'S', manual: false },
      Bo: { tier: 'D', manual: true },
      Cy: { tier: 'C', manual: false },
    })
  })

  it('splits ratings into six even tiers, ties together', () => {
    const names = ['a', 'b', 'c', 'd', 'e', 'f']
    const ranks = resolveRanks(names.map(n => player(n)), parseRankList('a 60\nb 50\nc 40\nd 40\ne 20\nf 10'), {})
    expect(names.map(n => ranks[n].tier)).toEqual(['S', 'A', 'B', 'B', 'D', 'Banga/F'])
  })
})

describe('parseEightsFile', () => {
  const row = (displayName: string, discordUsername: string | null, tier: string | null, rating = 1500) =>
    ({ displayName, discordUsername, discordUserId: '1', tier, rating, seriesPlayed: 9 })

  it('uses file tiers as is and never derives one for unranked players', () => {
    const file = JSON.stringify([row('Ghost', 'gh0st', 'Banga', 1700), row('Soap', null, null, 1900)])
    const ranks = resolveRanks([player('Simon', '@gh0st'), player('Soap')], parseEightsFile(file)!, {})
    expect(ranks).toEqual({ Simon: { tier: 'Banga/F', rating: 1700, manual: false } })
  })

  it('does not match on a display name two people share', () => {
    const file = JSON.stringify([row('Ghost', 'one', 'S'), row('Ghost', 'two', 'D')])
    expect(resolveRanks([player('Ghost')], parseEightsFile(file)!, {})).toEqual({})
    expect(resolveRanks([player('G', 'two')], parseEightsFile(file)!, {}).G.tier).toBe('D')
  })

  it('rejects other files', () => {
    expect(parseEightsFile('name,tier')).toBeNull()
    expect(parseEightsFile('{"players":[]}')).toBeNull()
  })
})

describe('categories and substitutes', () => {
  const names = Array.from({ length: 14 }, (_, i) => `p${i}`)
  const ranks = resolveRanks(names.map(n => player(n)), names.map((name, i) => ({ name, rating: 100 - i })), {})
  const categoryOf = cutCategories(names, ranks, ['A', 'B', 'C'])

  it('cuts 14 into 5, 5, 4 by rank', () => {
    expect(names.map(n => categoryOf[n]).join('')).toBe('AAAAABBBBBCCCC')
  })

  it('takes the sub from the same category, else the top of the list', () => {
    const picks = names.slice(0, 12).map((playerName, i) => ({ playerName, teamName: 'T', pickNumber: i + 1 }))
    const subs = substitutes(categoryOf, ranks, picks, [])
    expect(subs).toEqual(['p12', 'p13'])
    expect(nextSub(subs, 'p11', categoryOf)).toBe('p12')
    expect(nextSub(subs, 'p0', categoryOf)).toBe('p12')
  })
})
