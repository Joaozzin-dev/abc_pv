
import { useMemo } from 'react'
import { View, Text, Pressable } from '../lib/themedRN'
import { C } from '../lib/colors'
import { useStore } from '../store/useStore'
import { getActivity } from './registry'

export default function ActivityScreen({ onClose, activityId: propId }) {
  const storeId = useStore((s) => s.activityId)
  const setActivityId = useStore((s) => s.setActivityId)
  const setScreen = useStore((s) => s.setScreen)

  const id = propId || storeId
  const meta = useMemo(() => getActivity(id), [id])

  function close() {
    if (setActivityId) setActivityId(null)
    if (onClose) onClose()
    else if (setScreen) setScreen('jornada')
  }

  if (!meta || !meta.Component) {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, padding: 24, justifyContent: 'center' }}>
        <Text style={{ color: C.ink, fontWeight: '800', fontSize: 16, marginBottom: 12 }}>
          Atividade não encontrada{id ? `: ${id}` : ''}.
        </Text>
        <Pressable onPress={close} accessibilityRole="button" accessibilityLabel="Voltar">
          <Text style={{ color: C.primary, fontWeight: '900' }}>Voltar à Jornada</Text>
        </Pressable>
      </View>
    )
  }

  const Comp = meta.Component
  return <Comp onClose={close} />
}
