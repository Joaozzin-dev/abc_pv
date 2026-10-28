/**
 * Entrada do app (obrigatória): boas-vindas → Entrar | Criar conta, com consentimento e proteção de menores.
 * Uso: <LoginScreen onAuthenticated={(res) => ...} />   (sem opção de pular: o app exige conta)
 *
 * Cadastro: 1 Nome e @usuário · 2 Estudos · 3 Idade e senha · 4 Revisar e aceitar.
 * Menores de 14 anos: pede e-mail do responsável, a conta só é ativada depois da confirmação
 * dele e o perfil é privado. De 14 anos em diante: sem e-mail de responsável e perfil visível
 * automaticamente (o passo 4 só informa, não pergunta).
 *
 * Visual: pixel art (barra de carregamento em blocos, botões com degrau de 1 pixel,
 * mascote flutuando sobre uma sombra pixelada). Tudo neste arquivo, sem imagens extras.
 *
 * >>> CONECTE O BACKEND EM `authApi` (logo abaixo). Enquanto não estiver conectado, o app
 * >>> avisa "serviço indisponível" em vez de fingir que criou a conta.
 * As funções `validate*` são exportadas para você reaplicar a MESMA validação no servidor.
 * Senhas nunca são logadas nem guardadas aqui: vão direto ao provedor de autenticação.
 */
import { useEffect, useRef, useState } from 'react'
import {
  StyleSheet, Modal, KeyboardAvoidingView, Platform, ActivityIndicator,
  AccessibilityInfo, Animated, Easing,
} from 'react-native'
import {
  ResponsiveView as View, ResponsiveText as Text, ResponsiveTextInput as TextInput,
  ResponsivePressable as Pressable, ResponsiveScrollView as ScrollView,
} from '../lib/themedRN'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import { useStore } from '../store/useStore'
import TermsScreen, { TERMS_VERSION, CONTACT } from './TermsScreen'
import { useTheme } from './ProfileScreen'
import { authApi as firebaseAuthApi } from '../lib/Authservice'
import { searchInstitutions, searchLocalInstitutions } from '../lib/institutions'

const DUO = require('../assets/duo.png')

/* ---------- opções ---------- */
export const STAGES = [
  { id: 'fundamental', label: 'Ensino fundamental' },
  { id: 'medio', label: 'Ensino médio' },
  { id: 'tecnico', label: 'Ensino técnico' },
  { id: 'superior', label: 'Ensino superior' },
]
export const AGE_BANDS = [
  { id: 'under14', label: 'Menos de 14 anos', minor: true }, // pede responsável e perfil privado
  { id: '14to17', label: '14 a 17 anos', minor: false },
  { id: '18plus', label: '18 anos ou mais', minor: false },
]

/* ---------- backend: Firebase (ver ../lib/authService) ---------- */
// A busca de instituições continua local; troque por uma busca real quando quiser.
export const authApi = {
  ...firebaseAuthApi,
  async searchInstitutions(query) {
    return searchInstitutions(query)
  },
}

/* ---------- validação (reaproveite no servidor) ---------- */
const HANDLE_RE = /^[a-z0-9_.]{3,20}$/
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
export const normalizeHandle = (v) => String(v || '').trim().replace(/^@/, '').toLowerCase()
// "Menor" aqui = menos de 14 anos: pede e-mail do responsável, conta só ativa depois da confirmação
// dele e o perfil é privado. De 14 em diante não há e-mail e o perfil é visível. Use o mesmo critério no servidor.
export const isMinor = (ageBand) => !!AGE_BANDS.find((a) => a.id === ageBand)?.minor
export const needsGuardianApproval = isMinor

export function validateStep(step, f, handleStatus) {
  const e = {}
  if (step === 0) {
    const name = f.name.trim()
    if (name.length < 2 || name.length > 50) e.name = 'Informe um nome com 2 a 50 caracteres.'
    const h = normalizeHandle(f.handle)
    if (!HANDLE_RE.test(h)) e.handle = 'Use de 3 a 20 letras minúsculas, números, ponto ou _.'
    else if (handleStatus === 'taken') e.handle = 'Este @usuário já está em uso. Tente outro.'
  }
  if (step === 1) {
    if (!f.noInstitution && f.institution.trim().length < 2) e.institution = 'Digite o nome da instituição ou escolha “Prefiro não informar”.'
    if (!f.stage) e.stage = 'Escolha uma etapa de ensino.'
  }
  if (step === 2) {
    if (!f.ageBand) e.ageBand = 'Escolha sua faixa de idade.'
    if (f.password.length < 8) e.password = 'A senha precisa ter pelo menos 8 caracteres.'
    else if (normalizeHandle(f.handle).length >= 3 && f.password.toLowerCase().includes(normalizeHandle(f.handle)))
      e.password = 'A senha não pode conter seu @usuário.'
    if (f.confirm !== f.password) e.confirm = 'As senhas não são iguais.'
  }
  if (step === 3) {
    if (isMinor(f.ageBand) && !EMAIL_RE.test(f.guardianEmail.trim())) e.guardianEmail = 'Informe um e-mail válido do responsável.'
    if (!f.accepted) e.accepted = 'Para criar a conta, é preciso aceitar os Termos de Uso e o Aviso de Privacidade.'
  }
  return e
}

