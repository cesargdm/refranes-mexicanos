import { useEffect, useSyncExternalStore } from 'react'
import * as Notifications from 'expo-notifications'
import { useRouter } from 'expo-router'
import { createMMKV } from 'react-native-mmkv'

import { dailyRefran } from '@refranes/data'

const KEY = 'enabled'
const HOUR = 9
const CHANNEL = 'refran-diario'
const DAYS_AHEAD = 60 // iOS keeps at most 64 pending notifications

const storage = createMMKV({ id: 'refranes-daily-reminder' })

function isEnabled() {
  return storage.getBoolean(KEY) ?? false
}

function subscribe(callback: () => void) {
  const listener = storage.addOnValueChangedListener(callback)
  return () => listener.remove()
}

export function useReminderEnabled() {
  return useSyncExternalStore(subscribe, isEnabled)
}

async function schedule() {
  const now = new Date()
  for (let i = 0; i < DAYS_AHEAD; i++) {
    const date = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + i,
      HOUR,
    )
    if (date <= now) continue
    const refran = dailyRefran(date)
    // A stable identifier per slot replaces the old one instead of duplicating.
    await Notifications.scheduleNotificationAsync({
      identifier: `refran-${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`,
      content: { body: refran.refran, data: { id: refran.id } },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date,
        channelId: CHANNEL,
      },
    })
    if (!isEnabled()) {
      await Notifications.cancelAllScheduledNotificationsAsync()
      return
    }
  }
}

/** Resolves to false when the person has denied notifications. */
export async function setReminder(enabled: boolean): Promise<boolean> {
  if (!enabled) {
    storage.set(KEY, false)
    await Notifications.cancelAllScheduledNotificationsAsync()
    return true
  }
  // Android 13+ shows no permission prompt until a channel exists; no-op on iOS.
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: 'Refrán diario',
    importance: Notifications.AndroidImportance.DEFAULT,
  })
  const { granted } = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowSound: true },
  })
  if (!granted) return false
  storage.set(KEY, true)
  await schedule()
  return true
}

/** Tops up the pending notifications on launch and opens the tapped saying. */
export function useDailyReminder() {
  const router = useRouter()
  const response = Notifications.useLastNotificationResponse()

  useEffect(() => {
    if (isEnabled()) schedule().catch(console.warn)
  }, [])

  useEffect(() => {
    const id = response?.notification.request.content.data?.id
    if (typeof id !== 'string') return
    Notifications.clearLastNotificationResponse()
    router.navigate({ pathname: '/', params: { id } })
  }, [response, router])
}
