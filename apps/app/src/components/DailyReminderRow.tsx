import { Alert, Linking, Switch, Text, View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { setReminder, useReminderEnabled } from '@/state/dailyReminder'
import { flagPalette } from '@/theme/unistyles'

export function DailyReminderRow() {
  const enabled = useReminderEnabled()

  const onChange = async (next: boolean) => {
    if (await setReminder(next)) return
    Alert.alert('Activa las notificaciones en Ajustes', undefined, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Abrir Ajustes', onPress: () => Linking.openSettings() },
    ])
  }

  return (
    <View style={styles.row}>
      <Text style={styles.label}>Refrán diario, 9:00 a.m.</Text>
      <Switch
        accessibilityLabel="Refrán diario, 9:00 a.m."
        value={enabled}
        onValueChange={onChange}
        trackColor={{ true: flagPalette[0] }}
      />
    </View>
  )
}

const styles = StyleSheet.create((theme) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.card,
    paddingVertical: theme.space(3),
    paddingHorizontal: theme.space(4),
  },
  label: {
    color: theme.colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
}))
