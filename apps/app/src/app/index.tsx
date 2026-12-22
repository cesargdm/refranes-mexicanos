import { useEffect } from 'react'
import { useIsFocused, useLocalSearchParams, useRouter } from 'expo-router'
import { View } from 'react-native'

import { BannerStage } from '@/components/BannerStage'
import { useRefranDeck } from '@/hooks/useRefranDeck'

export default function RefranesScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  const deck = useRefranDeck(id)
  const focused = useIsFocused()
  const router = useRouter()

  // Clear the param once used so tapping the same widget again still jumps.
  useEffect(() => {
    if (id) router.setParams({ id: undefined })
  }, [id, router])

  // Keep the deck state alive across tab switches, but don't run the Skia
  // canvases / sway animation while another tab is in front.
  if (!focused) return <View style={{ flex: 1, backgroundColor: '#FFF7F0' }} />

  return <BannerStage deck={deck} />
}
