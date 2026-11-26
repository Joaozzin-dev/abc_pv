
import { View, Text } from '../../lib/themedRN'
import { C } from '../../lib/colors'
import { getCharacter } from '../characters'

export default function CharacterSpeech({ characterId = 'tonho', text, accessibilityLabel }) {
  const char = getCharacter(characterId)
  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={accessibilityLabel || `${char.name}. ${text}`}
      style={{
        backgroundColor: char.soft,
        borderRadius: 16,
        padding: 14,
        borderWidth: 2,
        borderColor: C.line,
        marginBottom: 12,
      }}
    >
      <Text style={{ color: char.accentText, fontWeight: '900', fontSize: 11, letterSpacing: 0.6, marginBottom: 6 }}>
        {char.name.toUpperCase()}
      </Text>
      <Text style={{ color: C.ink, fontWeight: '600', fontSize: 15, lineHeight: 22 }}>{text}</Text>
    </View>
  )
}
