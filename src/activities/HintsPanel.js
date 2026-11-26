import { View, Text } from '../lib/themedRN'
import { C } from '../lib/colors'
import { PixelBox, PX } from '../lib/pixel'
import { ChunkyButton, SectionLabel } from './ui'


export default function HintsPanel({ hints = [], visibleUpTo = 0, onRevealNext, canReveal }) {
  if (!hints.length) return null
  const shown = hints.filter((h) => h.level <= visibleUpTo)
  return (
    <View style={{ marginTop: 16 }}>
      <SectionLabel>DICAS</SectionLabel>
      <Text style={{ color: C.muted, fontSize: 12, lineHeight: 18, marginBottom: 8, fontWeight: '600' }}>
        Dicas orientadoras não revelam a resposta. A última pode ser quase reveladora — o acerto só depois dela não conta
        como evidência autônoma.
      </Text>
      {shown.map((h) => (
        <PixelBox key={h.level} fill={C.card} edge={C.line} shadow={C.line} pad={12} style={{ marginBottom: 8 }}>
          <Text style={{ color: C.primary, fontWeight: '900', fontSize: 11, letterSpacing: 0.8, marginBottom: 4 }}>
            DICA {h.level} · {h.kind === 'orientadora' ? 'ORIENTADORA' : 'QUASE REVELADORA'}
          </Text>
          <Text style={{ color: C.ink, fontSize: 14, lineHeight: 20, fontWeight: '600' }}>{h.text}</Text>
        </PixelBox>
      ))}
      {canReveal && visibleUpTo < hints.length ? (
        <ChunkyButton
          label={visibleUpTo === 0 ? 'Mostrar dica' : 'Próxima dica'}
          tone="ghost"
          onPress={onRevealNext}
          accessibilityLabel={visibleUpTo === 0 ? 'Mostrar primeira dica' : 'Mostrar próxima dica'}
        />
      ) : null}
    </View>
  )
}
