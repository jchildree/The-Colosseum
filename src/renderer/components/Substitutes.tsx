import { useState } from 'react'
import { CARD, EYEBROW, LABEL, GHOST_BUTTON } from './ui'
import { nextSub, type Rank } from '../utils/tiers'

interface SubstitutesProps {
  subs: string[]
  drafted: string[]
  categoryOf: Record<string, string>
  ranks: Record<string, Rank>
  onSubIn: (leaving: string, sub: string) => void
}

export function Substitutes({ subs, drafted, categoryOf, ranks, onSubIn }: SubstitutesProps): JSX.Element | null {
  const [leaving, setLeaving] = useState('')
  if (drafted.length === 0 || subs.length === 0) return null
  const chosen = drafted.includes(leaving) ? leaving : ''
  const next = chosen ? nextSub(subs, chosen, categoryOf) : undefined

  return (
    <div style={{ ...CARD, display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
      <p style={EYEBROW}>Substitutes</p>
      <ol style={{ margin: 0, color: 'var(--color-text)' }}>
        {subs.map(name => (
          <li key={name} style={{ fontWeight: name === next ? 700 : 400, color: name === next ? 'var(--color-gold)' : undefined }}>
            {name} - {ranks[name]?.tier ?? 'unranked'}, category {categoryOf[name]}{name === next ? ' (next up)' : ''}
          </li>
        ))}
      </ol>
      <label style={LABEL}>
        Who is leaving?{' '}
        <select
          value={chosen}
          onChange={e => setLeaving(e.target.value)}
          style={{ background: 'var(--color-surface)', color: 'var(--color-text)', border: '1px solid var(--color-border)' }}
        >
          <option value="">Choose a player...</option>
          {drafted.map(name => <option key={name} value={name}>{name}</option>)}
        </select>
      </label>
      {next && (
        <button onClick={() => { onSubIn(chosen, next); setLeaving('') }} style={{ ...GHOST_BUTTON, alignSelf: 'flex-start' }}>
          Sub in {next} for {chosen}
        </button>
      )}
    </div>
  )
}
