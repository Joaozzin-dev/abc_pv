/**
 * Carregamento UnB/CIC em um arquivo só: mascote com sombra pixelada, barra no formato das letras U-N-B
 * que enche em blocos (coluna por coluna), banco de frases, hook de bootstrap e a tela.
 * Uso: const boot = useAppBootstrap(TASKS); <LoadingScreen status={boot.label} ready={boot.ready}
 *        error={boot.error} onRetry={boot.retry} onFinish={...} />
 *
 * - UMA frase por carregamento: sorteada ao abrir e fixa até a tela sair.
 * - A barra enche em passos de pixel e só fecha em 100% quando o app está pronto e o tempo mínimo passou.
 * - Céu de estrelas pixeladas piscando; no 100% as letras piscam e o mascote dá um pulo de comemoração.
 * - Imagem do mascote: src/assets/duo.png.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Animated, Easing, StyleSheet, useWindowDimensions } from 'react-native'
import { ResponsivePressable as Pressable, ResponsiveText as Text, ResponsiveView as View } from '../lib/themedRN'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useStore } from '../store/useStore'
import { useTheme } from './ProfileScreen'

const DUO = require('../assets/duo.png')

// Tempo mínimo na tela, para dar tempo de ler a frase e apreciar o mascote.
const MIN_MS = 9000

/* ---------- frases (adicione novas aqui) ---------- */
// Para adicionar frases, basta incluir um item no array. Nenhum componente precisa mudar.
const LOADING_PHRASES = [
  'A cada 10 alunos do CIC, 9 indicam o app. O décimo só tá ocupado e esqueceu de avaliar.',
  'Sim, ainda estamos carregando. Aproveita pra piscar.',
  'O baiano disse que era rapidinho. Ele mentiu.',
  'Se você está lendo isso, pelo menos uma coisa está funcionando.',
  'Aqui, aqui, aqui... funciona, por favorrrrrrrr!',
  'Você não precisa saber tudo. Só precisa continuar descobrindo.',
  'Ainda não entendeu? Beleza. É pra isso que você está aqui.',
  'Ninguém nasce sabendo depurar código igual o baiano. Alguns nascem derrubando coisas.',
  'Vai no seu ritmo. O código não vai fugir. Provavelmente.',
  'Até o computador precisa de um tempinho.',
  'Se tudo der certo, foi lógica. Se der errado, foi aprendizado.',
  'Você esperou até aqui. Agora o baiano tá com vergonha de demorar.',
  'O baiano fez isso aqui funcionar e agora tem medo de mexer.',
  'Um erro não define você. Mas o baiano gostaria de conversar sobre esse ponto e vírgula.',
]

const KEY = 'loading:recentPhrases'

/** Sorteia uma frase que não esteja entre as últimas usadas (guardadas entre aberturas do app). */
async function pickPhrase(list = LOADING_PHRASES) {
  let recent = []
  try {
    recent = JSON.parse((await AsyncStorage.getItem(KEY)) || '[]')
  } catch (_) {}
  const keep = Math.min(5, Math.floor(list.length / 2))
  const pool = list.filter((p) => !recent.includes(p))
  const source = pool.length ? pool : list
  const phrase = source[Math.floor(Math.random() * source.length)]
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify([phrase, ...recent].slice(0, keep)))
  } catch (_) {}
  return phrase
}

function greetingFor(name) {
  const h = new Date().getHours()
  const hi = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'
  return name ? `${hi}, ${name}!` : `${hi}!`
}

/* ---------- bootstrap ---------- */

/**
 * Executa as tarefas reais de inicialização em paralelo.
 * tasks: [{ label, run: async () => {}, weight?: number, optional?: boolean }]
 * Defina o array fora do componente (referência estável).
 */
