/**
 * Perfil + configurações de acessibilidade + TEMA do app (useTheme).
 * Este arquivo é a "casa" do tema: LoadingScreen, LoginScreen e Root usam `useTheme()` daqui,
 * então qualquer ajuste (tamanho do texto, alto contraste, escuro...) vale para o app todo.
 *
 * Visual: mesma pixel art do Feed (lib/pixel.js), só com tokens C.* (claro, escuro e alto contraste).
 * Mostra os UPS recebidos (lib/ups.js).
 *
 * Uso: <ProfileScreen onSignOut={() => ...} />
 */
import perfil1 from '../assets/perfil1.jpeg'
import perfil2 from '../assets/perfil2.jpeg'
import perfil3 from '../assets/perfil3.jpeg'
import perfil4 from '../assets/perfil4.jpeg'
import perfil5 from '../assets/perfil5.jpeg'
import duo from '../assets/duo.png'
import { Children, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { AccessibilityInfo, Image, Linking, Modal, Platform, StyleSheet, Switch, useColorScheme, useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { View, Text, Pressable, ScrollView, Ionicons } from '../lib/themedRN'
import { useStore } from '../store/useStore'
import { C, CHARACTER_COLORS, resolveTheme } from '../lib/colors'
import { CHAPTERS, totalStars } from '../lib/unlocks'
import { useXp, CARGOS } from '../lib/xp'
import { music, sfx } from '../lib/sounds'
import { buzz, setHapticsEnabled } from '../lib/haptics'
import { canPublish } from '../lib/social'
import { useUps, myUid } from '../lib/ups'
import { PX, PixelBox, PressCard, PixelGlyph, PixelFrame, PixelBar, Checker, Btn } from '../lib/pixel'
import TermsScreen, { mailtoRequest } from './TermsScreen'
import {
  loadLearningMemory,
  loadActivity,
  useActivityDates,
  currentStreak,
  BADGES,
} from '../fases/learningMemory'

/* =====================================================================
 * CONFIGURAÇÕES + TEMA (compartilhados pelo app inteiro)
 * ===================================================================== */
const SETTINGS_KEY = 'settings:v2'
const LEGACY_SETTINGS_KEY = 'settings:v1'
let activeSettingsUserId = null
let settingsLoadGeneration = 0
const settingsStorageKey = (userId) => `${SETTINGS_KEY}:${userId}`
export const SETTINGS_DEFAULT = {
  appearance: 'auto', // auto | light | dark
  textScale: 1, // 1 | 1.15 | 1.3 | 1.5
  highContrast: false,
  reduceMotion: false, // também respeita a configuração do aparelho
  bigTargets: false, // áreas de toque maiores
  codeScale: 1, // tamanho do texto de código: 1 | 1.2 | 1.4 (soma com o tamanho do texto)
  focusMode: false, // nas fases: só o essencial da missão
  haptics: false, // vibração em acertos e erros
  readAloud: false, // lê a missão em voz alta ao abrir (o botão OUVIR sempre existe)
}

let settingsState = SETTINGS_DEFAULT
const listeners = new Set()
const subscribe = (cb) => {
  listeners.add(cb)
  return () => listeners.delete(cb)
}
const emit = () => listeners.forEach((l) => l())

export async function loadSettings(userId = null) {
  const generation = ++settingsLoadGeneration
  activeSettingsUserId = userId ? String(userId) : null
  try {
    let raw = activeSettingsUserId
      ? await AsyncStorage.getItem(settingsStorageKey(activeSettingsUserId))
      : null

    if (!raw && activeSettingsUserId) {
      const legacy = await AsyncStorage.getItem(LEGACY_SETTINGS_KEY)
      if (legacy) {
        raw = legacy
        await AsyncStorage.setItem(settingsStorageKey(activeSettingsUserId), legacy)
        await AsyncStorage.removeItem(LEGACY_SETTINGS_KEY)
      }
    }

    if (generation !== settingsLoadGeneration) return
    if (raw) {
      settingsState = { ...SETTINGS_DEFAULT, ...JSON.parse(raw) }
    } else {
      settingsState = { ...SETTINGS_DEFAULT }
    }
  } catch (_) {
    if (generation !== settingsLoadGeneration) return
    settingsState = { ...SETTINGS_DEFAULT }
  }
  if (generation !== settingsLoadGeneration) return
  setHapticsEnabled(settingsState.haptics)
  emit()
}

export function setSetting(patch) {
  settingsState = { ...settingsState, ...patch }
  setHapticsEnabled(settingsState.haptics)
  emit()
  if (activeSettingsUserId) {
    return AsyncStorage.setItem(settingsStorageKey(activeSettingsUserId), JSON.stringify(settingsState)).catch(() => {})
  }
  return Promise.resolve()
}
export const resetSettings = () => setSetting(SETTINGS_DEFAULT)
export const getSettings = () => settingsState
export const useSettings = () => useSyncExternalStore(subscribe, () => settingsState)

export function useTheme() {
  const st = useSettings()
  const scheme = useColorScheme()
  const [sysReduce, setSysReduce] = useState(false)
  const [sysScreenReader, setSysScreenReader] = useState(false)

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setSysReduce).catch(() => {})
    const motionSub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', setSysReduce)
    AccessibilityInfo.isScreenReaderEnabled?.().then(setSysScreenReader).catch(() => {})
    const screenReaderSub = AccessibilityInfo.addEventListener?.('screenReaderChanged', setSysScreenReader)
    return () => {
      motionSub?.remove?.()
      screenReaderSub?.remove?.()
    }
  }, [])

  const dark = st.appearance === 'dark' || (st.appearance === 'auto' && scheme === 'dark')
  return useMemo(() => {
    const { c, dark: isDark } = resolveTheme({ dark, highContrast: st.highContrast })
    const scale = st.textScale || 1
    return {
      c,
      dark: isDark,
      hc: st.highContrast,
      scale,
      bw: st.highContrast ? 3 : 2,
      touch: st.bigTargets || sysScreenReader ? 60 : 48,
      reduce: st.reduceMotion || sysReduce,
      systemReduce: sysReduce,
      systemScreenReader: sysScreenReader,
      fs: (n) => Math.round(n * scale),
      cs: (n) => Math.round(n * (st.codeScale || 1)),
      focus: !!st.focusMode,
      read: !!st.readAloud,
    }
  }, [dark, st.highContrast, st.textScale, st.codeScale, st.focusMode, st.readAloud, st.bigTargets, st.reduceMotion, sysReduce, sysScreenReader])
}

/* =====================================================================
 * PERSONAGENS + REGRAS DE DESBLOQUEIO
 * ===================================================================== */
// bg    = cor do cabeçalho do perfil para este personagem.
// badge = ícone exclusivo mostrado no selo do personagem.
// lock  = regra de desbloqueio: { type: 'xp' | 'phases' | 'school', min? }
export const CHARACTERS = [
  { id: 'perfil1', label: 'Tatupeba', image: perfil1, bg: '#EBDCC5' }, // areia / terra do cerrado
  { id: 'perfil2', label: 'Yurumi', image: perfil2, bg: '#DDE7EE' }, // azul acinzentado, céu aberto
  { id: 'perfil3', label: 'Curumim', image: perfil3, bg: '#CFE8C8' }, // verde folha
  { id: 'perfil4', label: 'Pitanga', image: perfil4, bg: '#F9D9C4', badge: 'flash', lock: { type: 'xp', min: 300 } },
  { id: 'perfil5', label: 'Sarueka', image: perfil5, bg: '#EAE5F6', badge: 'trophy', lock: { type: 'phases', min: 4 } },
  // Prime: troque `image` por uma perfil6 própria quando tiver a arte.
  { id: 'perfil6', label: 'Sarueka Prime', image: duo, bg: '#FFC93C', badge: 'diamond', prime: true, lock: { type: 'school' } },
]

