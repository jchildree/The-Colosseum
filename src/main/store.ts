import * as fs from 'fs'
import * as path from 'path'
import { app } from 'electron'
import type { Tourney, Signups, Draft, Sync, AppConfig, DraftSession, DraftPick, Team, Balances, Pot, Ranks } from '../shared/types'
import { DEFAULT_TOURNEY, DEFAULT_DRAFT, DEFAULT_SYNC, DEFAULT_CONFIG, DEFAULT_DRAFT_SESSION, DEFAULT_POT } from '../shared/types'

function dataDir(): string {
  return path.join(app.getPath('userData'), 'data')
}

function filePath(name: string): string {
  return path.join(dataDir(), name)
}

function ensureDir(): void {
  const dir = dataDir()
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
}

function readJson<T>(name: string, defaultValue: T): T {
  ensureDir()
  const p = filePath(name)
  if (!fs.existsSync(p)) {
    fs.writeFileSync(p, JSON.stringify(defaultValue, null, 2), 'utf-8')
    return defaultValue
  }
  return JSON.parse(fs.readFileSync(p, 'utf-8') as string) as T
}

function writeJson<T>(name: string, value: T): void {
  ensureDir()
  fs.writeFileSync(filePath(name), JSON.stringify(value, null, 2), 'utf-8')
}

export function buildDraftFromPicks(picks: DraftPick[]): Draft {
  const teamMap = new Map<string, string[]>()
  for (const pick of picks) {
    if (!teamMap.has(pick.teamName)) teamMap.set(pick.teamName, [])
    teamMap.get(pick.teamName)!.push(pick.playerName)
  }
  const teams: Team[] = Array.from(teamMap.entries()).map(([name, players]) => ({ name, players }))
  return { teams, pickOrder: picks.map(p => p.playerName) }
}

export function readTourney(): Tourney { return readJson('tourney.json', DEFAULT_TOURNEY) }
export function saveTourney(t: Tourney): void { writeJson('tourney.json', t) }

export function readSignups(): Signups { return readJson('signups.json', []) }
export function saveSignups(s: Signups): void { writeJson('signups.json', s) }

export function readDraft(): Draft { return readJson('draft.json', DEFAULT_DRAFT) }
export function saveDraft(d: Draft): void { writeJson('draft.json', d) }

export function readSync(): Sync { return { ...DEFAULT_SYNC, ...readJson('sync.json', DEFAULT_SYNC) } }
export function saveSync(s: Sync): void { writeJson('sync.json', s) }

export function readConfig(): AppConfig { return { ...DEFAULT_CONFIG, ...readJson('config.json', DEFAULT_CONFIG) } }
export function saveConfig(c: AppConfig): void { writeJson('config.json', c) }

export function readDraftSession(): DraftSession { return readJson('draft-session.json', DEFAULT_DRAFT_SESSION) }
export function saveDraftSession(s: DraftSession): void { writeJson('draft-session.json', s) }

// Not in TOURNAMENT_DATA_FILES: manual ranks survive a tournament reset.
export function readRanks(): Ranks { return readJson('ranks.json', {}) }
export function saveRanks(r: Ranks): void { writeJson('ranks.json', r) }

export function readBalances(): Balances { return readJson('balances.json', []) }
export function saveBalances(b: Balances): void { writeJson('balances.json', b) }

export function readPot(): Pot { return readJson('pot.json', DEFAULT_POT) }
export function savePot(p: Pot): void { writeJson('pot.json', p) }

const TOURNAMENT_DATA_FILES = ['tourney.json', 'signups.json', 'draft.json', 'draft-session.json', 'sync.json', 'balances.json', 'pot.json']

export function clearTournamentData(): void {
  for (const name of TOURNAMENT_DATA_FILES) {
    const p = filePath(name)
    if (fs.existsSync(p)) fs.rmSync(p)
  }
}
