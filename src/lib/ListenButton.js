import { useEffect, useRef, useState } from 'react'
import { AccessibilityInfo } from 'react-native'
import { View, Text, Pressable, Ionicons } from './themedRN'
import { C } from './colors'
import { PX, PixelBox } from './pixel'
import { buildMissionNarration, speak, stopSpeech, speechAvailable } from './speech'
import { useTheme } from '../screens/ProfileScreen'

export default function ListenButton({ text, mission, phase, missionNumber, totalMissions, focusMode = false, style }) {
  const t = useTheme()
  const [on, setOn] = useState(false)
  const manualOverrideRef = useRef(false)
  const narration = mission
    ? buildMissionNarration({ phase, missionNumber, totalMissions, mission, focusMode })
    : text

  useEffect(() => {
    let alive = true
    let autoStarted = false
    let startTimer = null
    manualOverrideRef.current = false

    const stopForScreenReader = (enabled) => {
      if (enabled && alive && autoStarted) {
        stopSpeech()
        autoStarted = false
        setOn(false)
      }
    }

    const subscription = AccessibilityInfo.addEventListener?.('screenReaderChanged', stopForScreenReader)

    async function startAutomatically() {
      if (!t.read || !speechAvailable || !narration || t.systemScreenReader) return

      let screenReaderEnabled = !!t.systemScreenReader
      try {
        if (AccessibilityInfo.isScreenReaderEnabled) {
          screenReaderEnabled = !!(await AccessibilityInfo.isScreenReaderEnabled())
        }
      } catch (_) {}

      if (!alive || screenReaderEnabled) return

      startTimer = setTimeout(() => {
        if (!alive || manualOverrideRef.current) return
        autoStarted = speak(narration, () => {
          autoStarted = false
          if (alive) setOn(false)
        })
        setOn(autoStarted)
      }, 500)
    }

    setOn(false)
    startAutomatically()

    return () => {
      alive = false
      if (startTimer) clearTimeout(startTimer)
      subscription?.remove?.()
      stopSpeech()
      autoStarted = false
    }
  }, [narration, t.read, t.systemScreenReader])

  if (!speechAvailable) return null

  const toggle = () => {
    if (on) {
      stopSpeech()
      setOn(false)
    } else {
      manualOverrideRef.current = true
      const started = speak(narration, () => setOn(false))
      setOn(started)
    }
  }

  const label = on ? 'Parar leitura' : 'Ouvir a missão completa'
  return (
    <Pressable
      onPress={toggle}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint="Lê o título, o diálogo, o objetivo, os objetivos e as orientações da atividade."
      accessibilityState={{ selected: on }}
      style={[{ alignSelf: 'flex-start' }, style]}
    >
      {({ pressed }) => (
        <PixelBox fill={on ? C.primary : C.card} edge={on ? C.primaryDark : C.line} shadow={on ? C.primaryDark : C.line} pad={PX} pressed={pressed}>
          <View style={{ minHeight: t.touch - 12, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10 }}>
            <Ionicons name={on ? 'stop-circle' : 'volume-high'} size={t.fs(18)} color={on ? C.onPrimary : C.inkSoft} />
            <Text style={{ color: on ? C.onPrimary : C.inkSoft, fontWeight: '900', fontSize: 13, letterSpacing: 0.6 }}>{on ? 'PARAR' : 'OUVIR'}</Text>
          </View>
        </PixelBox>
      )}
    </Pressable>
  )
}