export function useAppBootstrap(tasks) {
  const [st, setSt] = useState({ progress: 0, label: tasks[0]?.label ?? '', ready: false, error: null, attempt: 0 })

  useEffect(() => {
    let alive = true
    const total = tasks.reduce((a, t) => a + (t.weight ?? 1), 0)
    let doneW = 0
    const pending = new Set(tasks.map((t) => t.label))

    async function run(t) {
      try {
        await t.run()
      } catch (e) {
        if (!t.optional) throw e
      }
      if (!alive) return
      doneW += t.weight ?? 1
      pending.delete(t.label)
      setSt((p) => ({ ...p, progress: doneW / total, label: [...pending][0] ?? 'Tudo pronto' }))
    }

    setSt((p) => ({ ...p, progress: 0, ready: false, error: null }))
    Promise.all(tasks.map(run))
      .then(() => alive && setSt((p) => ({ ...p, progress: 1, ready: true })))
      .catch((error) => alive && setSt((p) => ({ ...p, error })))
    return () => {
      alive = false
    }
  }, [st.attempt])

  const retry = () => setSt((p) => ({ ...p, attempt: p.attempt + 1 }))
  return { ...st, retry }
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
function PixelBox({ fill, edge, shadow, style, pad = PX * 2, children, pressed }) {
  return (
    <View style={[{ paddingBottom: PX }, style]}>
      <View style={{ transform: [{ translateY: pressed ? PX : 0 }] }}>
        {shadow && !pressed ? <Shape color={shadow} top={PX} /> : null}
        <Shape color={edge} />
        <Shape color={fill} inset={PX} />
        <View style={{ padding: pad }}>{children}</View>
      </View>
    </View>
  )
}

// Sombra pixelada no chão: elipse em degraus que encolhe e clareia quando o mascote sobe.
function PixelShadow({ progress, width }) {
  const rows = [0.3, 0.5, 0.62, 0.5, 0.3]
  const scale = progress.interpolate({ inputRange: [0, 1], outputRange: [1, 0.78] })
  const opacity = progress.interpolate({ inputRange: [0, 1], outputRange: [0.3, 0.15] })
  return (
    <Animated.View style={{ position: 'absolute', bottom: 0, alignItems: 'center', opacity, transform: [{ scaleX: scale }] }}>
      {rows.map((w, i) => (
        <View key={i} style={{ width: Math.round((w * width) / PX) * PX, height: PX, backgroundColor: '#000' }} />
      ))}
    </Animated.View>
  )
}

// Estrela pixelada (cruz de 5 quadradinhos) que pisca em saltos secos, sem fade.
function Star({ x, y, u, delay, color, still }) {
  const o = useRef(new Animated.Value(still ? 0.5 : 0.15)).current
  useEffect(() => {
    if (still) return
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(o, { toValue: 1, duration: 0, useNativeDriver: true }),
        Animated.delay(650),
        Animated.timing(o, { toValue: 0.45, duration: 0, useNativeDriver: true }),
        Animated.delay(700),
        Animated.timing(o, { toValue: 0.15, duration: 0, useNativeDriver: true }),
        Animated.delay(900),
      ])
    )
    loop.start()
    return () => loop.stop()
  }, [still])
  const sq = (l, t) => <View style={{ position: 'absolute', left: l * u, top: t * u, width: u, height: u, backgroundColor: color }} />
  return (
    <Animated.View style={{ position: 'absolute', left: x, top: y, width: u * 3, height: u * 3, opacity: o }}>
      {sq(1, 0)}
      {sq(0, 1)}
      {sq(1, 1)}
      {sq(2, 1)}
      {sq(1, 2)}
    </Animated.View>
  )
}

// Céu: posições fixas (em %), tamanhos e atrasos diferentes para não piscarem juntas.
const SKY = [
  [8, 6, 3, 0], [78, 5, 4, 600], [90, 14, 3, 1200], [20, 15, 4, 1800], [52, 9, 3, 2400],
  [5, 34, 3, 900], [93, 38, 4, 300], [14, 55, 3, 1500], [86, 60, 3, 2100], [30, 72, 4, 700],
  [70, 76, 3, 1900], [47, 85, 3, 400], [10, 88, 4, 2600], [91, 90, 3, 1000],
]
function Starfield({ color, still }) {
  const { width, height } = useWindowDimensions()
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {SKY.map(([x, y, u, d], i) => (
        <Star key={i} x={(x / 100) * (width - 24)} y={(y / 100) * height} u={u === 4 ? 4 : 3} delay={d} color={color} still={still} />
      ))}
    </View>
  )
}

/* ---------- barra em forma de U N B ---------- */

// As próprias letras são a barra: formas sólidas em grade 7x8, preenchidas da esquerda para a direita,
// uma coluna de pixels por vez (sem preenchimento "liso").
const GLYPHS = {
  U: ['XX...XX', 'XX...XX', 'XX...XX', 'XX...XX', 'XX...XX', 'XX...XX', 'XXX.XXX', '.XXXXX.'],
  N: ['XX...XX', 'XXX..XX', 'XXXX.XX', 'XX.XXXX', 'XX..XXX', 'XX...XX', 'XX...XX', 'XX...XX'],
  B: ['XXXXXX.', 'XX...XX', 'XX...XX', 'XXXXXX.', 'XX...XX', 'XX...XX', 'XX...XX', 'XXXXXX.'],
}
const WORD = 'UNB'
const GW = 7
const SPACE = 2
const ROWS = 8
const COLS = WORD.length * GW + (WORD.length - 1) * SPACE

