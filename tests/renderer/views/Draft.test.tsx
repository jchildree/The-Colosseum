import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { Draft } from '../../../src/renderer/views/Draft'
import { DEFAULT_TOURNEY, DEFAULT_DRAFT, DEFAULT_DRAFT_SESSION } from '../../../src/shared/types'

const signups = ['Al', 'Bo', 'Cy'].map(name => ({ name, discordHandle: '', submittedAt: '2026-01-01T00:00:00Z' }))

describe('Draft category mode with a tier list', () => {
  it('sorts pasted tiers into categories and subs in a leftover player', async () => {
    const api = {
      getSignups: vi.fn().mockResolvedValue(signups),
      getDraft: vi.fn().mockResolvedValue({ ...DEFAULT_DRAFT, teams: [{ name: 'Team 1', players: ['Al'] }] }),
      getTourney: vi.fn().mockResolvedValue({ ...DEFAULT_TOURNEY, teamSize: 2, draftStyle: 'category' }),
      getDraftSession: vi.fn().mockResolvedValue({ ...DEFAULT_DRAFT_SESSION, categories: { Al: 'A', Bo: 'A', Cy: 'B' } }),
      getRanks: vi.fn().mockResolvedValue({}),
      saveRanks: vi.fn().mockResolvedValue(undefined),
      saveDraft: vi.fn().mockResolvedValue(undefined),
      saveDraftSession: vi.fn().mockResolvedValue(undefined),
    }
    Object.assign(window, { api })
    render(<Draft />)

    fireEvent.change(await screen.findByPlaceholderText(/PlayerOne/), { target: { value: 'Al S\nBo A' } })
    fireEvent.change(screen.getByLabelText('Rank for Cy'), { target: { value: 'C' } })
    expect(api.saveRanks).toHaveBeenLastCalledWith({ cy: { tier: 'C' } })

    fireEvent.change(screen.getByLabelText(/Who is leaving/), { target: { value: 'Al' } })
    fireEvent.click(screen.getByRole('button', { name: 'Sub in Bo for Al' }))
    expect(api.saveDraft).toHaveBeenLastCalledWith([{ playerName: 'Bo', teamName: 'Team 1', pickNumber: 1 }])
    expect(api.saveDraftSession).toHaveBeenLastCalledWith(expect.objectContaining({ dropped: ['Al'] }))
  })
})
