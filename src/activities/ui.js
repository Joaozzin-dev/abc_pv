
import { Platform } from 'react-native'
import { View, Text, Pressable, Ionicons } from '../lib/themedRN'
import { C } from '../lib/colors'
import { PX, PixelBox } from '../lib/pixel'

export const MONO = Platform.OS === 'ios' ? 'Menlo' : 'monospace'

export function ChunkyButton({ label, onPress, tone = 'green', icon, style, disabled, accessibilityLabel }) {
  const tones = {
    green: { face: C.primary, base: C.primaryDark, text: C.onPrimary },
    violet: { face: C.violet, base: C.violetDark || C.violet, text: C.white || C.onPrimary },
    orange: { face: C.orange, base: C.orangeDark || C.orange, text: C.white || C.onPrimary },
    ghost: { face: C.card, base: C.line, text: C.ink },
  }
  const k = tones[tone] || tones.green
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || label}
      accessibilityState={{ disabled: !!disabled }}
      style={[{ opacity: disabled ? 0.5 : 1, marginTop: 8 }, style]}
    >
      {({ pressed }) => (
        <PixelBox fill={k.face} edge={k.base} shadow={k.base} pad={PX} pressed={pressed}>
          <View
            style={{
              minHeight: 48,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              paddingHorizontal: 8,
            }}
          >
            {icon ? <Ionicons name={icon} size={20} color={k.text} /> : null}
            <Text style={{ color: k.text, fontWeight: '900', fontSize: 15, letterSpacing: 0.6, textAlign: 'center' }}>
              {label}
            </Text>
          </View>
        </PixelBox>
      )}
    </Pressable>
  )
}

export function Msg({ tone = 'red', text }) {
  if (!text) return null
  const map = {
    red: { bg: C.errorSoft || '#fde8e8', bd: C.errorLine || C.error || '#c44', fg: C.errorInk || C.errorDark || '#8b1a1a', icon: 'close-circle' },
    green: { bg: C.successSoft || '#e5f6ee', bd: C.successLine || C.success, fg: C.successInk || C.successDark || C.success, icon: 'checkmark-circle' },
    orange: { bg: C.orangeSoft || '#fff4e5', bd: C.orangeLine || C.orange, fg: C.orangeInk || C.orangeDark || C.orange, icon: 'information-circle' },
  }
  const t = map[tone] || map.red
  return (
    <PixelBox fill={t.bg} edge={t.bd} shadow={t.bd} pad={12} style={{ marginTop: 12 }}>
      <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
        <Ionicons name={t.icon} size={20} color={t.fg} />
        <Text style={{ flex: 1, color: t.fg, fontWeight: '700', fontSize: 13, lineHeight: 19 }}>{text}</Text>
      </View>
    </PixelBox>
  )
}

export function CodeCard({ title = 'programa.abc', children, style }) {
  return (
    <View
      style={[
        {
          backgroundColor: C.code || C.banner,
          borderRadius: 0,
          overflow: 'hidden',
          borderWidth: 2,
          borderColor: C.codeEdge || C.bannerEdge || C.ink,
          borderBottomWidth: 5,
          borderBottomColor: C.codeEdge || C.bannerEdge || C.ink,
        },
        style,
      ]}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: 14,
          paddingVertical: 10,
          borderWidth: 2,
          borderColor: C.codeLine || C.line,
          borderBottomWidth: 1,
          borderBottomColor: C.codeLine || C.line,
        }}
      >
        <View style={{ flexDirection: 'row', gap: 6 }}>
          <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: C.error }} />
          <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: C.orange }} />
          <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: C.success }} />
        </View>
        <Text style={{ color: C.synNumber || C.muted, fontFamily: MONO, fontSize: 12, fontWeight: '700' }}>{title}</Text>
        <View style={{ width: 40 }} />
      </View>
      {children}
    </View>
  )
}

export function SectionLabel({ children }) {
  return (
    <Text
      style={{
        color: C.muted,
        fontWeight: '900',
        fontSize: 11,
        letterSpacing: 1.2,
        marginBottom: 8,
        marginTop: 4,
      }}
    >
      {children}
    </Text>
  )
}

export function PromptText({ children }) {
  return (
    <Text style={{ color: C.inkSoft || C.ink, fontSize: 14, lineHeight: 21, fontWeight: '600', marginBottom: 12 }}>
      {children}
    </Text>
  )
}
