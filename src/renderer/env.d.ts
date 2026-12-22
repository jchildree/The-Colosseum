/// <reference types="vite/client" />
import type { Tourney, Signups, Draft, DraftPick, Sync, CredentialService, DraftSession, Ranks, ChallongeMatch, ChallongeParticipant, Appearance, ThemeId, Player, Balances, Pot } from '../shared/types'

declare global {
  interface Window {
    api: {
      getTourney: () => Promise<Tourney>
      saveTourney: (config: Tourney) => Promise<void>
      getSignups: () => Promise<Signups>
      saveSignups: (signups: Player[]) => Promise<void>
      fetchSignups: () => Promise<Signups>
      getBalances: () => Promise<Balances>
      saveBalances: (balances: Balances) => Promise<void>
      getPot: () => Promise<Pot>
      savePot: (pot: Pot) => Promise<void>
      getDraft: () => Promise<Draft>
      saveDraft: (picks: DraftPick[]) => Promise<void>
      getSync: () => Promise<Sync>
      updateGoogleForm: () => Promise<void>
      pushToChallonge: () => Promise<void>
      startTournament: () => Promise<void>
      getCredential: (service: CredentialService) => Promise<string | null>
      saveCredential: (service: CredentialService, value: string) => Promise<void>
      checkOnboarding: () => Promise<import('../shared/types').OnboardingStatus>
      beginGoogleOAuth: () => Promise<void>
      beginChallongeOAuth: () => Promise<void>
      setGoogleFormId: (formId: string) => Promise<void>
      clearTournament: () => Promise<void>
      getDraftSession: () => Promise<DraftSession>
      saveDraftSession: (s: DraftSession) => Promise<void>
      getRanks: () => Promise<Ranks>
      saveRanks: (r: Ranks) => Promise<void>
      openExternal: (url: string) => Promise<void>
      disconnectGoogle: () => Promise<void>
      disconnectChallonge: () => Promise<void>
      getMatches: () => Promise<{ matches: ChallongeMatch[]; participants: ChallongeParticipant[] }>
      updateMatch: (matchId: string, scoresCsv: string, winnerId: string) => Promise<void>
      getAppearance: () => Promise<Appearance>
      setTheme: (theme: ThemeId) => Promise<void>
      chooseBackground: () => Promise<string | null>
      removeBackground: () => Promise<void>
      setBackgroundOpacity: (value: number) => Promise<void>
    }
  }
}