function buildPayload(f) {
  const minor = isMinor(f.ageBand)
  return {
    name: f.name.trim(),
    handle: normalizeHandle(f.handle),
    password: f.password, // só para o provedor de autenticação
    institution: f.noInstitution ? null : f.institution.trim(),
    stage: f.stage,
    ageBand: f.ageBand,
    guardianEmail: minor ? f.guardianEmail.trim() : null,
    profilePublic: !minor, // 14+ = visível; menores de 14 = sempre privado
    acceptedTerms: { version: TERMS_VERSION, at: new Date().toISOString() },
  }
}

/* ---------- estilos / tema ---------- */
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

/* =====================================================================
 *  PIXEL ART
 * ===================================================================== */
const PX = 4 // tamanho de "1 pixel" da interface

// Retângulo com cantos "mordidos" (degrau de 1 pixel), feito com duas Views em cruz.
function Shape({ color, inset = 0, top = 0 }) {
  const a = { position: 'absolute', backgroundColor: color }
  return (
    <>
      <View style={[a, { left: inset, right: inset, top: top + PX + inset, bottom: -top + PX + inset }]} />
      <View style={[a, { left: PX + inset, right: PX + inset, top: top + inset, bottom: -top + inset }]} />
    </>
  )
}

// Caixa pixelada: sombra dura embaixo + borda + preenchimento.
function PixelBox({ fill, edge, shadow, style, children, pressed }) {
  return (
    <View style={[{ paddingBottom: PX }, style]}>
      <View style={{ transform: [{ translateY: pressed ? PX : 0 }] }}>
        {shadow && !pressed ? <Shape color={shadow} top={PX} /> : null}
        <Shape color={edge} />
        <Shape color={fill} inset={PX} />
        <View style={{ padding: PX * 2 }}>{children}</View>
      </View>
    </View>
  )
}

// Barra de carregamento do cadastro: enche um bloco por vez, em saltos secos.
function PixelBar({ step, total = 4, blocksPerStep = 5 }) {
  const [t] = useS()
  const blocks = total * blocksPerStep
  const target = (step + 1) * blocksPerStep
  const [shown, setShown] = useState(t.reduce ? target : 0)
  const timer = useRef(null)

  useEffect(() => {
    clearInterval(timer.current)
    if (t.reduce) return setShown(target)
    timer.current = setInterval(() => {
      setShown((n) => {
        if (n === target) {
          clearInterval(timer.current)
          return n
        }
        return n + (n < target ? 1 : -1)
      })
    }, 45)
    return () => clearInterval(timer.current)
  }, [target, t.reduce])

  const fill = t.c.progress || t.c.primary
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`Passo ${step + 1} de ${total}`}
      accessibilityValue={{ min: 1, max: total, now: step + 1 }}
      style={{ marginVertical: 10 }}
    >
      <PixelBox fill={t.c.card} edge={t.c.ink}>
        <View style={{ flexDirection: 'row', gap: 2, height: 16 }}>
          {Array.from({ length: blocks }).map((_, i) => {
            const on = i < shown
            return (
              <View key={i} style={{ flex: 1, backgroundColor: on ? fill : t.c.line, opacity: on ? 1 : 0.55 }}>
                {on ? (
                  <>
                    <View style={{ height: 4, backgroundColor: 'rgba(255,255,255,0.4)' }} />
                    <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 4, backgroundColor: 'rgba(0,0,0,0.22)' }} />
                  </>
                ) : null}
              </View>
            )
          })}
        </View>
      </PixelBox>
    </View>
  )
}

