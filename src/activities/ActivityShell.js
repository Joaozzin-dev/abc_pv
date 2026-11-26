
import { Platform, KeyboardAvoidingView, AccessibilityInfo } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { View, Text, Pressable, ScrollView, Ionicons } from '../lib/themedRN'
import { C } from '../lib/colors'
import { PixelBar, Checker } from '../lib/pixel'

export function announce(msg) {
  try {
    AccessibilityInfo.announceForAccessibility?.(msg)
  } catch (_) {}
}

export default function ActivityShell({
  title,
  subtitle,
  progressPct = 0,
  onClose,
  children,
  footer,
}) {
  const insets = useSafeAreaInsets()
  return (
    <KeyboardAvoidingView
      style={{ flex: 1, paddingTop: insets.top, backgroundColor: C.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 8,
          paddingVertical: 8,
          gap: 8,
        }}
      >
        <Pressable
          onPress={onClose}
          style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}
          accessibilityRole="button"
          accessibilityLabel="Fechar atividade"
        >
          <Ionicons name="close" size={24} color={C.muted} />
        </Pressable>
        <View style={{ flex: 1 }} accessible accessibilityLabel={title || 'Atividade'}>
          <PixelBar pct={Math.min(1, Math.max(0, progressPct))} color={C.primary} />
        </View>
        <View style={{ width: 40 }} />
      </View>
      <Checker tint={C.primary} n={26} h={8} />

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: 28 + insets.bottom }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {title ? (
          <Text
            accessibilityRole="header"
            style={{ color: C.ink, fontWeight: '900', fontSize: 18, marginTop: 10 }}
          >
            {title}
          </Text>
        ) : null}
        {subtitle ? (
          <Text style={{ color: C.muted, fontWeight: '700', fontSize: 12, marginTop: 4, marginBottom: 8 }}>
            {subtitle}
          </Text>
        ) : null}
        {children}
        {footer}
      </ScrollView>
    </KeyboardAvoidingView>
  )
}
