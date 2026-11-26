import { Modal, StyleSheet, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { Pressable } from '../lib/Press'
import { useStore } from '../store/useStore'
import { useTheme } from '../screens/ProfileScreen'
import { CHAPTERS, chapterStatus, nextPlayable } from '../lib/unlocks'

const STATUS = {
  done: { label: 'Feita', icon: 'checkmark-circle' },
  current: { label: 'Agora', icon: 'play-circle' },
  locked: { label: 'Bloqueada', icon: 'lock-closed' },
}

function firstName(account) {
  return String(account?.name || '').trim().split(/\s+/)[0]
}

function Step({ chapter, status, t }) {
  const c = t.c
  const info = STATUS[status] || STATUS.locked
  const active = status === 'current'
  const done = status === 'done'
  const bg = done ? c.successSoft : active ? c.orangeSoft : c.bgDeep
  const ink = done ? c.successInk : active ? c.orangeInk : c.muted
  const line = done ? c.successLine : active ? c.orangeLine : c.line
  return (
    <View
      accessible
      accessibilityLabel={`Fase ${chapter.num}, ${chapter.short}: ${info.label.toLowerCase()}`}
      style={[styles.step, { backgroundColor: bg, borderColor: line, borderWidth: t.bw }]}
    >
      <Ionicons name={info.icon} size={t.fs(20)} color={ink} />
      <Text style={[styles.stepNum, { color: ink, fontSize: t.fs(11) }]}>FASE {chapter.num}</Text>
      <Text numberOfLines={1} style={[styles.stepName, { color: ink, fontSize: t.fs(12) }]}>
        {chapter.short}
      </Text>
      <Text style={[styles.stepStatus, { color: ink, fontSize: t.fs(11) }]}>{info.label}</Text>
    </View>
  )
}

export default function ExitDialog({ visible, onStay, onExit }) {
  const t = useTheme()
  const c = t.c
  const account = useStore((s) => s.account)
  const progress = useStore((s) => s.progress)
  const name = firstName(account)
  const next = nextPlayable(progress || {})
  const nextText = next
    ? `${String(next.id).startsWith('fase') ? `Fase ${next.num} · ` : ''}${next.title}`
    : null
  const touch = t.touch + 4

  return (
    <Modal
      visible={!!visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onStay}
    >
      <View style={styles.overlay} accessibilityViewIsModal>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onStay}
          accessibilityRole="button"
          accessibilityLabel="Continuar no app"
        />
        <View style={styles.wrap}>
          <View style={[styles.shadow, { backgroundColor: c.ink }]} />
          <View style={[styles.card, { backgroundColor: c.card, borderColor: c.ink, borderWidth: t.bw }]}>
            <View style={styles.head}>
              <View style={[styles.badge, { backgroundColor: c.orangeSoft, borderColor: c.orangeLine, borderWidth: t.bw }]}>
                <Ionicons name="hand-left" size={t.fs(28)} color={c.orangeInk} />
              </View>
              <View style={styles.headText}>
                <Text style={[styles.kicker, { color: c.muted, fontSize: t.fs(11) }]}>PAUSA</Text>
                <Text accessibilityRole="header" style={[styles.title, { color: c.ink, fontSize: t.fs(24) }]}>
                  {name ? `Já vai, ${name}?` : 'Já vai?'}
                </Text>
              </View>
            </View>

            <Text style={[styles.body, { color: c.inkSoft, fontSize: t.fs(16), lineHeight: t.fs(23) }]}>
              Seu progresso fica guardado. Quando voltar, é só continuar de onde parou.
            </Text>

            <Text style={[styles.section, { color: c.muted, fontSize: t.fs(11) }]}>SEU CAMINHO</Text>
            <View style={styles.steps}>
              {CHAPTERS.map((ch) => (
                <Step key={ch.id} chapter={ch} status={chapterStatus(ch.id, progress || {})} t={t} />
              ))}
            </View>

            {nextText ? (
              <View
                accessible
                accessibilityLabel={`Próxima parada: ${nextText}`}
                style={[styles.next, { backgroundColor: c.orangeSoft, borderColor: c.orangeLine, borderWidth: t.bw }]}
              >
                <Ionicons name="flag" size={t.fs(20)} color={c.orangeInk} />
                <View style={styles.nextText}>
                  <Text style={[styles.nextLabel, { color: c.orangeInk, fontSize: t.fs(11) }]}>PRÓXIMA PARADA</Text>
                  <Text style={[styles.nextTitle, { color: c.ink, fontSize: t.fs(15) }]}>{nextText}</Text>
                </View>
              </View>
            ) : null}

            <Pressable
              onPress={onStay}
              accessibilityRole="button"
              accessibilityLabel="Continuar estudando"
              style={[styles.primary, { minHeight: touch, backgroundColor: c.primary, borderColor: c.ink, borderWidth: t.bw }]}
            >
              <Ionicons name="book" size={t.fs(20)} color={c.onPrimary} />
              <Text style={[styles.primaryText, { color: c.onPrimary, fontSize: t.fs(16) }]}>Continuar estudando</Text>
            </Pressable>

            <Pressable
              onPress={onExit}
              accessibilityRole="button"
              accessibilityLabel="Sair do app"
              style={[styles.secondary, { minHeight: touch, borderColor: c.line, borderWidth: t.bw }]}
            >
              <Ionicons name="exit-outline" size={t.fs(20)} color={c.inkSoft} />
              <Text style={[styles.secondaryText, { color: c.inkSoft, fontSize: t.fs(15) }]}>Sair do app</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(8, 16, 18, 0.72)', justifyContent: 'center', padding: 20 },
  wrap: { paddingBottom: 6 },
  shadow: { position: 'absolute', left: 0, right: 0, top: 6, bottom: 0, borderRadius: 22 },
  card: { borderRadius: 22, padding: 20 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  badge: { width: 56, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  headText: { flex: 1 },
  kicker: { fontWeight: '900', letterSpacing: 1.4 },
  title: { fontWeight: '900', marginTop: 2 },
  body: { fontWeight: '600', marginTop: 14 },
  section: { fontWeight: '900', letterSpacing: 1.2, marginTop: 18, marginBottom: 8 },
  steps: { flexDirection: 'row', gap: 8 },
  step: { flex: 1, alignItems: 'center', borderRadius: 14, paddingVertical: 10, paddingHorizontal: 4, gap: 2 },
  stepNum: { fontWeight: '900', letterSpacing: 0.6, marginTop: 2 },
  stepName: { fontWeight: '800' },
  stepStatus: { fontWeight: '700', marginTop: 2 },
  next: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 14, padding: 12, marginTop: 12 },
  nextText: { flex: 1 },
  nextLabel: { fontWeight: '900', letterSpacing: 1 },
  nextTitle: { fontWeight: '800', marginTop: 2 },
  primary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, borderRadius: 16, marginTop: 20 },
  primaryText: { fontWeight: '900' },
  secondary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, borderRadius: 16, marginTop: 10 },
  secondaryText: { fontWeight: '800' },
})