// Sombra pixelada no chão: encolhe e clareia quando o mascote sobe.
function PixelShadow({ progress }) {
  const rows = [36, 60, 76, 60, 36] // elipse em degraus de 4px
  const scale = progress ? progress.interpolate({ inputRange: [0, 1], outputRange: [1, 0.78] }) : 1
  const opacity = progress ? progress.interpolate({ inputRange: [0, 1], outputRange: [0.3, 0.15] }) : 0.3
  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ alignItems: 'center', opacity, transform: [{ scaleX: scale }] }}
    >
      {rows.map((w, i) => (
        <View key={i} style={{ width: w * 2, height: 4, backgroundColor: '#000' }} />
      ))}
    </Animated.View>
  )
}

/* ---------- componentes de formulário ---------- */
function Field({ label, error, hint, optional, children }) {
  const [t, s] = useS()
  return (
    <View style={s.field}>
      <Text style={s.label}>
        {label}
        {optional ? <Text style={s.optional}> (opcional)</Text> : null}
      </Text>
      {children}
      {error ? (
        <View style={s.errRow} accessibilityLiveRegion="polite">
          <Ionicons name="alert-circle" size={t.fs(16)} color={t.c.errorInk} />
          <Text style={s.errText}>{error}</Text>
        </View>
      ) : hint ? (
        <Text style={s.hint}>{hint}</Text>
      ) : null}
    </View>
  )
}

function Input({ error, ...props }) {
  const [t, s] = useS()
  return <TextInput {...props} style={[s.input, error && s.inputErr]} placeholderTextColor={t.c.muted} autoCorrect={false} allowFontScaling />
}

