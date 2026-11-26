
import { View, Text, Pressable, Ionicons } from '../../lib/themedRN'
import { C } from '../../lib/colors'

export default function ProgressHeader({ progressPct = 0, onClose, hearts = null }) {
  const pct = Math.max(0, Math.min(1, progressPct))
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 8, gap: 8 }}>
      <Pressable
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="Fechar Fase 1"
        style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
      >
        <Ionicons name="close" size={24} color={C.muted} />
      </Pressable>
      <View
        style={{ flex: 1, height: 12, borderRadius: 8, backgroundColor: C.bgDeep, overflow: 'hidden' }}
        accessible
        accessibilityLabel={`Progresso da jornada ${(pct * 100).toFixed(0)} por cento`}
      >
        <View style={{ width: pct * 100 + '%', height: '100%', backgroundColor: C.phaseAccent, borderRadius: 8 }} />
      </View>
      {hearts != null ? (
        <Text style={{ color: C.phaseAccentDark, fontWeight: '800', fontSize: 13 }}>♥</Text>
      ) : null}
    </View>
  )
}
