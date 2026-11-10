import type { EmergencyCardDto } from '@jotno/shared/types/sharing'
import { useQuery } from '@tanstack/react-query'
import { api } from '~/lib/api'
import { networkFirst, readCards, saveCards } from '~/lib/offline-store'

export const ek = {
  card: (memberId: string) => ['emergency', memberId] as const,
  all: ['emergency', 'all'] as const,
}

async function keepOne(card: EmergencyCardDto): Promise<void> {
  const cards = await readCards()
  await saveCards(
    cards.some((c) => c.memberId === card.memberId)
      ? cards.map((c) => (c.memberId === card.memberId ? card : c))
      : [...cards, card],
  )
}

/** One card; offline it comes from the saved cards (01 §10: available offline). */
export const useEmergencyCard = (memberId: string) =>
  useQuery({
    queryKey: ek.card(memberId),
    queryFn: () =>
      networkFirst(
        () => api.get<EmergencyCardDto>(`/members/${memberId}/emergency`),
        keepOne,
        async () => (await readCards()).find((c) => c.memberId === memberId),
      ),
  })

/** Every family card, refreshed on each app start so all of them work offline (01 §11). */
export const useEmergencySync = () =>
  useQuery({
    queryKey: ek.all,
    queryFn: () =>
      networkFirst(
        async () => (await api.get<{ cards: EmergencyCardDto[] }>('/emergency/cards')).cards,
        saveCards,
        readCards,
      ),
    staleTime: 5 * 60_000,
  })
