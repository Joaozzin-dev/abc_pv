
import { View, Text, Ionicons } from '../../lib/themedRN'
import { C } from '../../lib/colors'
import { PixelBox } from '../../lib/pixel'

export default function FeedbackCard({ ok, message, why, usedRevealHint, profileLabel = 'Seu companheiro' }) {
  const tone = ok
    ? { fill: C.successSoft, edge: C.success, ink: C.successInk || C.successDark, icon: 'checkmark-circle', title: 'Correto' }
    : { fill: C.errorSoft, edge: C.error, ink: C.errorInk || C.errorDark, icon: 'close-circle', title: 'Ainda não' }

  const spoken = [tone.title + '.', message, why].filter(Boolean).join(' ')

  return (
    <PixelBox fill={tone.fill} edge={tone.edge} shadow={tone.edge} pad={14} style={{ marginTop: 12 }}>
      <View accessible accessibilityRole="alert" accessibilityLiveRegion="polite" accessibilityLabel={spoken}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Ionicons name={tone.icon} size={22} color={tone.ink} />
          <Text style={{ color: tone.ink, fontWeight: '900', fontSize: 16 }}>{tone.title}</Text>
        </View>
        <Text style={{ color: C.ink, fontWeight: '700', fontSize: 15, lineHeight: 22, marginTop: 6 }}>{message}</Text>
        {why ? (
          <Text style={{ color: C.inkSoft, fontWeight: '600', fontSize: 14, lineHeight: 20, marginTop: 8 }}>{why}</Text>
        ) : null}
        {!ok ? (
          <Text style={{ color: C.muted, fontWeight: '600', fontSize: 13, lineHeight: 19, marginTop: 8 }}>
            Seguimos em frente. {profileLabel} guarda isso para uma revisão curta no final, se precisar.
          </Text>
        ) : null}
        {usedRevealHint ? (
          <Text style={{ color: C.muted, fontWeight: '700', fontSize: 12, lineHeight: 18, marginTop: 8 }}>
            Acerto após dica reveladora — não conta como estrela de autonomia.
          </Text>
        ) : null}
      </View>
    </PixelBox>
  )
}
