import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { Draft } from '../../../src/renderer/views/Draft'
import { DEFAULT_TOURNEY, DEFAULT_DRAFT, DEFAULT_DRAFT_SESSION } from '../../../src/shared/types'

const signups = ['Al', 'Bo', 'Cy'].map(name => ({ name, discordHandle: '', submittedAt: '2026-01-01T00:00:00Z' }))

describe('Draft category mode with a tier list', () => {
  it('imports an 8s file and refuses anything else', async () => {
    const api = {
      getSignups: vi.fn().mockResolvedValue(signups),
      getDraft: vi.fn().mockResolvedValue(DEFAULT_DRAFT),
      getTourney: vi.fn().mockResolvedValue({ ...DEFAULT_TOURNEY, teamSize: 2, draftStyle: 'category' }),
      getDraftSession: vi.fn().mockResolvedValue(DEFAULT_DRAFT_SESSION),
      getRanks: vi.fn().mockResolvedValue({}),
      saveDraft: vi.fn().mockResolvedValue(undefined),
      saveDraftSession: vi.fn().mockResolvedValue(undefined),
    }
    Object.assign(window, { api })
    render(<Draft />)
    const input = await screen.findByLabelText(/Import 8s tier file/)
    const upload = (text: string) =>
      fireEvent.change(input, { target: { files: [{ name: 'x.json', text: () => Promise.resolve(text) }] } })

    upload('nonsense')
    expect((await screen.findByRole('alert')).textContent).toBe('x.json is not an 8s tier export or an Excel tier sheet.')
    expect(api.saveDraftSession).not.toHaveBeenCalled()

    upload(JSON.stringify([{ displayName: 'Al', discordUsername: null, tier: 'A', rating: 1600 }]))
    expect(await screen.findByDisplayValue('A')).toBe(screen.getByLabelText('Rank for Al'))
  })

  it('names the team that will actually receive a reverse-order category pick', async () => {
    Object.assign(window, { api: {
      getSignups: vi.fn().mockResolvedValue(signups),
      getDraft: vi.fn().mockResolvedValue(DEFAULT_DRAFT),
      getTourney: vi.fn().mockResolvedValue({ ...DEFAULT_TOURNEY, teamSize: 1, draftStyle: 'category' }),
      getDraftSession: vi.fn().mockResolvedValue({ ...DEFAULT_DRAFT_SESSION, categories: { Al: 'A' } }),
      getRanks: vi.fn().mockResolvedValue({}),
      saveDraft: vi.fn().mockResolvedValue(undefined),
    } })
    const { unmount } = render(<Draft />)
    expect(await screen.findByText('Spin to give Team 1 its category A player.')).toBeTruthy()
    unmount()

    window.api.getTourney = vi.fn().mockResolvedValue({ ...DEFAULT_TOURNEY, teamSize: 2, draftStyle: 'category' })
    window.api.getSignups = vi.fn().mockResolvedValue([...signups, { ...signups[0], name: 'Di' }])
    window.api.getDraftSession = vi.fn().mockResolvedValue({ ...DEFAULT_DRAFT_SESSION, categories: { Al: 'B' } })
    render(<Draft />)
    fireEvent.click(await screen.findByRole('button', { name: /^B 0/ }))
    expect(screen.getByText('Spin to give Team 2 its category B player.')).toBeTruthy()
  })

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
