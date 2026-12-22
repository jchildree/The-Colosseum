import { useState } from 'react'
import { CARD, EYEBROW, LABEL, PRIMARY_BUTTON, GHOST_BUTTON, disabledIf } from './ui'
import { rankKey, parseEightsFile, type Rank, type SourceEntry } from '../utils/tiers'
import { parseTierSheet } from '../utils/tierSheet'
import { TIERS, type Player, type Ranks, type Tier } from '../../shared/types'

interface TierListProps {
  players: Player[]
  source: SourceEntry[]
  ranks: Record<string, Rank>
  saved: Ranks
  paste: string
  canSort: boolean
  hasFile: boolean
  onFile: (text: string) => void
  onPaste: (text: string) => void
  onRanksChange: (next: Ranks) => void
  onSort: () => void
}

export function TierList({ players, source, ranks, saved, paste, canSort, hasFile, onFile, onPaste, onRanksChange, onSort }: TierListProps): JSX.Element {
  const [fileError, setFileError] = useState('')
  const rows = [...TIERS, undefined]
  const sortable = canSort && Object.keys(ranks).length > 0
  const taken = new Set(players.flatMap(p => [p.name, p.discordHandle.replace(/^@/, ''), saved[rankKey(p)]?.alias ?? '']).map(s => s.toLowerCase()))
  const unmatched = [...new Map(source.map(e => [e.name, e])).values()].filter(
    e => !taken.has(e.name.toLowerCase()) && !(e.handle && taken.has(e.handle.toLowerCase())),
  )

  async function importFile(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0]
    input.value = '' // so choosing the same file again re-imports it
    if (!file) return
    // Excel sheets are converted to the 8s export shape, so both are saved the same way.
    const text = /\.xlsx$/i.test(file.name) ? await parseTierSheet(await file.arrayBuffer()) : await file.text()
    const valid = text !== null && parseEightsFile(text) !== null
    setFileError(valid ? '' : `${file.name} is not an 8s tier export or an Excel tier sheet.`)
    if (valid) onFile(text)
  }

  function choose(player: Player, value: string): void {
    const key = rankKey(player)
    const next = { ...saved }
    if (value === 'clear') delete next[key]
    else if (value.startsWith('link:')) next[key] = { alias: value.slice(5) }
    else next[key] = { ...next[key], tier: value as Tier }
    onRanksChange(next)
  }

  return (
    <div style={{ ...CARD, display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
      <p style={EYEBROW}>Tier list</p>
      <label style={{ ...LABEL, display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
        Paste from Excel or a webpage: one player per line, name then tier (S-D, F, Banga) or rating.
        <textarea
          rows={5}
          value={paste}
          onChange={e => onPaste(e.target.value)}
          placeholder={'PlayerOne\tS\nPlayerTwo\tBanga'}
          style={{
            background: 'var(--color-surface)',
            border: '1px solid var(--color-border)',
            borderRadius: '0.5rem',
            padding: '0.55rem 0.7rem',
            color: 'var(--color-text)',
            resize: 'vertical',
          }}
        />
      </label>

      <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
        <label style={LABEL}>
          Import 8s tier file or Excel sheet (.xlsx){' '}
          <input type="file" accept=".json,.xlsx,application/json" onChange={e => void importFile(e.target)} />
        </label>
        {hasFile && <button onClick={() => onFile('')} style={GHOST_BUTTON}>Remove imported file</button>}
        {fileError && <span role="alert" style={{ ...LABEL, color: 'var(--color-gold)' }}>{fileError}</span>}
      </div>

      {rows.map(tier => {
        const members = players.filter(p => ranks[p.name]?.tier === tier)
        return (
          <div key={tier ?? 'none'} style={{ display: 'flex', gap: '0.75rem', alignItems: 'baseline', flexWrap: 'wrap' }}>
            <strong style={{ width: '6rem', color: 'var(--color-gold)' }}>{tier ?? 'Unranked'}</strong>
            {members.map(p => (
              <label key={p.name} style={{ fontSize: '0.9rem', color: 'var(--color-text)' }}>
                {p.name}{ranks[p.name]?.manual ? ' (manual)' : ''}{' '}
                <select
                  aria-label={`Rank for ${p.name}`}
                  value={tier ?? ''}
                  onChange={e => choose(p, e.target.value)}
                  style={{ background: 'var(--color-surface)', color: 'var(--color-text)', border: '1px solid var(--color-border)' }}
                >
                  {!tier && <option value="">Set rank...</option>}
                  {TIERS.map(t => <option key={t} value={t}>{t}</option>)}
                  {!tier && unmatched.map(e => <option key={e.name} value={`link:${e.name}`}>Same as {e.name}</option>)}
                  {saved[rankKey(p)] && <option value="clear">Clear saved rank</option>}
                </select>
              </label>
            ))}
          </div>
        )
      })}

      <button onClick={onSort} disabled={!sortable} style={{ ...disabledIf(!sortable, PRIMARY_BUTTON), alignSelf: 'flex-start' }}>
        Sort into categories
      </button>
      {!canSort && <span style={LABEL}>Reset the draft to re-sort categories.</span>}
    </div>
  )
}
