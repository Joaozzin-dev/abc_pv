import { useEffect, useState } from 'react'
import {
  AccessibilityInfo,
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  useWindowDimensions,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { Ionicons } from '@expo/vector-icons'
import { View, Text, Pressable } from '../lib/themedRN'
import { setSetting, useSettings, useTheme } from '../screens/ProfileScreen'

const setupKey = (uid) => `accessibility-setup:v1:${uid}`

function Option({ title, description, value, onChange, colors, scale = (n) => n, disabled = false }) {
  return (
    <View style={styles.option}>
      <View style={{ flex: 1, minWidth: 0, paddingRight: 12 }}>
        <Text style={[styles.optionTitle, { color: colors.ink, fontSize: scale(14), lineHeight: scale(19) }]}>{title}</Text>
        <Text style={[styles.optionDescription, { color: colors.inkSoft, fontSize: scale(12), lineHeight: scale(17) }]}>{description}</Text>
      </View>
      <Switch
        value={!!value}
        onValueChange={onChange}
        disabled={disabled}
        trackColor={{ false: colors.line, true: colors.primary }}
        thumbColor="#FFFFFF"
        accessibilityLabel={title}
        accessibilityHint={description}
      />
    </View>
  )
}

export default function AccessibilityOnboarding({ userId }) {
  const t = useTheme()
  const settings = useSettings()
  const insets = useSafeAreaInsets()
  const { fontScale = 1 } = useWindowDimensions()
  const [visible, setVisible] = useState(false)
  const [detected, setDetected] = useState({ screenReader: false, reduceMotion: false })
  const [draft, setDraft] = useState({
    textScale: settings.textScale,
    codeScale: settings.codeScale,
    highContrast: settings.highContrast,
    bigTargets: settings.bigTargets,
    reduceMotion: settings.reduceMotion,
    focusMode: settings.focusMode,
    readAloud: settings.readAloud,
    haptics: settings.haptics,
  })

  useEffect(() => {
    let active = true
    setVisible(false)
    if (!userId) return () => { active = false }

    async function prepare() {
      let completed = false
      let screenReader = false
      let reduceMotion = false
      try {
        completed = (await AsyncStorage.getItem(setupKey(userId))) === 'done'
      } catch (_) {}
      try {
        screenReader = !!(await AccessibilityInfo.isScreenReaderEnabled?.())
      } catch (_) {}
      try {
        reduceMotion = !!(await AccessibilityInfo.isReduceMotionEnabled?.())
      } catch (_) {}

      if (!active) return
      setDetected({ screenReader, reduceMotion })

      setDraft({
        textScale: settings.textScale || 1,
        codeScale: settings.codeScale || 1,
        highContrast: !!settings.highContrast,
        bigTargets: !!settings.bigTargets || screenReader,
        reduceMotion: !!settings.reduceMotion,
        focusMode: !!settings.focusMode,
        readAloud: !!settings.readAloud && !screenReader,
        haptics: !!settings.haptics,
      })
      setVisible(!completed)
    }

    prepare()
    return () => { active = false }
  }, [userId])

  const update = (key, value) => setDraft((current) => ({ ...current, [key]: value }))

  const complete = async (apply) => {
    if (apply) {
      await setSetting({
        textScale: draft.textScale,
        codeScale: draft.codeScale,
        highContrast: draft.highContrast,
        bigTargets: draft.bigTargets || detected.screenReader,
        reduceMotion: draft.reduceMotion,
        focusMode: draft.focusMode,
        readAloud: draft.readAloud,
        haptics: draft.haptics,
      })
    }
    try {
      await AsyncStorage.setItem(setupKey(userId), 'done')
    } catch (_) {}
    setVisible(false)
    AccessibilityInfo.announceForAccessibility?.(
      apply ? 'Preferências de acessibilidade salvas.' : 'Configuração inicial ignorada. Você pode alterar as opções no Perfil.'
    )
  }

  if (!userId) return null

  const c = t.c
  const systemMotion = detected.reduceMotion
  return (
    <Modal
      visible={visible}
      animationType={t.reduce ? 'none' : 'fade'}
      onRequestClose={() => complete(false)}
      statusBarTranslucent
      presentationStyle="fullScreen"
    >
      <View style={[styles.screen, { backgroundColor: c.bg, paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }]}>
        <View style={styles.header}>
          <View style={[styles.icon, { backgroundColor: c.card, borderColor: c.line }]}>
            <Ionicons name="accessibility" size={t.fs(28)} color={c.primaryDark} />
          </View>
          <Text accessibilityRole="header" style={[styles.title, { color: c.ink, fontSize: t.fs(24), lineHeight: t.fs(30) }]}>
            Vamos ajustar a acessibilidade?
          </Text>
          <Text style={[styles.intro, { color: c.inkSoft, fontSize: t.fs(15), lineHeight: t.fs(22) }]}>
            Escolha o que torna o app mais confortável para você. Não é necessário informar diagnóstico, e todas as opções podem ser alteradas depois no Perfil.
          </Text>
        </View>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingBottom: 16, gap: 10 }}
          showsVerticalScrollIndicator
          keyboardShouldPersistTaps="handled"
        >
          {detected.screenReader ? (
            <View style={[styles.notice, { backgroundColor: c.card, borderColor: c.primary }]} accessibilityLiveRegion="polite">
              <Ionicons name="checkmark-circle" size={t.fs(20)} color={c.primaryDark} />
              <Text style={[styles.noticeText, { color: c.ink, fontSize: t.fs(13), lineHeight: t.fs(19) }]}>
                Leitor de tela do aparelho detectado. Os alvos de toque maiores foram ativados automaticamente. A narração automática fica desativada para não falar por cima do TalkBack ou VoiceOver.
              </Text>
            </View>
          ) : null}
          {systemMotion ? (
            <View style={[styles.notice, { backgroundColor: c.card, borderColor: c.primary }]}>
              <Ionicons name="pause-circle" size={t.fs(20)} color={c.primaryDark} />
              <Text style={[styles.noticeText, { color: c.ink, fontSize: t.fs(13), lineHeight: t.fs(19) }]}>
                O aparelho solicita movimento reduzido. O app já respeita essa preferência automaticamente.
              </Text>
            </View>
          ) : null}
          {fontScale > 1.05 ? (
            <View style={[styles.notice, { backgroundColor: c.card, borderColor: c.primary }]}>
              <Ionicons name="text" size={t.fs(20)} color={c.primaryDark} />
              <Text style={[styles.noticeText, { color: c.ink, fontSize: t.fs(13), lineHeight: t.fs(19) }]}>
                O tamanho de texto configurado no aparelho já é respeitado. O ajuste abaixo amplia ainda mais os textos dentro do app.
              </Text>
            </View>
          ) : null}

          <View style={[styles.group, { backgroundColor: c.card, borderColor: c.line }]}>
            <Text style={[styles.groupTitle, { color: c.ink, fontSize: t.fs(14) }]}>Leitura e visualização</Text>
            <Option
              title="Ampliar textos"
              description="Aumenta textos, instruções e elementos escritos."
              value={draft.textScale > 1}
              onChange={(value) => update('textScale', value ? Math.max(1.2, draft.textScale || 1) : 1)}
              colors={c}
              scale={t.fs}
            />
            <View style={[styles.separator, { backgroundColor: c.line }]} />
            <Option
              title="Ampliar texto do código"
              description="Deixa exemplos e editores de programação maiores."
              value={draft.codeScale > 1}
              onChange={(value) => update('codeScale', value ? Math.max(1.2, draft.codeScale || 1) : 1)}
              colors={c}
              scale={t.fs}
            />
            <View style={[styles.separator, { backgroundColor: c.line }]} />
            <Option
              title="Alto contraste"
              description="Usa cores mais distintas e bordas reforçadas."
              value={draft.highContrast}
              onChange={(value) => update('highContrast', value)}
              colors={c}
              scale={t.fs}
            />
          </View>

          <View style={[styles.group, { backgroundColor: c.card, borderColor: c.line }]}>
            <Text style={[styles.groupTitle, { color: c.ink, fontSize: t.fs(14) }]}>Interação e concentração</Text>
            <Option
              title="Botões e áreas de toque maiores"
              description="Facilita selecionar controles pequenos."
              value={draft.bigTargets || detected.screenReader}
              onChange={(value) => update('bigTargets', value)}
              disabled={detected.screenReader}
              colors={c}
              scale={t.fs}
            />
            <View style={[styles.separator, { backgroundColor: c.line }]} />
            <Option
              title="Reduzir animações"
              description={systemMotion ? 'Ativado pelas configurações do aparelho.' : 'Diminui movimentos e efeitos visuais.'}
              value={draft.reduceMotion || systemMotion}
              onChange={(value) => update('reduceMotion', value)}
              disabled={systemMotion}
              colors={c}
              scale={t.fs}
            />
            <View style={[styles.separator, { backgroundColor: c.line }]} />
            <Option
              title="Modo foco"
              description="Mostra somente as informações essenciais das missões."
              value={draft.focusMode}
              onChange={(value) => update('focusMode', value)}
              colors={c}
              scale={t.fs}
            />
          </View>

          <View style={[styles.group, { backgroundColor: c.card, borderColor: c.line }]}>
            <Text style={[styles.groupTitle, { color: c.ink, fontSize: t.fs(14) }]}>Áudio</Text>
            <Option
              title="Ler instruções em voz alta"
              description="Inicia a narração ao abrir uma missão. O botão Ouvir continua disponível mesmo sem ativar esta opção."
              value={draft.readAloud && !detected.screenReader}
              onChange={(value) => update('readAloud', value)}
              disabled={detected.screenReader}
              colors={c}
              scale={t.fs}
            />
            <View style={[styles.separator, { backgroundColor: c.line }]} />
            <Option
              title="Vibração em acertos e erros"
              description="Acrescenta um retorno tátil quando você responde."
              value={draft.haptics}
              onChange={(value) => update('haptics', value)}
              colors={c}
              scale={t.fs}
            />
          </View>
        </ScrollView>

        <View style={styles.actions}>
          <Pressable
            onPress={() => complete(false)}
            accessibilityRole="button"
            accessibilityLabel="Agora não. Manter as configurações atuais."
            style={[styles.secondaryButton, { borderColor: c.line, minHeight: t.touch }]}
          >
            <Text style={[styles.secondaryText, { color: c.inkSoft, fontSize: t.fs(14) }]}>Agora não</Text>
          </Pressable>
          <Pressable
            onPress={() => complete(true)}
            accessibilityRole="button"
            accessibilityLabel="Salvar preferências de acessibilidade"
            style={[styles.primaryButton, { backgroundColor: c.primary, borderColor: c.primaryDark, minHeight: t.touch }]}
          >
            <Text style={[styles.primaryText, { color: c.onPrimary, fontSize: t.fs(14) }]}>Salvar preferências</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 18, gap: 14 },
  header: { gap: 10 },
  icon: { width: 54, height: 54, borderWidth: 2, alignItems: 'center', justifyContent: 'center', borderRadius: 16 },
  title: { fontWeight: '900' },
  intro: { fontWeight: '600' },
  group: { borderWidth: 2, borderRadius: 14, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 4 },
  groupTitle: { fontWeight: '900', marginBottom: 4 },
  option: { minHeight: 68, flexDirection: 'row', alignItems: 'center', paddingVertical: 8, gap: 10 },
  optionTitle: { fontWeight: '800', fontSize: 14 },
  optionDescription: { fontWeight: '600', fontSize: 12, lineHeight: 17, marginTop: 3 },
  separator: { height: StyleSheet.hairlineWidth, width: '100%' },
  notice: { borderWidth: 1.5, borderRadius: 12, padding: 12, flexDirection: 'row', alignItems: 'flex-start', gap: 9 },
  noticeText: { flex: 1, fontWeight: '600' },
  actions: { flexDirection: 'row', gap: 10, paddingTop: 4 },
  secondaryButton: { flex: 1, borderWidth: 2, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  primaryButton: { flex: 1.35, borderWidth: 2, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  secondaryText: { fontWeight: '900', textAlign: 'center' },
  primaryText: { fontWeight: '900', textAlign: 'center' },
})