const GOLD = '#F5B301'
const GOLD_SOFT = '#FFE08A'
const GOLD_INK = '#5A4100'
const PRIME_PURPLE = '#7A3EF0'
const PRIME_DARK = '#4F22B0'

const norm = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

export function isPrimeSchool(institution) {
  const n = norm(institution)
  return /\bunb\b/.test(n) || n.includes('universidade de brasilia') || n.includes('ruy barbosa')
}

/** Retorna null se liberado, ou { icon, hint, short, pct } se bloqueado. */
export function getLock(ch, { xp, done, institution }) {
  const l = ch.lock
  if (!l) return null
  if (l.type === 'xp' && xp < l.min)
    return {
      icon: 'flash',
      hint: `Chegue a ${l.min} XP (faltam ${l.min - xp})`,
      short: `${xp}/${l.min} XP`,
      pct: Math.max(0, Math.min(1, xp / l.min)),
    }
  if (l.type === 'phases' && done < l.min)
    return {
      icon: 'trophy',
      hint: `Conclua as 4 fases (${done}/4)`,
      short: `${done}/4 fases`,
      pct: Math.max(0, Math.min(1, done / l.min)),
    }
  if (l.type === 'school' && !isPrimeSchool(institution))
    return {
      icon: 'diamond',
      hint: 'Exclusivo para estudantes da UnB e do CETI Ruy Barbosa',
      short: 'UnB ou CETI Ruy Barbosa',
      pct: null,
    }
  return null
}