function Choice({ options, value, onChange, label }) {
  const [t, s] = useS()
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ gap: 8 }}>
      {options.map((o) => {
        const on = value === o.id
        return (
          <Pressable key={o.id} onPress={() => onChange(o.id)} accessibilityRole="radio" accessibilityState={{ selected: on }} style={[s.choice, on && s.choiceOn]}>
            <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={t.fs(22)} color={on ? t.c.primary : t.c.muted} />
            <Text style={s.choiceText}>{o.label}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}

function Check({ checked, onChange, children, error }) {
  const [t, s] = useS()
  return (
    <Pressable onPress={() => onChange(!checked)} accessibilityRole="checkbox" accessibilityState={{ checked }} style={[s.check, error && s.inputErr]}>
      <Ionicons name={checked ? 'checkbox' : 'square-outline'} size={t.fs(26)} color={checked ? t.c.primary : t.c.muted} />
      <View style={{ flex: 1 }}>{children}</View>
    </Pressable>
  )
}

// Botão pixelado: sombra dura, degrau nos cantos e "afunda" ao tocar.
function Button({ label, onPress, busy, kind = 'primary', disabled, icon }) {
  const [t] = useS()
  const primary = kind === 'primary'
  const fill = primary ? t.c.primary : t.c.card
  const edge = primary ? t.c.primaryDark : t.c.ink
  const shadow = primary ? t.c.primaryDark : t.c.line
  const ink = primary ? t.c.onPrimary : t.c.ink
  return (
    <Pressable
      onPress={onPress}
      disabled={busy || disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: busy || disabled, busy }}
      style={{ marginTop: 10, opacity: busy || disabled ? 0.6 : 1 }}
    >
      {({ pressed }) => (
        <PixelBox fill={fill} edge={edge} shadow={shadow} pressed={pressed}>
          <View style={{ minHeight: t.touch - 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
            {busy ? (
              <ActivityIndicator color={ink} />
            ) : (
              <>
                {icon ? <Ionicons name={icon} size={t.fs(20)} color={ink} /> : null}
                <Text style={{ color: ink, fontWeight: '900', fontSize: t.fs(16), letterSpacing: 1 }}>{label}</Text>
              </>
            )}
          </View>
        </PixelBox>
      )}
    </Pressable>
  )
}

function FormError({ text }) {
  const [t, s] = useS()
  return (
    <View style={s.formErr} accessibilityLiveRegion="assertive">
      <Ionicons name="alert-circle" size={t.fs(20)} color={t.c.errorInk} />
      <Text style={s.formErrText}>{text}</Text>
    </View>
  )
}

function Row({ k, v }) {
  const [, s] = useS()
  return (
    <View style={s.rv}>
      <Text style={s.rvK}>{k}</Text>
      <Text style={s.rvV}>{v || '—'}</Text>
    </View>
  )
}

const EMPTY = {
  name: '', handle: '', institution: '', noInstitution: false, stage: '', ageBand: '',
  password: '', confirm: '', guardianEmail: '', accepted: false,
}
const STEP_TITLES = ['Como podemos te chamar?', 'Conte sobre seus estudos', 'Quase lá!', 'Revise e aceite']

/* ---------- tela ---------- */
export default function LoginScreen({ onAuthenticated }) {
  const insets = useSafeAreaInsets()
  const [t, s] = useS()

  const [mode, setMode] = useState('welcome') // welcome | login | signup | pending
  const [step, setStep] = useState(0)
  const [f, setF] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState('')
  const [handleStatus, setHandleStatus] = useState('idle') // idle | checking | free | taken | unknown
  const [results, setResults] = useState([])
  const [terms, setTerms] = useState(null) // null | 'terms' | 'privacy' | 'credits'
  const [showPass, setShowPass] = useState(false)
  const checkId = useRef(0)
  const bob = useRef(new Animated.Value(0)).current

  const set = (k) => (v) => {
    setF((p) => ({ ...p, [k]: v }))
    setErrors((p) => ({ ...p, [k]: undefined }))
    setFormError('')
  }
  const fail = (e) => {
    setErrors(e)
    const first = Object.values(e).find(Boolean)
    if (first) AccessibilityInfo.announceForAccessibility?.(first)
    return !!first
  }

  // Mascote da tela de boas-vindas: flutua suave; a sombra acompanha.
  useEffect(() => {
    if (t.reduce || mode !== 'welcome') return
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(bob, { toValue: 0, duration: 1100, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ])
    )
    loop.start()
    return () => loop.stop()
  }, [t.reduce, mode])

  // Anuncia a mudança de passo para leitores de tela.
  useEffect(() => {
    if (mode === 'signup') AccessibilityInfo.announceForAccessibility?.(`Passo ${step + 1} de 4. ${STEP_TITLES[step]}`)
  }, [mode, step])

  // Disponibilidade do @ em tempo real (com atraso para não sobrecarregar o servidor).
  useEffect(() => {
    if (mode !== 'signup') return
    const h = normalizeHandle(f.handle)
    if (!HANDLE_RE.test(h)) return setHandleStatus('idle')
    setHandleStatus('checking')
    const id = ++checkId.current
    const timer = setTimeout(async () => {
      try {
        const free = await authApi.isHandleAvailable(h)
        if (id === checkId.current) setHandleStatus(free ? 'free' : 'taken')
      } catch (_) {
        if (id === checkId.current) setHandleStatus('unknown')
      }
    }, 500)
    return () => clearTimeout(timer)
  }, [f.handle, mode])

  // Busca de instituições (com atraso).
  useEffect(() => {
    const q = f.institution.trim()
    if (f.noInstitution || q.length < 2) return setResults([])
    const timer = setTimeout(async () => {
      try {
        setResults(await authApi.searchInstitutions(q))
      } catch (_) {
        setResults(searchLocalInstitutions(q))
      }
    }, 250)
    return () => clearTimeout(timer)
  }, [f.institution, f.noInstitution])

  function finish(res) {
    setF(EMPTY) // não deixa senha na memória do formulário
    if (res.status === 'pending_guardian') return setMode('pending')
    useStore.setState({ account: res.account }) // não depende de ação setAccount existir no store
    onAuthenticated?.(res)
  }

  function explain(err) {
    console.warn('[auth] erro:', err?.code, '|', err?.cause?.code || '', '|', err?.message)
    const code = err?.code || ''
    // Mensagens técnicas só aparecem em desenvolvimento; usuários (inclusive crianças) veem texto simples.
    if (__DEV__) {
      if (code === 'AUTH_DISABLED') return 'Ative “E-mail/senha” em Firebase Console → Authentication → Sign-in method.'
      if (code === 'BAD_API_KEY') return 'A apiKey do Firebase está inválida. Confira o firebase.js.'
      if (code === 'RULES' || code === 'permission-denied') return 'O Firestore recusou o acesso. Crie o banco e publique o firestore.rules.'
    }
    if (code === 'NETWORK') return 'Sem conexão com o servidor. Verifique sua internet e tente de novo.'
    if (code === 'NOT_CONFIGURED') return 'O serviço de contas ainda não está disponível. Tente novamente mais tarde.'
    if (code === 'INVALID_CREDENTIALS') return '@usuário ou senha incorretos.'
    if (code === 'TOO_MANY_REQUESTS') return 'Muitas tentativas. Aguarde alguns minutos e tente de novo.'
    return 'Não foi possível concluir agora. Verifique sua conexão e tente de novo.'
  }

  function go(m) {
    setMode(m)
    setStep(0)
    setErrors({})
    setFormError('')
    setF(EMPTY)
  }

  async function doLogin() {
    const e = {}
    if (!normalizeHandle(f.handle)) e.handle = 'Informe seu @usuário.'
    if (!f.password) e.password = 'Informe sua senha.'
    if (fail(e)) return
    setBusy(true)
    setFormError('')
    try {
      finish(await authApi.signIn({ handle: normalizeHandle(f.handle), password: f.password }))
    } catch (err) {
      setFormError(explain(err))
    } finally {
      setBusy(false)
    }
  }

  function next() {
    if (fail(validateStep(step, f, handleStatus))) return
    setStep((n) => n + 1)
  }

  async function doSignup() {
    if (fail(validateStep(3, f, handleStatus))) return
    setBusy(true)
    setFormError('')
    try {
      finish(await authApi.signUp(buildPayload(f)))
    } catch (err) {
      if (err?.code === 'HANDLE_TAKEN') {
        setHandleStatus('taken')
        setStep(0)
        setErrors({ handle: 'Este @usuário já está em uso. Tente outro.' })
      } else setFormError(explain(err))
    } finally {
      setBusy(false)
    }
  }

  const minor = isMinor(f.ageBand)
  const shown = results.filter((r) => r !== f.institution)
  const handleHint =
    handleStatus === 'checking' ? 'Verificando disponibilidade...'
    : handleStatus === 'free' ? '✓ @usuário disponível'
    : handleStatus === 'unknown' ? 'Não foi possível verificar agora; checamos de novo ao concluir.'
    : 'Letras minúsculas, números, ponto ou _. É assim que outros vão te encontrar.'

  const termsModal = (
    <Modal visible={!!terms} animationType={t.reduce ? 'none' : 'slide'} onRequestClose={() => setTerms(null)}>
      {terms ? <TermsScreen theme={t} initialTab={terms} onClose={() => setTerms(null)} /> : null}
    </Modal>
  )

  /* ----- aguardando responsável ----- */
  if (mode === 'pending') {
    return (
      <View style={[s.root, s.centerBox, { paddingTop: insets.top + 24 }]}>
        <Ionicons name="mail-open-outline" size={t.fs(56)} color={t.c.primary} />
        <Text style={s.h1} accessibilityRole="header">Falta a confirmação do responsável</Text>
        <Text style={s.lead}>Enviamos um e-mail para o responsável informado. Sua conta é ativada assim que ele confirmar.</Text>
        <Button label="VOLTAR AO INÍCIO" onPress={() => go('welcome')} />
      </View>
    )
  }

  /* ----- boas-vindas ----- */
  if (mode === 'welcome') {
    const translateY = bob.interpolate({ inputRange: [0, 1], outputRange: [0, -14] })
    return (
      <View style={[s.root, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24, paddingHorizontal: 24 }]}>
        <View style={s.welcomeTop}>
          <View style={s.stage} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Animated.Image source={DUO} style={{ width: 170, height: 170, transform: [{ translateY }] }} resizeMode="contain" accessibilityIgnoresInvertColors />
            <View style={{ marginTop: -6 }}>
              <PixelShadow progress={bob} />
            </View>
          </View>
          <Text style={[s.h1, { textAlign: 'center' }]} accessibilityRole="header">Que bom ter você aqui!</Text>
          <Text style={[s.lead, { textAlign: 'center', marginBottom: 0 }]}>Entre na sua conta ou crie uma nova para começar a jornada.</Text>
        </View>

        <View style={{ gap: 2 }}>
          <Button label="CRIAR CONTA" icon="person-add-outline" onPress={() => go('signup')} />
          <Button label="ENTRAR" kind="ghost" icon="log-in-outline" onPress={() => go('login')} />
          <View style={s.footer}>
            <Pressable onPress={() => setTerms('terms')} accessibilityRole="link" style={s.footLink}>
              <Text style={s.link}>Termos de Uso</Text>
            </Pressable>
            <Text style={s.hint}>·</Text>
            <Pressable onPress={() => setTerms('privacy')} accessibilityRole="link" style={s.footLink}>
              <Text style={s.link}>Privacidade</Text>
            </Pressable>
            <Text style={s.hint}>·</Text>
            <Pressable onPress={() => setTerms('credits')} accessibilityRole="link" style={s.footLink}>
              <Text style={s.link}>Créditos</Text>
            </Pressable>
          </View>
        </View>
        {termsModal}
      </View>
    )
  }

  /* ----- entrar / criar conta ----- */
  return (
    <KeyboardAvoidingView style={s.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 32 }} keyboardShouldPersistTaps="handled">
        <Pressable
          onPress={() => (mode === 'signup' && step > 0 ? setStep((n) => n - 1) : go('welcome'))}
          accessibilityRole="button"
          accessibilityLabel="Voltar"
          style={s.back}
        >
          <Ionicons name="arrow-back" size={t.fs(24)} color={t.c.inkSoft} />
        </Pressable>

        {mode === 'login' ? (
          <>
            <Text style={s.h1} accessibilityRole="header">Entrar</Text>
            <Text style={s.lead}>Bem-vindo de volta! Entre para continuar de onde parou.</Text>

            <Field label="@usuário" error={errors.handle}>
              <Input value={f.handle} onChangeText={set('handle')} autoCapitalize="none" textContentType="username" autoComplete="username" returnKeyType="next" error={errors.handle} accessibilityLabel="@usuário" />
            </Field>
            <Field label="Senha" error={errors.password}>
              <View>
                <Input value={f.password} onChangeText={set('password')} secureTextEntry={!showPass} autoCapitalize="none" textContentType="password" autoComplete="password" returnKeyType="go" onSubmitEditing={doLogin} error={errors.password} accessibilityLabel="Senha" />
                <Pressable onPress={() => setShowPass((v) => !v)} style={s.eye} accessibilityRole="button" accessibilityLabel={showPass ? 'Ocultar senha' : 'Mostrar senha'}>
                  <Ionicons name={showPass ? 'eye-off' : 'eye'} size={t.fs(22)} color={t.c.inkSoft} />
                </Pressable>
              </View>
            </Field>

            {formError ? <FormError text={formError} /> : null}
            <Button label="ENTRAR" onPress={doLogin} busy={busy} />
            <Button label="AINDA NÃO TENHO CONTA" kind="ghost" onPress={() => go('signup')} />
          </>
        ) : (
          <>
            <Text style={s.stepLabel} accessibilityLiveRegion="polite">Passo {step + 1} de 4</Text>
            <PixelBar step={step} total={4} />
            <Text style={s.h1} accessibilityRole="header">{STEP_TITLES[step]}</Text>

            {step === 0 && (
              <>
                <Field label="Nome" error={errors.name} hint="O nome que você quer que apareça para os outros.">
                  <Input value={f.name} onChangeText={set('name')} textContentType="nickname" returnKeyType="next" error={errors.name} accessibilityLabel="Nome" />
                </Field>
                <Field label="@usuário" error={errors.handle} hint={handleHint}>
                  <Input value={f.handle} onChangeText={set('handle')} autoCapitalize="none" returnKeyType="done" onSubmitEditing={next} error={errors.handle} accessibilityLabel="@usuário" />
                </Field>
              </>
            )}

            {step === 1 && (
              <>
                <Field
                  label="Em qual escola ou instituição você estuda ou já estudou?"
                  error={errors.institution}
                  hint="Pode ser a atual ou uma de antes. Busque na lista ou digite o nome completo."
                >
                  <Input
                    value={f.institution}
                    onChangeText={(v) => {
                      set('institution')(v)
                      if (f.noInstitution) setF((p) => ({ ...p, noInstitution: false }))
                    }}
                    editable={!f.noInstitution}
                    error={errors.institution}
                    returnKeyType="search"
                    accessibilityLabel="Escola ou instituição"
                  />
                  {shown.map((i) => (
                    <Pressable key={i} onPress={() => { set('institution')(i); setResults([]) }} style={s.suggest} accessibilityRole="button" accessibilityLabel={`Escolher ${i}`}>
                      <Ionicons name="school-outline" size={t.fs(18)} color={t.c.inkSoft} />
                      <Text style={s.suggestText}>{i}</Text>
                    </Pressable>
                  ))}
                </Field>
                <Check
                  checked={f.noInstitution}
                  onChange={(v) => {
                    setF((p) => ({ ...p, noInstitution: v, institution: v ? '' : p.institution }))
                    setErrors((p) => ({ ...p, institution: undefined }))
                  }}
                >
                  <Text style={s.checkText}>Prefiro não informar agora</Text>
                </Check>
                <View style={{ height: 16 }} />
                <Field label="Qual etapa de ensino?" error={errors.stage} hint="A que você está cursando ou a última que concluiu.">
                  <Choice label="Etapa de ensino" options={STAGES} value={f.stage} onChange={set('stage')} />
                </Field>
              </>
            )}

            {step === 2 && (
              <>
                <Field label="Faixa de idade" error={errors.ageBand} hint="Não pedimos sua data de nascimento. Usamos isso só para aplicar as proteções para menores.">
                  <Choice label="Faixa de idade" options={AGE_BANDS} value={f.ageBand} onChange={set('ageBand')} />
                </Field>
                <Field label="Senha" error={errors.password} hint="Mínimo de 8 caracteres.">
                  <View>
                    <Input value={f.password} onChangeText={set('password')} secureTextEntry={!showPass} autoCapitalize="none" textContentType="newPassword" error={errors.password} accessibilityLabel="Senha" />
                    <Pressable onPress={() => setShowPass((v) => !v)} style={s.eye} accessibilityRole="button" accessibilityLabel={showPass ? 'Ocultar senha' : 'Mostrar senha'}>
                      <Ionicons name={showPass ? 'eye-off' : 'eye'} size={t.fs(22)} color={t.c.inkSoft} />
                    </Pressable>
                  </View>
                </Field>
                <Field label="Confirmar senha" error={errors.confirm}>
                  <Input value={f.confirm} onChangeText={set('confirm')} secureTextEntry={!showPass} autoCapitalize="none" textContentType="newPassword" error={errors.confirm} accessibilityLabel="Confirmar senha" />
                </Field>
              </>
            )}

            {step === 3 && (
              <>
                <View style={s.review} accessible accessibilityLabel="Resumo dos seus dados">
                  <Row k="Nome" v={f.name.trim()} />
                  <Row k="@usuário" v={`@${normalizeHandle(f.handle)}`} />
                  <Row k="Instituição" v={f.noInstitution ? 'Não informada' : f.institution.trim()} />
                  <Row k="Etapa" v={STAGES.find((x) => x.id === f.stage)?.label} />
                  <Row k="Idade" v={AGE_BANDS.find((x) => x.id === f.ageBand)?.label} />
                </View>

                {minor ? (
                  <>
                    <View style={s.notice}>
                      <Ionicons name="shield-checkmark-outline" size={t.fs(22)} color={t.c.inkSoft} />
                      <Text style={s.noticeText}>
                        Por ter menos de 14 anos, sua conta só será ativada depois que um responsável confirmar por e-mail. Seu perfil fica privado.
                      </Text>
                    </View>
                    <Field label="E-mail do responsável" error={errors.guardianEmail}>
                      <Input value={f.guardianEmail} onChangeText={set('guardianEmail')} autoCapitalize="none" keyboardType="email-address" textContentType="emailAddress" error={errors.guardianEmail} accessibilityLabel="E-mail do responsável" />
                    </Field>
                  </>
                ) : (
                  <View style={s.notice}>
                    <Ionicons name="eye-outline" size={t.fs(22)} color={t.c.inkSoft} />
                    <Text style={s.noticeText}>
                      Seu perfil fica visível para outros jogadores: nome, @usuário, instituição, estrelas e conquistas.
                    </Text>
                  </View>
                )}

                <View style={s.docRow}>
                  <Pressable onPress={() => setTerms('terms')} accessibilityRole="link" style={s.docBtn}>
                    <Ionicons name="document-text-outline" size={t.fs(18)} color={t.c.blueInk} />
                    <Text style={s.link}>Ler Termos de Uso</Text>
                  </Pressable>
                  <Pressable onPress={() => setTerms('privacy')} accessibilityRole="link" style={s.docBtn}>
                    <Ionicons name="lock-closed-outline" size={t.fs(18)} color={t.c.blueInk} />
                    <Text style={s.link}>Ler Aviso de Privacidade</Text>
                  </Pressable>
                </View>

                <Check checked={f.accepted} onChange={set('accepted')} error={errors.accepted}>
                  <Text style={s.checkText}>Li e aceito os Termos de Uso e o Aviso de Privacidade.</Text>
                </Check>
                {errors.accepted ? (
                  <View style={s.errRow} accessibilityLiveRegion="polite">
                    <Ionicons name="alert-circle" size={t.fs(16)} color={t.c.errorInk} />
                    <Text style={s.errText}>{errors.accepted}</Text>
                  </View>
                ) : null}
                <Text style={s.hint}>
                  O aceite vale só para o que está descrito no Aviso de Privacidade. Para pedir acesso, correção ou exclusão dos seus dados: {CONTACT.email}.
                </Text>
              </>
            )}

            {formError ? <FormError text={formError} /> : null}
            <View style={{ height: 8 }} />
            {step < 3 ? <Button label="CONTINUAR" onPress={next} /> : <Button label="CRIAR CONTA" onPress={doSignup} busy={busy} />}
            {step === 0 && <Button label="JÁ TENHO CONTA" kind="ghost" onPress={() => go('login')} />}
          </>
        )}
      </ScrollView>
      {termsModal}
    </KeyboardAvoidingView>
  )
}

function makeStyles(t) {
  const c = t.c
  const f = t.fs
  const bw = t.bw
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: c.bg },
    centerBox: { alignItems: 'center', paddingHorizontal: 28, gap: 14, justifyContent: 'center' },
    welcomeTop: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
    stage: { height: 240, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
    h1: { fontSize: f(26), fontWeight: '900', color: c.ink, marginBottom: 6 },
    lead: { fontSize: f(15), lineHeight: f(22), fontWeight: '600', color: c.inkSoft, marginBottom: 18 },
    back: { width: t.touch, height: t.touch, alignItems: 'center', justifyContent: 'center', marginLeft: -10 },
    stepLabel: { fontSize: f(13), fontWeight: '800', color: c.muted, marginTop: 4 },
    field: { marginBottom: 16 },
    label: { fontSize: f(14), fontWeight: '800', color: c.ink, marginBottom: 6 },
    optional: { fontWeight: '600', color: c.muted },
    input: { minHeight: t.touch + 4, borderRadius: 4, borderWidth: bw + 1, borderColor: c.line, backgroundColor: c.card, paddingHorizontal: 14, fontSize: f(16), fontWeight: '600', color: c.ink },
    inputErr: { borderColor: c.errorInk },
    eye: { position: 'absolute', right: 4, top: 0, width: t.touch, height: t.touch + 4, alignItems: 'center', justifyContent: 'center' },
    hint: { fontSize: f(13), lineHeight: f(18), fontWeight: '600', color: c.muted, marginTop: 6 },
    errRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginTop: 6 },
    errText: { flex: 1, fontSize: f(13), fontWeight: '700', color: c.errorInk },
    choice: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: t.touch + 4, borderRadius: 4, borderWidth: bw + 1, borderColor: c.line, backgroundColor: c.card, paddingHorizontal: 14, paddingVertical: 8 },
    choiceOn: { borderColor: c.primary, backgroundColor: c.violetSoft },
    choiceText: { flex: 1, fontSize: f(15), fontWeight: '700', color: c.ink },
    suggest: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: t.touch, paddingHorizontal: 6 },
    suggestText: { flex: 1, fontSize: f(14), fontWeight: '600', color: c.inkSoft },
    check: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', borderRadius: 4, borderWidth: bw + 1, borderColor: c.line, backgroundColor: c.card, padding: 12, minHeight: t.touch + 4 },
    checkText: { fontSize: f(14), lineHeight: f(21), fontWeight: '700', color: c.ink },
    link: { color: c.blueInk, textDecorationLine: 'underline', fontWeight: '800', fontSize: f(14) },
    docRow: { gap: 4, marginVertical: 8 },
    docBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: t.touch },
    footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 6, flexWrap: 'wrap' },
    footLink: { minHeight: t.touch, justifyContent: 'center' },
    review: { borderRadius: 4, borderWidth: bw + 1, borderColor: c.line, backgroundColor: c.card, padding: 12, marginBottom: 16 },
    rv: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 6 },
    rvK: { fontSize: f(13), fontWeight: '700', color: c.muted },
    rvV: { flex: 1, textAlign: 'right', fontSize: f(14), fontWeight: '800', color: c.ink },
    notice: { flexDirection: 'row', gap: 10, backgroundColor: c.violetSoft, borderRadius: 4, padding: 12, marginBottom: 14, borderWidth: t.hc ? bw : 0, borderColor: c.line },
    noticeText: { flex: 1, fontSize: f(13), lineHeight: f(19), fontWeight: '700', color: c.ink },
    formErr: { flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: c.errorSoft, borderRadius: 4, padding: 12, marginBottom: 12, borderWidth: t.hc ? bw : 0, borderColor: c.errorInk },
    formErrText: { flex: 1, fontSize: f(14), fontWeight: '700', color: c.errorInk },
  })
}