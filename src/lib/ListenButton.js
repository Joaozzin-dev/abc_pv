/**
 * Botão "OUVIR": lê a missão em voz alta. Com "Ler missões em voz alta" ligado no Perfil,
 * começa sozinho ao abrir a missão (exceto se um leitor de tela do aparelho estiver ativo,
 * para não falar por cima do TalkBack/VoiceOver).
 */
import { useEffect, useState } from 'react'
import { AccessibilityInfo } from 'react-native'
import { View, Text, Pressable, Ionicons } from './themedRN'
import { C } from './colors'
import { PX, PixelBox } from './pixel'
import { speak, stopSpeech, speechAvailable } from './speech'
import { useTheme } from '../screens/ProfileScreen'

export default function ListenButton({ text, style }) {
  const t = useTheme()
  const [on, setOn] = useState(false)

  // lê sozinho ao abrir (se o usuário ligou) e para ao sair da missão
  useEffect(() => {
    let alive = true
    if (t.read && speechAvailable) {
      AccessibilityInfo.isScreenReaderEnabled?.()
        .then((sr) => {
          if (alive && !sr) setOn(speak(text, () => alive && setOn(false)))
        })
        .catch(() => {})
    }
    return () => {
      alive = false
      stopSpeech()
    }
  }, [text])

  if (!speechAvailable) return null
  const toggle = () => {
    if (on) {
      stopSpeech()
      setOn(false)
    } else setOn(speak(text, () => setOn(false)))
  }
  const label = on ? 'Parar leitura' : 'Ouvir a missão'
  return (
    <Pressable onPress={toggle} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: on }} style={[{ alignSelf: 'flex-start' }, style]}>
      {({ pressed }) => (
        <PixelBox fill={on ? C.primary : C.card} edge={on ? C.primaryDark : C.line} shadow={on ? C.primaryDark : C.line} pad={PX} pressed={pressed}>
          <View style={{ minHeight: t.touch - 12, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10 }}>
            <Ionicons name={on ? 'stop-circle' : 'volume-high'} size={t.fs(18)} color={on ? C.onPrimary : C.inkSoft} />
            <Text style={{ color: on ? C.onPrimary : C.inkSoft, fontWeight: '900', fontSize: t.fs(13), letterSpacing: 0.6 }}>{on ? 'PARAR' : 'OUVIR'}</Text>
          </View>
        </PixelBox>
      )}
    </Pressable>
  )
}