// Une células vizinhas da mesma linha em "trechos" (menos views, sem emendas visíveis).
const RUNS = []
WORD.split('').forEach((ch, li) =>
  GLYPHS[ch].forEach((row, r) => {
    let start = -1
    for (let c = 0; c <= GW; c++) {
      const on = c < GW && row[c] === 'X'
      if (on && start < 0) start = c
      if (!on && start >= 0) {
        RUNS.push({ key: `${ch}${r}${start}`, row: r, col: li * (GW + SPACE) + start, len: c - start })
        start = -1
      }
    }
  })
)

/** progress: Animated.Value de 0 a 1. Decorativo: o leitor de tela lê a barra no componente pai. */
function UnbProgressBar({ progress, colors }) {
  const { width } = useWindowDimensions()
  const size = Math.max(6, Math.floor(Math.min(width - 96, 320) / COLS))
  const depth = Math.max(3, Math.round(size * 0.4))

  // Largura em degraus: cada coluna "acende" de uma vez quando o progresso chega nela.
  const fills = useMemo(
    () =>
      RUNS.map((r) => {
        const input = [-1]
        const output = [0]
        for (let k = 1; k <= r.len; k++) {
          const x = (r.col + k - 1) / COLS
          input.push(x - 0.0001, x)
          output.push((k - 1) * size, k * size)
        }
        return progress.interpolate({ inputRange: input, outputRange: output, extrapolate: 'clamp' })
      }),
    [progress, size]
  )

  return (
    <View style={{ width: size * COLS, height: size * ROWS + depth }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {/* base escura: dá o contorno e a "espessura" das letras */}
      {RUNS.map((r) => (
        <View key={`s${r.key}`} style={{ position: 'absolute', left: r.col * size, top: r.row * size + depth, width: r.len * size, height: size, backgroundColor: colors.ink }} />
      ))}
      {/* letras vazias + preenchimento em degraus */}
      {RUNS.map((r, i) => (
        <View key={r.key} style={{ position: 'absolute', left: r.col * size, top: r.row * size, width: r.len * size, height: size, backgroundColor: colors.line, overflow: 'hidden' }}>
          <Animated.View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: fills[i], backgroundColor: colors.progress }}>
            <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: Math.max(2, size * 0.2), backgroundColor: 'rgba(255,255,255,0.4)' }} />
          </Animated.View>
        </View>
      ))}
    </View>
  )
}

/* ---------- tela ---------- */
const cache = new WeakMap()
function stylesFor(t) {
  let s = cache.get(t)
  if (!s) {
    s = makeStyles(t)
    cache.set(t, s)
  }
  return s
}