/** Desenha o personagem com Views, numa grade de 100 unidades escalada por `size`. */
export function Character({ c, size = 100 }) {
  const u = size / 100
  const box = (l, t, w, h, st) => ({ position: 'absolute', left: l * u, top: t * u, width: w * u, height: h * u, ...st })
  const tri = (l, t, w, h, color, rot = '0deg') => ({
    position: 'absolute', left: l * u, top: t * u, width: 0, height: 0,
    borderLeftWidth: (w / 2) * u, borderRightWidth: (w / 2) * u, borderBottomWidth: h * u,
    borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: color,
    transform: [{ rotate: rot }],
  })
  const dark = C.codeEdge
  return (
    <View style={{ width: size, height: size }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {c.ears === 'pointy' && (<>
        <View style={tri(12, 4, 28, 34, c.body, '-14deg')} />
        <View style={tri(60, 4, 28, 34, c.body, '14deg')} />
        <View style={tri(19, 16, 14, 18, c.inner, '-14deg')} />
        <View style={tri(67, 16, 14, 18, c.inner, '14deg')} />
      </>)}
      {c.ears === 'bat' && (<>
        <View style={tri(8, 0, 32, 46, c.body, '-10deg')} />
        <View style={tri(60, 0, 32, 46, c.body, '10deg')} />
        <View style={tri(16, 14, 16, 26, c.inner, '-10deg')} />
        <View style={tri(68, 14, 16, 26, c.inner, '10deg')} />
      </>)}
      {c.ears === 'round' && (<>
        <View style={box(10, 10, 28, 28, { borderRadius: 14 * u, backgroundColor: c.body })} />
        <View style={box(62, 10, 28, 28, { borderRadius: 14 * u, backgroundColor: c.body })} />
        <View style={box(17, 17, 14, 14, { borderRadius: 7 * u, backgroundColor: c.inner })} />
        <View style={box(69, 17, 14, 14, { borderRadius: 7 * u, backgroundColor: c.inner })} />
      </>)}
      {c.ears === 'long' && (<>
        <View style={box(24, 0, 18, 48, { borderRadius: 9 * u, backgroundColor: c.body, transform: [{ rotate: '-8deg' }] })} />
        <View style={box(58, 0, 18, 48, { borderRadius: 9 * u, backgroundColor: c.body, transform: [{ rotate: '8deg' }] })} />
        <View style={box(28, 6, 10, 34, { borderRadius: 5 * u, backgroundColor: c.inner, transform: [{ rotate: '-8deg' }] })} />
        <View style={box(62, 6, 10, 34, { borderRadius: 5 * u, backgroundColor: c.inner, transform: [{ rotate: '8deg' }] })} />
      </>)}
      {c.ears === 'horns' && (<>
        <View style={tri(22, 8, 16, 28, c.horn, '-18deg')} />
        <View style={tri(62, 8, 16, 28, c.horn, '18deg')} />
      </>)}
      {c.ears === 'antenna' && (<>
        <View style={box(48.5, 8, 3, 22, { backgroundColor: C.inkTone })} />
        <View style={box(43, 0, 14, 14, { borderRadius: 7 * u, backgroundColor: c.glow })} />
      </>)}

      <View style={box(14, 24, 72, 72, { borderRadius: (c.visor ? 20 : 36) * u, backgroundColor: c.body })} />
      {c.muzzle && <View style={box(32, 58, 36, 28, { borderRadius: 14 * u, backgroundColor: c.muzzle })} />}

      {c.visor ? (<>
        <View style={box(24, 44, 52, 22, { borderRadius: 11 * u, backgroundColor: dark })} />
        <View style={box(34, 49, 12, 12, { borderRadius: 6 * u, backgroundColor: c.glow })} />
        <View style={box(54, 49, 12, 12, { borderRadius: 6 * u, backgroundColor: c.glow })} />
      </>) : (<>
        <View style={box(28, 44, 17, 17, { borderRadius: 8.5 * u, backgroundColor: C.white })} />
        <View style={box(55, 44, 17, 17, { borderRadius: 8.5 * u, backgroundColor: C.white })} />
        <View style={box(33, 49, 8, 8, { borderRadius: 4 * u, backgroundColor: dark })} />
        <View style={box(60, 49, 8, 8, { borderRadius: 4 * u, backgroundColor: dark })} />
      </>)}

      {c.nose && <View style={box(45, 62, 10, 7, { borderRadius: 4 * u, backgroundColor: c.nose })} />}
      {!c.visor && (<>
        <View style={box(20, 66, 10, 7, { borderRadius: 4 * u, backgroundColor: CHARACTER_COLORS.cheek, opacity: 0.55 })} />
        <View style={box(70, 66, 10, 7, { borderRadius: 4 * u, backgroundColor: CHARACTER_COLORS.cheek, opacity: 0.55 })} />
        <View style={box(42, 74, 16, 8, { borderBottomLeftRadius: 8 * u, borderBottomRightRadius: 8 * u, backgroundColor: CHARACTER_COLORS.mouth })} />
      </>)}
      {c.visor && <View style={box(40, 78, 20, 4, { borderRadius: 2 * u, backgroundColor: c.glow })} />}
      {c.ears === 'helmet' && (
        <View style={box(5, 14, 90, 88, { borderRadius: 45 * u, borderWidth: 5 * u, borderColor: CHARACTER_COLORS.glassRim, backgroundColor: CHARACTER_COLORS.glassFill })} />
      )}
    </View>
  )
}

/* =====================================================================
 * COMPONENTES
 * ===================================================================== */
const STAGE_LABEL = { fundamental: 'Ensino fundamental', medio: 'Ensino médio', tecnico: 'Ensino técnico', superior: 'Ensino superior' }
const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const WEEK = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

const cache = new WeakMap()
function useS() {
  const t = useTheme()
  let s = cache.get(t)
  if (!s) {
    s = makeStyles(t)
    cache.set(t, s)
  }
  return [t, s]
}

function SectionTitle({ children, style }) {
  const [, s] = useS()
  return (
    <View style={[s.sectionHead, style]}>
      <View style={s.sq} />
      <Text style={s.h2} accessibilityRole="header">{children}</Text>
    </View>
  )
}

function Segmented({ label, options, value, onChange }) {
  const [t, s] = useS()
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={s.seg}>
      {options.map((o) => {
        const on = o.value === value
        return (
          <Pressable
            key={String(o.value)}
            onPress={() => onChange(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            accessibilityLabel={o.a11y || o.label}
            style={{ flexGrow: 1, flexBasis: '30%' }}
            delayPressIn={0}
          >
            {({ pressed }) => (
              <PixelBox fill={on ? C.primary : C.card} edge={on ? C.primaryDark : C.line} shadow={on ? C.primaryDark : C.line} pad={PX} pressed={pressed}>
                <View style={{ minHeight: t.touch - 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 8 }}>
                  {on && <Ionicons name="checkmark" size={t.fs(14)} color={C.onPrimary} />}
                  <Text style={[s.segText, on && { color: C.onPrimary }]}>{o.label}</Text>
                </View>
              </PixelBox>
            )}
          </Pressable>
        )
      })}
    </View>
  )
}

function SwitchRow({ icon, label, hint, value, onChange, disabled = false }) {
  const [t, s] = useS()
  return (
    <View style={s.row}>
      <Ionicons name={icon} size={t.fs(22)} color={C.inkSoft} />
      <View style={{ flex: 1 }}>
        <Text style={s.rowLabel}>{label}</Text>
        <Text style={s.rowHint}>
          {value ? 'Ligado' : 'Desligado'}
          {hint ? ` · ${hint}` : ''}
        </Text>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        trackColor={{ false: t.c.line, true: t.c.primary }}
        thumbColor={C.white}
        accessibilityLabel={label}
        accessibilityHint={hint}
        accessibilityState={{ checked: !!value, disabled }}
      />
    </View>
  )
}

function LinkRow({ icon, label, hint, onPress, danger, role = 'button' }) {
  const [t, s] = useS()
  const color = danger ? C.errorDark : C.inkSoft
  return (
    <Pressable style={s.row} onPress={onPress} accessibilityRole={role}>
      <Ionicons name={icon} size={t.fs(22)} color={color} />
      <View style={{ flex: 1 }}>
        <Text style={[s.rowLabel, danger && { color: C.errorDark }]}>{label}</Text>
        {hint ? <Text style={s.rowHint}>{hint}</Text> : null}
      </View>
      {!danger && <Ionicons name="chevron-forward" size={t.fs(18)} color={C.muted} />}
    </Pressable>
  )
}

// Grupo de configurações: uma caixa pixelada com linhas separadas por fio.
function Group({ title, children }) {
  const [, s] = useS()
  const items = Children.toArray(children).filter(Boolean)
  return (
    <View style={{ marginBottom: 14 }}>
      {title ? <Text style={s.groupTitle} accessibilityRole="header">{title}</Text> : null}
      <PixelBox fill={C.card} edge={C.line} shadow={C.line} pad={PX}>
        <View style={{ overflow: 'hidden' }}>
          {items.map((ch, i) => (
            <View key={i}>
              {i > 0 ? <View style={s.hr} /> : null}
              {ch}
            </View>
          ))}
        </View>
      </PixelBox>
    </View>
  )
}

// Bloco de número: ícone/desenho, valor e rótulo. Tocável quando recebe onPress.
function Tile({ icon, glyph, color, n, l, onPress, label }) {
  const [t, s] = useS()
  const body = (
    <View style={s.tile}>
      {glyph ? <PixelGlyph name={glyph} color={color} u={3} /> : <Ionicons name={icon} size={t.fs(24)} color={color} />}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={s.tileN} numberOfLines={1}>{n}</Text>
        <Text style={s.tileL} numberOfLines={2}>{l}</Text>
      </View>
      {onPress ? <Ionicons name="chevron-forward" size={t.fs(16)} color={C.muted} /> : null}
    </View>
  )
  if (onPress) {
    return (
      <PressCard onPress={onPress} label={label || `${l}: ${n}`} pad={PX} style={{ flex: 1 }}>
        {body}
      </PressCard>
    )
  }
  return (
    <PixelBox fill={C.card} edge={C.line} shadow={C.line} pad={PX} style={{ flex: 1 }}>
      <View accessible accessibilityLabel={label || `${l}: ${n}`}>{body}</View>
    </PixelBox>
  )
}

// Painel inferior (modais): faixa quadriculada no topo, título, conteúdo e botão FECHAR.
function Sheet({ visible, onClose, title, sub, children, insets }) {
  const [t, s] = useS()
  const { height: windowHeight } = useWindowDimensions()
  return (
    <Modal visible={visible} transparent animationType={t.reduce ? 'none' : 'slide'} onRequestClose={onClose}>
      <Pressable style={s.modalBg} onPress={onClose} accessibilityLabel="Fechar" accessibilityRole="button">
        <Pressable
          style={[s.sheet, { paddingBottom: insets.bottom + 16, maxHeight: windowHeight - insets.top - 12 }]}
          onPress={() => {}}
          accessible={false}
        >
          <View style={{ marginHorizontal: -20, marginTop: -20, marginBottom: 16 }}>
            <Checker tint={C.primary} n={26} h={10} />
          </View>
          <ScrollView
            style={{ flexGrow: 0, flexShrink: 1 }}
            contentContainerStyle={{ paddingBottom: 8 }}
            showsVerticalScrollIndicator
            keyboardShouldPersistTaps="handled"
          >
            {title ? <Text style={s.modalTitle} accessibilityRole="header">{title}</Text> : null}
            {sub ? <Text style={s.modalSub}>{sub}</Text> : null}
            {children}
          </ScrollView>
          <Btn label="FECHAR" onPress={onClose} color={C.primary} dark={C.primaryDark} ink={C.onPrimary} touch={t.touch} style={{ marginTop: 12 }} />
        </Pressable>
      </Pressable>
    </Modal>
  )
}

/* =====================================================================
 * TELA DE ACESSIBILIDADE E ADAPTAÇÕES (tudo que muda o jeito de ler, ouvir e tocar)
 * ===================================================================== */
function AccessibilityScreen({ onClose }) {
  const insets = useSafeAreaInsets()
  const [t, s] = useS()
  const settings = useSettings()
  return (
    <View style={s.root}>
      <View style={[s.a11yTop, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Voltar para o perfil" style={s.a11yBack}>
          <Ionicons name="arrow-back" size={t.fs(24)} color={C.inkSoft} />
        </Pressable>
        <Text style={s.a11yTitle} accessibilityRole="header">Acessibilidade e adaptações</Text>
      </View>
      <Checker tint={C.primary} n={26} h={8} />

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 32, flexGrow: 1 }}
        showsVerticalScrollIndicator
        keyboardShouldPersistTaps="handled"
        nestedScrollEnabled
        bounces
        overScrollMode="always"
      >
        <Text style={s.a11yLead}>Ajuste o app do seu jeito. As mudanças valem na hora.</Text>

        <Group title="Aparência e leitura">
          <View style={s.pad}>
            <Text style={s.rowLabel}>Tema</Text>
            <Segmented
              label="Tema"
              value={settings.appearance}
              onChange={(v) => setSetting({ appearance: v })}
              options={[
                { value: 'auto', label: 'Automático', a11y: 'Tema automático, segue o aparelho' },
                { value: 'light', label: 'Claro' },
                { value: 'dark', label: 'Escuro' },
              ]}
            />
          </View>
          <View style={s.pad}>
            <Text style={s.rowLabel}>Tamanho do texto</Text>
            <Segmented
              label="Tamanho do texto"
              value={settings.textScale}
              onChange={(v) => setSetting({ textScale: v })}
              options={[
                { value: 1, label: 'Padrão' },
                { value: 1.15, label: 'Grande' },
                { value: 1.3, label: 'Maior' },
                { value: 1.5, label: 'Máximo' },
              ]}
            />
            <View style={s.preview} accessible accessibilityLabel="Prévia do tamanho do texto">
              <Text style={s.previewText}>Assim fica o texto no app. Ele muda na hora, sem precisar reiniciar.</Text>
            </View>
          </View>
          <View style={s.pad}>
            <Text style={s.rowLabel}>Tamanho do texto do código</Text>
            <Segmented
              label="Tamanho do texto do código"
              value={settings.codeScale}
              onChange={(v) => setSetting({ codeScale: v })}
              options={[
                { value: 1, label: 'Padrão' },
                { value: 1.2, label: 'Grande' },
                { value: 1.4, label: 'Maior' },
              ]}
            />
            <View style={[s.preview, { backgroundColor: C.code }]} accessible accessibilityLabel="Prévia do tamanho do texto do código">
              <Text style={{ fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', fontSize: t.cs(13), lineHeight: t.cs(20), color: C.codeText }}>
                {'for i in 1..3:\n  print(i)'}
              </Text>
            </View>
          </View>
          <SwitchRow icon="contrast" label="Alto contraste" hint="cores mais fortes e bordas mais grossas" value={settings.highContrast} onChange={(v) => setSetting({ highContrast: v })} />
        </Group>

        <Group title="Ouvir e sentir">
          <SwitchRow icon="volume-high-outline" label="Ler missões em voz alta" hint={t.systemScreenReader ? 'não inicia automaticamente enquanto o leitor de tela do aparelho estiver ativo' : 'começa sozinho ao abrir; o botão OUVIR sempre aparece'} value={settings.readAloud} onChange={(v) => setSetting({ readAloud: v })} />
          <SwitchRow icon="phone-portrait-outline" label="Vibração em acertos e erros" hint="no lugar do som, ou junto com ele" value={settings.haptics} onChange={(v) => { setSetting({ haptics: v }); if (v) buzz.ok() }} />
        </Group>

        <Group title="Movimento e toque">
          <SwitchRow icon="pause-circle-outline" label="Reduzir animações" hint={t.systemReduce ? 'ativado pelo aparelho; altere nas configurações do sistema' : 'reduz movimentos e animações do app'} value={settings.reduceMotion || t.reduce} disabled={t.systemReduce} onChange={(v) => setSetting({ reduceMotion: v })} />
          <SwitchRow icon="finger-print-outline" label="Áreas de toque maiores" hint={t.systemScreenReader ? 'ativado enquanto o leitor de tela do aparelho estiver ligado' : 'botões mais altos e fáceis de acertar'} value={settings.bigTargets || t.systemScreenReader} disabled={t.systemScreenReader} onChange={(v) => setSetting({ bigTargets: v })} />
        </Group>

        <Group title="Nas fases">
          <SwitchRow icon="eye-outline" label="Modo foco" hint="mostra só o essencial da missão" value={settings.focusMode} onChange={(v) => setSetting({ focusMode: v })} />
        </Group>

        <Btn
          label="RESTAURAR PADRÃO"
          onPress={resetSettings}
          color={C.card}
          dark={C.line}
          ink={C.inkSoft}
          glyph={null}
          touch={t.touch}
          style={{ marginTop: 4 }}
        />
      </ScrollView>
    </View>
  )
}

/* =====================================================================
 * TELA
 * ===================================================================== */
export default function ProfileScreen({ onSignOut }) {
  const insets = useSafeAreaInsets()
  const [t, s] = useS()
  const settings = useSettings()
  const progress = useStore((st) => st.progress) || {}
  const account = useStore((st) => st.account)
  const storeName = useStore((st) => st.displayName)
  const avatarId = useStore((st) => st.avatarId)
  const setAvatarId = useStore((st) => st.setAvatarId)
  const soundEnabled = useStore((st) => st.soundEnabled)
  const setSoundEnabledStore = useStore((st) => st.setSoundEnabled)
  const storeSignOut = useStore((st) => st.signOut)

  const [pickerOpen, setPickerOpen] = useState(false)
  const [lockMsg, setLockMsg] = useState('')
  const [terms, setTerms] = useState(false)
  const [calendarOpen, setCalendarOpen] = useState(false)
  const [badgesOpen, setBadgesOpen] = useState(false)
  const [levelsOpen, setLevelsOpen] = useState(false)
  const [a11yOpen, setA11yOpen] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [calMonth, setCalMonth] = useState(() => {
    const d = new Date()
    return { y: d.getFullYear(), m: d.getMonth() }
  })

  useEffect(() => {
    loadLearningMemory()
    loadActivity()
  }, [])

  const activityDates = useActivityDates()
  const streak = currentStreak()
  const ups = useUps(myUid()) // ups que OUTRAS pessoas deram no seu perfil

  // XP, nível e cargo vêm da Speed Run (Vale do Silêncio)
  const stars = totalStars(progress)
  const done = CHAPTERS.filter((c) => progress[c.id]?.done).length
  const { xp, level: lvl, cargo } = useXp()
  const institution = account?.institution

  const lockInfo = (ch) => getLock(ch, { xp, done, institution })

  // Se o personagem salvo estiver bloqueado (ex.: mudou de escola), volta para o primeiro.
  const saved = CHARACTERS.find((c) => c.id === avatarId)
  const current = saved && !lockInfo(saved) ? saved : CHARACTERS[0]

  const displayName = account?.name || storeName || 'Dev júnior'
  const handle = account?.handle ? `@${account.handle}` : null
  const subtitle = [account?.institution, STAGE_LABEL[account?.stage]].filter(Boolean).join(' · ')

  const plantao = progress.vale1?.bestScore ?? 0
  const muted = soundEnabled === false
  const first = String(displayName).trim().split(' ')[0]
  const tip =
    done >= 4
      ? `Você concluiu todas as fases, ${first}! Cargo atual: ${cargo.name}.`
      : done === 0
      ? `Oi, ${first}! Vamos começar sua primeira fase?`
      : `Muito bem, ${first}! ${done}/4 fases · você é ${cargo.name}.`

  function toggleMute(on) {
    setSoundEnabledStore?.(on)
    try {
      music?.setMuted?.(!on)
    } catch (_) {}
    sfx?.tap?.()
  }
  function closePicker() {
    setPickerOpen(false)
    setLockMsg('')
  }
  function choose(id) {
    const ch = CHARACTERS.find((c) => c.id === id)
    const lock = ch && lockInfo(ch)
    if (lock) {
      setLockMsg(`${ch.label}: ${lock.hint}`)
      return
    }
    sfx?.tap?.()
    setLockMsg('')
    setAvatarId?.(id)
    setPickerOpen(false)
  }
  const openPicker = () => {
    sfx?.tap?.()
    setLockMsg('')
    setPickerOpen(true)
  }
  const open = (setter) => () => {
    sfx?.tap?.()
    setter(true)
  }
  const signOut = onSignOut || storeSignOut

  const regulars = CHARACTERS.filter((c) => !c.prime)
  const primes = CHARACTERS.filter((c) => c.prime)
  const unlockedCount = CHARACTERS.filter((c) => !lockInfo(c)).length
  const upCount = ups.count == null ? '—' : ups.count
  const visible = canPublish(account)

  return (
    <View style={s.root}>
      {/* ---------- cabeçalho: personagem numa moldura pixel ---------- */}
      <View style={{ backgroundColor: current.bg }}>
        <View style={[s.header, { paddingTop: insets.top + 12 }]}>
          {current.prime && (
            <>
              <Ionicons name="sparkles" size={26} color={C.white} style={{ position: 'absolute', left: 28, top: insets.top + 30 }} />
              <Ionicons name="star" size={18} color={C.white} style={{ position: 'absolute', right: 34, top: insets.top + 60 }} />
              <Ionicons name="sparkles" size={20} color={C.white} style={{ position: 'absolute', right: 60, bottom: 20 }} />
            </>
          )}
          <Pressable
            onPress={openPicker}
            accessibilityRole="button"
            accessibilityLabel={`Personagem atual: ${current.label}. Toque para trocar`}
          >
            <PixelFrame size={148} px={4} bg={current.prime ? GOLD_SOFT : C.glassSoft}>
              <Image source={current.image} style={{ width: 132, height: 132 }} resizeMode="cover" />
            </PixelFrame>
            <View style={[s.camBadge, current.prime && { backgroundColor: PRIME_PURPLE }]}>
              <Ionicons name={current.badge || 'color-palette'} size={t.fs(16)} color={C.white} />
            </View>
          </Pressable>
        </View>
        <Checker tint={current.bg} n={26} h={10} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 32 }}>
        <Text style={s.name} accessibilityRole="header">{displayName}</Text>
        <Text style={s.handle}>{[handle, subtitle || 'Aprendiz de programação'].filter(Boolean).join(' · ')}</Text>

        {/* cargo + progresso */}
        <PressCard
          onPress={open(setLevelsOpen)}
          label={`Cargo ${cargo.name}, nível ${lvl.level}, ${xp} XP. Toque para ver a trajetória`}
          pad={12}
          style={{ marginBottom: 16 }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Ionicons name={cargo.icon} size={t.fs(28)} color={cargo.color} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={s.cargoName} numberOfLines={1}>{cargo.name} · nível {lvl.level}</Text>
              <Text style={s.cargoSub} numberOfLines={2}>
                {xp} XP{cargo.next ? ` · faltam ${cargo.toNext} para ${cargo.next.name}` : ' · cargo máximo'}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={t.fs(18)} color={C.muted} />
          </View>
          <View style={{ marginTop: 10 }}>
            <PixelBar pct={lvl.pct} color={cargo.color} />
          </View>
        </PressCard>

        {/* UPS recebidos */}
        <PixelBox fill={C.orangeSoft} edge={C.orange} shadow={C.orange} pad={14} style={{ marginBottom: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }} accessible accessibilityLabel={`${ups.count ?? 0} ${ups.count === 1 ? 'up recebido' : 'ups recebidos'}`}>
            <PixelFrame size={64} px={3} bg={C.card} edge={C.orange}>
              <PixelGlyph name="up" color={C.orangeDark} u={5} />
            </PixelFrame>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={s.upN}>{upCount}</Text>
              <Text style={s.upL}>{ups.count === 1 ? 'up recebido' : 'ups recebidos'}</Text>
            </View>
          </View>
          {!visible ? <Text style={s.upHint}>Perfil privado. Torne-o visível no Feed para receber ups.</Text> : null}
        </PixelBox>

        {/* mascote */}
        <View style={s.mascotRow}>
          <Image source={duo} style={s.mascotImg} resizeMode="contain" accessibilityIgnoresInvertColors />
          <PixelBox fill={C.card} edge={C.line} shadow={C.line} pad={12} style={{ flex: 1 }}>
            <Text style={s.bubbleText}>{tip}</Text>
          </PixelBox>
        </View>

        <SectionTitle style={{ marginTop: 24 }}>Visão geral</SectionTitle>
        <View style={s.gridRow}>
          <Tile icon="flame" color={C.orange} n={streak} l="Dias seguidos" onPress={open(setCalendarOpen)} label={`${streak} dias seguidos. Toque para ver o calendário`} />
          <Tile glyph="bolt" color={C.yellow} n={xp} l="Total de XP" />
        </View>
        <View style={s.gridRow}>
          <Tile glyph="star" color={C.yellow} n={stars} l="Estrelas" />
          <Tile icon="alarm" color={C.violet} n={plantao} l="Plantão (acertos)" />
        </View>
        <View style={s.gridRow}>
          <Tile icon="medal" color={C.violet} n={`${done}/4`} l="Fases concluídas · ver insígnias" onPress={open(setBadgesOpen)} label={`${done} de 4 fases concluídas. Toque para ver insígnias`} />
        </View>

        <SectionTitle style={{ marginTop: 24 }}>Meu app</SectionTitle>
        <Group>
          <LinkRow icon="accessibility-outline" label="Acessibilidade e adaptações" hint="texto, contraste, voz, vibração, modo foco" onPress={open(setA11yOpen)} />
          <SwitchRow icon={muted ? 'volume-mute' : 'volume-high'} label="Som e música" value={!muted} onChange={toggleMute} />
          <LinkRow icon="happy-outline" label="Trocar personagem" onPress={openPicker} />
          <LinkRow icon="time-outline" label="Histórico das fases" onPress={open(setHistoryOpen)} />
        </Group>

        <Group title="Conta">
          <LinkRow icon="document-text-outline" label="Termos de Uso e Privacidade" onPress={() => setTerms(true)} />
          <LinkRow icon="shield-checkmark-outline" label="Meus dados: acesso, correção ou exclusão" role="link" onPress={() => Linking.openURL(mailtoRequest('acesso, correção ou exclusão', account?.handle))} />
          {account && signOut ? <LinkRow icon="log-out-outline" label="Sair da conta" danger onPress={() => signOut()} /> : null}
        </Group>
      </ScrollView>

      {/* ================= Escolha de personagem ================= */}
      <Sheet visible={pickerOpen} onClose={closePicker} insets={insets}>
        <PixelBox fill={current.bg} edge={C.ink} shadow={C.ink} pad={12} style={{ marginBottom: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <PixelFrame size={76} px={3} bg={current.prime ? GOLD_SOFT : C.glassSoft}>
              <Image source={current.image} style={{ width: 64, height: 64 }} resizeMode="cover" />
            </PixelFrame>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={s.heroKicker}>Em uso agora</Text>
              <Text style={s.heroName} numberOfLines={1}>{current.label}</Text>
              <Text style={s.heroSub}>{unlockedCount} de {CHARACTERS.length} liberados</Text>
            </View>
            {current.badge ? (
              <View style={[s.heroBadge, current.prime && { backgroundColor: PRIME_PURPLE }]}>
                <Ionicons name={current.badge} size={t.fs(16)} color={C.white} />
              </View>
            ) : null}
          </View>
        </PixelBox>

        <Text style={s.modalTitle} accessibilityRole="header">Escolha seu personagem</Text>
        <Text style={s.modalSub}>Os com selo dourado se desbloqueiam com seu progresso.</Text>

        <ScrollView style={{ maxHeight: 400 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 4 }}>
          <View style={s.charGrid}>
            {regulars.map((item) => {
              const on = item.id === current.id
              const lock = lockInfo(item)
              const exclusive = !!item.lock
              const edge = on ? C.ink : exclusive && !lock ? GOLD : C.line
              return (
                <Pressable
                  key={item.id}
                  onPress={() => choose(item.id)}
                  accessibilityRole="button"
                  accessibilityLabel={
                    lock ? `${item.label}, bloqueado. ${lock.hint}` : exclusive ? `Escolher ${item.label}, personagem exclusivo desbloqueado` : `Escolher ${item.label}`
                  }
                  accessibilityState={{ selected: on, disabled: !!lock }}
                  style={s.charWrap}
                >
                  {({ pressed }) => (
                    <PixelBox fill={lock ? C.bg : C.card} edge={edge} shadow={edge} pad={12} pressed={pressed}>
                      <View style={{ alignItems: 'center' }}>
                        {on && (
                          <View style={s.cardCheck}>
                            <Ionicons name="checkmark" size={t.fs(13)} color={C.card} />
                          </View>
                        )}
                        <View>
                          <PixelFrame size={84} px={3} bg={item.bg}>
                            <Image source={item.image} style={{ width: 72, height: 72, opacity: lock ? 0.3 : 1 }} resizeMode="cover" />
                            {lock && (
                              <View style={s.lockOverlay}>
                                <Ionicons name="lock-closed" size={t.fs(24)} color={C.white} />
                              </View>
                            )}
                          </PixelFrame>
                          {item.badge && (
                            <View style={[s.exclBadge, lock && { backgroundColor: C.muted }]}>
                              <Ionicons name={item.badge} size={t.fs(12)} color={C.white} />
                            </View>
                          )}
                        </View>

                        <Text style={s.charName} numberOfLines={1}>{item.label}</Text>

                        {!exclusive && (
                          <View style={s.chipFree}>
                            <Text style={s.chipFreeText}>Livre</Text>
                          </View>
                        )}
                        {exclusive && !lock && (
                          <View style={s.chipGold}>
                            <Ionicons name="star" size={t.fs(10)} color={GOLD_INK} />
                            <Text style={s.chipGoldText}>Exclusivo</Text>
                          </View>
                        )}
                        {lock && (
                          <View style={s.lockInfo}>
                            <View style={s.chipLocked}>
                              <Ionicons name={lock.icon} size={t.fs(10)} color={C.inkSoft} />
                              <Text style={s.chipLockedText}>{lock.short}</Text>
                            </View>
                            {lock.pct != null && <PixelBar pct={lock.pct} color={GOLD} h={10} />}
                          </View>
                        )}
                      </View>
                    </PixelBox>
                  )}
                </Pressable>
              )
            })}
          </View>

          {/* Sarueka Prime: cartão largo e chamativo */}
          {primes.map((item) => {
            const on = item.id === current.id
            const lock = lockInfo(item)
            return (
              <Pressable
                key={item.id}
                onPress={() => choose(item.id)}
                style={{ marginTop: 14 }}
                accessibilityRole="button"
                accessibilityLabel={lock ? `${item.label}, bloqueado. ${lock.hint}` : `Escolher ${item.label}`}
                accessibilityState={{ selected: on, disabled: !!lock }}
              >
                {({ pressed }) => (
                  <PixelBox fill={PRIME_PURPLE} edge={on ? C.white : GOLD} shadow={PRIME_DARK} pad={14} pressed={pressed}>
                    <Ionicons name="sparkles" size={t.fs(18)} color={C.white} style={{ position: 'absolute', right: 6, top: 0, opacity: 0.9 }} />
                    <Ionicons name="star" size={t.fs(12)} color="#FFF3B0" style={{ position: 'absolute', right: 44, bottom: 0 }} />
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                      <PixelFrame size={78} px={3} bg={GOLD} edge={C.white}>
                        <Image source={item.image} style={{ width: 66, height: 66, opacity: lock ? 0.5 : 1 }} resizeMode="cover" />
                        {lock && (
                          <View style={s.lockOverlay}>
                            <Ionicons name="lock-closed" size={t.fs(22)} color={C.white} />
                          </View>
                        )}
                      </PixelFrame>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <View style={s.primeTag}>
                          <Ionicons name="diamond" size={t.fs(11)} color={GOLD_INK} />
                          <Text style={s.primeTagText}>PRIME</Text>
                        </View>
                        <Text style={s.primeTitle}>Sarueka Prime</Text>
                        <Text style={s.primeSub}>
                          {lock ? 'Só para estudantes da UnB e do CETI Ruy Barbosa' : on ? 'Em uso' : 'Desbloqueado! Toque para usar'}
                        </Text>
                      </View>
                      {on ? (
                        <Ionicons name="checkmark-circle" size={t.fs(26)} color={C.white} />
                      ) : lock ? (
                        <Ionicons name="lock-closed" size={t.fs(20)} color="#FFF3B0" />
                      ) : null}
                    </View>
                  </PixelBox>
                )}
              </Pressable>
            )
          })}

          {lockMsg ? (
            <PixelBox fill={C.bg} edge={GOLD} pad={10} style={{ marginTop: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }} accessibilityLiveRegion="polite">
                <Ionicons name="information-circle" size={t.fs(18)} color={C.inkSoft} />
                <Text style={s.lockMsgText}>{lockMsg}</Text>
              </View>
            </PixelBox>
          ) : null}
        </ScrollView>
      </Sheet>

      <Modal visible={terms} animationType={t.reduce ? 'none' : 'slide'} onRequestClose={() => setTerms(false)}>
        <TermsScreen theme={t} onClose={() => setTerms(false)} />
      </Modal>

      {/* ================= Calendário da ofensiva ================= */}
      <Sheet
        visible={calendarOpen}
        onClose={() => setCalendarOpen(false)}
        insets={insets}
        title="Calendário da ofensiva"
        sub={`${streak} dia${streak === 1 ? '' : 's'} seguidos · só conta quando você resolve um desafio`}
      >
        <PixelBox fill={C.bg} edge={C.line} pad={12}>
          <View style={s.calNav}>
            <Pressable
              onPress={() => setCalMonth((p) => (p.m === 0 ? { y: p.y - 1, m: 11 } : { y: p.y, m: p.m - 1 }))}
              accessibilityRole="button"
              accessibilityLabel="Mês anterior"
              style={s.calNavBtn}
            >
              <Ionicons name="chevron-back" size={t.fs(20)} color={C.inkSoft} />
            </Pressable>
            <Text style={s.calMonth}>{MONTHS[calMonth.m]} de {calMonth.y}</Text>
            <Pressable
              onPress={() => setCalMonth((p) => (p.m === 11 ? { y: p.y + 1, m: 0 } : { y: p.y, m: p.m + 1 }))}
              accessibilityRole="button"
              accessibilityLabel="Próximo mês"
              style={s.calNavBtn}
            >
              <Ionicons name="chevron-forward" size={t.fs(20)} color={C.inkSoft} />
            </Pressable>
          </View>
          <View style={s.calWeek}>
            {WEEK.map((d) => (
              <Text key={d} style={s.calWeekDay}>{d}</Text>
            ))}
          </View>
          {(() => {
            const firstDay = new Date(calMonth.y, calMonth.m, 1)
            const startPad = firstDay.getDay()
            const daysInMonth = new Date(calMonth.y, calMonth.m + 1, 0).getDate()
            const today = new Date()
            const todayD = today.getFullYear() === calMonth.y && today.getMonth() === calMonth.m ? today.getDate() : -1
            const keyOf = (d) => `${calMonth.y}-${String(calMonth.m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
            const rows = []
            let cells = []
            for (let i = 0; i < startPad; i++) cells.push(null)
            for (let d = 1; d <= daysInMonth; d++) {
              cells.push(d)
              if (cells.length === 7) {
                rows.push(cells)
                cells = []
              }
            }
            if (cells.length) {
              while (cells.length < 7) cells.push(null)
              rows.push(cells)
            }
            return rows.map((row, ri) => {
              // faixas de ofensiva: grupos consecutivos de dias ativos na semana
              const segments = []
              let segStart = -1
              row.forEach((d, ci) => {
                const active = d && activityDates.has(keyOf(d))
                if (active && segStart < 0) segStart = ci
                if ((!active || ci === 6) && segStart >= 0) {
                  const end = active && ci === 6 ? ci : ci - 1
                  if (end >= segStart) segments.push([segStart, end])
                  segStart = -1
                }
              })
              return (
                <View key={`r${ri}`} style={s.calRow}>
                  {segments.map(([a, b], si) => (
                    <View key={`s${si}`} style={[s.calFire, { left: `${(a / 7) * 100}%`, width: `${((b - a + 1) / 7) * 100}%` }]} />
                  ))}
                  {row.map((d, ci) => {
                    if (d == null) return <View key={`e${ri}-${ci}`} style={s.calCell} />
                    const active = activityDates.has(keyOf(d))
                    const isToday = d === todayD
                    return (
                      <View key={keyOf(d)} style={s.calCell} accessibilityLabel={`${d}${active ? ', dia ativo' : ''}${isToday ? ', hoje' : ''}`}>
                        <View style={isToday ? s.calToday : null}>
                          <Text
                            style={[
                              s.calDay,
                              active && { color: C.code, fontWeight: '900' },
                              isToday && { color: C.white, fontWeight: '900' },
                              !active && !isToday && todayD > 0 && d > todayD && { color: C.line },
                            ]}
                          >
                            {d}
                          </Text>
                        </View>
                      </View>
                    )
                  })}
                </View>
              )
            })
          })()}
        </PixelBox>
      </Sheet>

      {/* ================= Insígnias das fases ================= */}
      <Sheet
        visible={badgesOpen}
        onClose={() => setBadgesOpen(false)}
        insets={insets}
        title="Insígnias das fases"
        sub="Cada fase conquistada deixa uma marca da habilidade que você treinou."
      >
        {CHAPTERS.map((ch) => {
          const p = progress[ch.id]
          const badge = BADGES[ch.id] || BADGES[`fase${ch.num}`] || {
            title: ch.short,
            subtitle: ch.title,
            skill: '',
            icon: ch.icon,
            color: ch.color,
            soft: ch.soft,
          }
          const unlocked = !!p?.done
          return (
            <View key={ch.id} style={[s.badgeRow, !unlocked && { opacity: 0.5 }]}>
              <View style={[s.badgeIcon, { backgroundColor: badge.soft || ch.soft, borderColor: unlocked ? badge.color : C.line }]}>
                <Ionicons name={unlocked ? badge.icon : 'lock-closed'} size={t.fs(22)} color={unlocked ? badge.color : C.muted} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={s.histTitle}>{badge.title}</Text>
                <Text style={s.histSub}>{unlocked ? badge.skill || badge.subtitle : 'Ainda não conquistada'}</Text>
              </View>
              {unlocked ? <Ionicons name="checkmark-circle" size={t.fs(22)} color={C.success} /> : null}
            </View>
          )
        })}
      </Sheet>

      <Modal
        visible={a11yOpen}
        animationType={t.reduce ? 'none' : 'slide'}
        onRequestClose={() => setA11yOpen(false)}
        statusBarTranslucent
        presentationStyle="fullScreen"
      >
        <AccessibilityScreen onClose={() => setA11yOpen(false)} />
      </Modal>

      {/* ================= Histórico das fases ================= */}
      <Sheet visible={historyOpen} onClose={() => setHistoryOpen(false)} insets={insets} title="Histórico das fases" sub="Como você foi em cada fase da Loja do Tonho.">
        {CHAPTERS.map((ch) => {
          const p = progress[ch.id]
          return (
            <View key={ch.id} style={s.badgeRow}>
              <View style={[s.histIcon, { backgroundColor: ch.soft, borderColor: ch.color }]}>
                <Ionicons name={ch.icon} size={t.fs(20)} color={ch.color} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={s.histTitle}>Fase {ch.num} · {ch.short}</Text>
                <Text style={s.histSub}>
                  {p?.done ? `Concluída · ${p.stars} estrelas · ${p.mistakes} erro${p.mistakes === 1 ? '' : 's'}` : 'Ainda não concluída'}
                </Text>
              </View>
              <Ionicons name={p?.done ? 'checkmark-circle' : 'lock-closed'} size={t.fs(22)} color={p?.done ? C.success : C.muted} />
            </View>
          )
        })}
      </Sheet>

      {/* ================= Trajetória de cargos ================= */}
      <Sheet
        visible={levelsOpen}
        onClose={() => setLevelsOpen(false)}
        insets={insets}
        title="Sua trajetória"
        sub="Seu cargo sobe com o XP da Speed Run (Vale do Silêncio). Não são certificações profissionais."
      >
        {CARGOS.map((cg) => {
          const reached = xp >= cg.min
          const isCurrent = cg.id === cargo.id
          return (
            <View key={cg.id} style={[s.badgeRow, !reached && { opacity: 0.5 }]}>
              <View style={[s.badgeIcon, { backgroundColor: cg.color + '22', borderColor: isCurrent ? cg.color : C.line, borderWidth: isCurrent ? 4 : 2 }]}>
                <Ionicons name={reached ? cg.icon : 'lock-closed'} size={t.fs(22)} color={reached ? cg.color : C.muted} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={s.histTitle}>
                  {cg.name}
                  {isCurrent ? ' · atual' : ''}
                </Text>
                <Text style={s.histSub}>A partir de {cg.min} XP</Text>
              </View>
              {reached ? <Ionicons name="checkmark-circle" size={t.fs(22)} color={C.success} /> : null}
            </View>
          )
        })}
      </Sheet>
    </View>
  )
}

function makeStyles(t) {
  const f = (n) => n
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: C.bg, minHeight: 0 },
    header: { alignItems: 'center', paddingBottom: 18 },
    camBadge: { position: 'absolute', right: -6, bottom: -6, width: 36, height: 36, backgroundColor: C.blueDark, borderWidth: 3, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' },

    name: { fontSize: f(28), fontWeight: '900', color: C.ink },
    handle: { fontSize: f(14), fontWeight: '700', color: C.muted, marginTop: 2, marginBottom: 16 },
    h2: { color: C.ink, fontWeight: '900', fontSize: f(24), flex: 1 },
    sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
    sq: { width: 10, height: 10, backgroundColor: C.violet },
    groupTitle: { fontSize: f(16), fontWeight: '900', color: C.inkSoft, marginBottom: 8 },
    hintLine: { fontSize: f(12), fontWeight: '700', color: C.muted, marginTop: 4 },

    cargoName: { fontSize: f(17), fontWeight: '900', color: C.ink },
    cargoSub: { fontSize: f(13), fontWeight: '600', color: C.muted, marginTop: 2 },

    upN: { fontSize: f(36), fontWeight: '900', color: C.ink },
    upL: { fontSize: f(15), fontWeight: '800', color: C.orangeDark },
    upHint: { fontSize: f(13), fontWeight: '600', color: C.inkSoft, lineHeight: f(19), marginTop: 10 },

    mascotRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    mascotImg: { width: 84, height: 84 },
    bubbleText: { fontSize: f(15), lineHeight: f(21), fontWeight: '800', color: C.ink },

    gridRow: { flexDirection: 'row', gap: 12, marginBottom: 8 },
    tile: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 60, padding: 8 },
    tileN: { fontSize: f(22), fontWeight: '900', color: C.ink },
    tileL: { fontSize: f(12), fontWeight: '700', color: C.muted, lineHeight: f(16) },

    row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 10, paddingVertical: 10, minHeight: t.touch + 4 },
    hr: { height: 2, backgroundColor: C.line },
    pad: { paddingHorizontal: 10, paddingVertical: 12, gap: 8 },
    rowLabel: { color: C.ink, fontWeight: '800', fontSize: f(15) },
    rowHint: { color: C.muted, fontWeight: '600', fontSize: f(12), marginTop: 2 },
    seg: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    segText: { fontSize: f(14), fontWeight: '800', color: C.inkSoft },
    preview: { borderWidth: 2, borderColor: C.line, backgroundColor: C.bg, padding: 12 },
    previewText: { fontSize: f(15), lineHeight: f(22), fontWeight: '600', color: C.ink },

    a11yTop: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingBottom: 8, backgroundColor: C.bg, flexShrink: 0 },
    a11yBack: { width: t.touch, height: t.touch, alignItems: 'center', justifyContent: 'center' },
    a11yTitle: { flex: 1, fontSize: f(20), fontWeight: '900', color: C.ink },
    a11yLead: { fontSize: f(14), lineHeight: f(20), fontWeight: '600', color: C.muted, marginBottom: 14 },

    histIcon: { width: 40, height: 40, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
    histTitle: { color: C.ink, fontWeight: '800', fontSize: f(14) },
    histSub: { color: C.inkSoft, fontWeight: '600', fontSize: f(12), marginTop: 2 },

    /* painéis */
    modalBg: { flex: 1, backgroundColor: C.scrim, justifyContent: 'flex-end' },
    sheet: { backgroundColor: C.card, borderTopWidth: 4, borderColor: C.ink, padding: 20 },
    modalTitle: { fontSize: f(22), fontWeight: '900', color: C.ink },
    modalSub: { fontSize: f(13), fontWeight: '600', color: C.muted, marginTop: 4, marginBottom: 14 },
    badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
    badgeIcon: { width: 48, height: 48, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },

    /* calendário */
    calNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
    calNavBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    calMonth: { fontSize: f(16), fontWeight: '900', color: C.ink },
    calWeek: { flexDirection: 'row', marginBottom: 6 },
    calWeekDay: { width: '14.28%', textAlign: 'center', fontSize: f(11), fontWeight: '800', color: C.muted },
    calRow: { flexDirection: 'row', height: 40, marginBottom: 4, position: 'relative', alignItems: 'center' },
    calFire: { position: 'absolute', top: 4, bottom: 4, backgroundColor: C.orange },
    calCell: { width: '14.28%', height: 40, alignItems: 'center', justifyContent: 'center' },
    calDay: { fontSize: f(14), fontWeight: '700', color: C.inkSoft },
    calToday: { width: 32, height: 32, backgroundColor: C.blue, alignItems: 'center', justifyContent: 'center' },

    /* personagem */
    heroKicker: { fontSize: f(12), fontWeight: '700', color: '#3A3A3A', opacity: 0.75 },
    heroName: { fontSize: f(20), fontWeight: '900', color: '#1F1F1F', marginTop: 1 },
    heroSub: { fontSize: f(12), fontWeight: '700', color: '#3A3A3A', opacity: 0.75, marginTop: 2 },
    heroBadge: { width: 34, height: 34, backgroundColor: GOLD, borderWidth: 3, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' },

    charGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    charWrap: { width: '48%', flexGrow: 1 },
    cardCheck: { position: 'absolute', top: -6, right: -6, zIndex: 2, width: 22, height: 22, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' },
    lockOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center' },
    exclBadge: { position: 'absolute', right: -6, bottom: -6, width: 26, height: 26, backgroundColor: GOLD, borderWidth: 3, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' },
    charName: { fontSize: f(15), fontWeight: '900', color: C.ink, marginTop: 12 },
    chipFree: { marginTop: 6, paddingHorizontal: 10, paddingVertical: 3, backgroundColor: C.line },
    chipFreeText: { fontSize: f(11), fontWeight: '800', color: C.inkSoft },
    chipGold: { marginTop: 6, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 3, backgroundColor: GOLD_SOFT },
    chipGoldText: { fontSize: f(11), fontWeight: '900', color: GOLD_INK },
    lockInfo: { alignSelf: 'stretch', alignItems: 'center', marginTop: 6, gap: 6 },
    chipLocked: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 3, backgroundColor: C.line },
    chipLockedText: { fontSize: f(11), fontWeight: '800', color: C.inkSoft },

    primeTag: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 2, backgroundColor: '#FFC93C', marginBottom: 4 },
    primeTagText: { fontSize: f(10), fontWeight: '900', color: GOLD_INK, letterSpacing: 1 },
    primeTitle: { color: '#FFFFFF', fontWeight: '900', fontSize: f(18) },
    primeSub: { color: '#FFF3B0', fontWeight: '700', fontSize: f(12), marginTop: 2 },
    lockMsgText: { flex: 1, fontSize: f(13), fontWeight: '700', color: C.inkSoft },
  })
}