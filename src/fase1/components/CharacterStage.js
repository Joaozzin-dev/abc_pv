
import { View, Text, Ionicons } from '../../lib/themedRN'
import { C } from '../../lib/colors'
import { motionFor } from '../coach'

export default function CharacterStage({ kind = 'ask', text, companion }) {
  const meta = motionFor(kind)
  const label = meta.label ? meta.label : 'Orientação'
  const accent = C.violetInk

  return (
    <View style={{ marginBottom: 14 }}>
      <View
        accessible
        accessibilityRole="text"
        accessibilityLabel={`${label}. ${text}`}
        style={{
          backgroundColor: C.card,
          borderRadius: 8,
          padding: 14,
          borderWidth: 2,
          borderColor: C.line,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          {meta.icon ? (
            <Ionicons name={meta.icon} size={20} color={accent} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
          ) : null}
          <Text style={{ color: accent, fontWeight: '900', fontSize: 13, letterSpacing: 0.4 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {label.toUpperCase()}
          </Text>
        </View>
        {companion?.label ? (
          <Text style={{ color: C.muted, fontWeight: '700', fontSize: 11, marginBottom: 6 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {companion.label}
          </Text>
        ) : null}
        <Text style={{ color: C.ink, fontWeight: '600', fontSize: 16, lineHeight: 24 }}>{text}</Text>
      </View>
    </View>
  )
}