export default function LoadingScreen({ status = 'Carregando', ready = false, error = null, onRetry, onFinish, minMs = MIN_MS }) {
  const insets = useSafeAreaInsets()
  const { height } = useWindowDimensions()
  const t = useTheme()
  const s = stylesFor(t)
  const account = useStore((st) => st.account)
  const storeName = useStore((st) => st.displayName)

  const first = String(account?.name || storeName || '').trim().split(' ')[0]
  const mascot = Math.min(170, Math.round(height * 0.2))

  const anim = useRef(new Animated.Value(0)).current
  const fade = useRef(new Animated.Value(0)).current
  const bob = useRef(new Animated.Value(0)).current
  const hop = useRef(new Animated.Value(0)).current // pulo de comemoração
  const flash = useRef(new Animated.Value(1)).current // letras piscam no 100%
  const finishedRef = useRef(false)
  const startRef = useRef(Date.now())
  const [pct, setPct] = useState(0)
  const [cursor, setCursor] = useState(true) // cursor piscando "_" ao lado do status
  const [phrase, setPhrase] = useState(null) // sorteada uma vez; não muda enquanto a tela estiver aberta

  useEffect(() => {
    const id = anim.addListener(({ value }) => setPct(Math.round(value * 100)))
    return () => anim.removeListener(id)
  }, [anim])

  useEffect(() => {
    if (t.reduce) return
    const id = setInterval(() => setCursor((v) => !v), 500)
    return () => clearInterval(id)
  }, [t.reduce])

  // Sorteia UMA frase e a exibe com um fade suave.
  useEffect(() => {
    let alive = true
    pickPhrase().then((p) => {
      if (!alive) return
      setPhrase(p)
      Animated.timing(fade, { toValue: 1, duration: t.reduce ? 0 : 500, useNativeDriver: true }).start()
    })
    return () => {
      alive = false
    }
  }, [])

  // Mascote "respirando" (desligado com movimento reduzido).
  useEffect(() => {
    if (t.reduce) return
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(bob, { toValue: 0, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ])
    )
    loop.start()
    return () => loop.stop()
  }, [t.reduce])

  // A barra sobe até 96% e espera o app ficar pronto.
  useEffect(() => {
    if (error) return
    const a = Animated.timing(anim, {
      toValue: 0.96,
      duration: t.reduce ? 0 : minMs * 0.9,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: false,
    })
    a.start()
    return () => a.stop()
  }, [error, t.reduce, minMs])

  // 100%: letras piscam 3 vezes e o mascote pula duas vezes.
  function celebrate() {
    Animated.sequence(
      [0, 1, 2].flatMap(() => [
        Animated.timing(flash, { toValue: 0.2, duration: 0, useNativeDriver: true }),
        Animated.delay(110),
        Animated.timing(flash, { toValue: 1, duration: 0, useNativeDriver: true }),
        Animated.delay(110),
      ])
    ).start()
    Animated.sequence(
      [0, 1].flatMap(() => [
        Animated.timing(hop, { toValue: -34, duration: 190, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(hop, { toValue: 0, duration: 190, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      ])
    ).start()
  }

  // Pronto + tempo mínimo cumprido → fecha em 100%, respira um instante e segue.
  useEffect(() => {
    if (!ready || error) return
    const wait = Math.max(0, minMs - (Date.now() - startRef.current))
    const id = setTimeout(() => {
      Animated.timing(anim, { toValue: 1, duration: t.reduce ? 0 : 450, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(({ finished }) => {
        if (finished && !finishedRef.current) {
          finishedRef.current = true
          if (!t.reduce) celebrate()
          setTimeout(() => onFinish?.(), t.reduce ? 0 : 1100)
        }
      })
    }, wait)
    return () => clearTimeout(id)
  }, [ready, error, t.reduce, minMs])

  const translateY = bob.interpolate({ inputRange: [0, 1], outputRange: [0, -14] })

  return (
    <View style={[s.root, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}>
      <Starfield color={t.c.primary} still={t.reduce} />
      <View style={s.center}>
        <Text style={s.hello} accessibilityRole="header">{greetingFor(first)}</Text>

        <View style={{ height: mascot * 1.2, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', marginBottom: 6 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Animated.Image source={DUO} style={{ width: mascot, height: mascot, transform: [{ translateY }, { translateY: hop }] }} resizeMode="contain" accessibilityIgnoresInvertColors />
          <PixelShadow progress={bob} width={mascot} />
        </View>

        <Animated.View accessible accessibilityRole="progressbar" accessibilityLabel="Carregando o aplicativo" accessibilityValue={{ min: 0, max: 100, now: pct }} style={{ opacity: flash }}>
          <UnbProgressBar progress={anim} colors={t.c} />
        </Animated.View>

        {error ? (
          <View style={s.errorBox} accessibilityLiveRegion="assertive">
            <Text style={s.errorTitle}>Não deu para iniciar o app</Text>
            <Text style={s.status}>Verifique sua conexão e tente de novo.</Text>
            <Pressable onPress={onRetry} accessibilityRole="button" accessibilityLabel="Tentar de novo" style={{ marginTop: 6 }}>
              {({ pressed }) => (
                <PixelBox fill={t.c.primary} edge={t.c.primaryDark} shadow={t.c.primaryDark} pressed={pressed}>
                  <View style={{ minHeight: t.touch - 8, paddingHorizontal: 12, justifyContent: 'center' }}>
                    <Text style={s.btnText}>TENTAR DE NOVO</Text>
                  </View>
                </PixelBox>
              )}
            </Pressable>
          </View>
        ) : (
          <>
            <Text style={s.pct}>{pct}%</Text>
            <Text style={s.status} accessibilityLiveRegion="polite">
              {status}
              <Text style={{ opacity: cursor ? 1 : 0 }}>_</Text>
            </Text>
          </>
        )}
      </View>

      <PixelBox fill={t.c.card} edge={t.c.line} shadow={t.c.line} pad={PX * 3} style={{ minHeight: 104 }}>
        <View style={{ minHeight: 64, justifyContent: 'center' }}>
          <Animated.Text style={[s.phrase, { opacity: fade }]} accessibilityRole="text">{phrase}</Animated.Text>
        </View>
      </PixelBox>
    </View>
  )
}

function makeStyles(t) {
  const c = t.c
  const f = t.fs
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: c.bg, paddingHorizontal: 24 },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14 },
    hello: { fontSize: f(24), fontWeight: '900', color: c.ink, textAlign: 'center' },
    pct: { fontSize: f(28), fontWeight: '900', color: c.ink, letterSpacing: 2 },
    status: { fontSize: f(15), fontWeight: '700', color: c.muted, textAlign: 'center' },
    phrase: { fontSize: f(16), lineHeight: f(24), fontWeight: '700', color: c.inkSoft, textAlign: 'center' },
    errorBox: { alignItems: 'center', gap: 10, marginTop: 8 },
    errorTitle: { fontSize: f(18), fontWeight: '900', color: c.ink },
    btnText: { color: c.onPrimary, fontWeight: '900', fontSize: f(15), letterSpacing: 1 },
  })
}