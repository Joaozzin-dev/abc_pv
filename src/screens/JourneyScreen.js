/**
 * Jornada — trilha amigável para ensino médio, em pixel art.
 * Caminho em S + Duo pulando (com sombra pixelada) + revisão didática no Duo.
 *
 * Detalhes: céu de estrelas piscando, seta quicando na missão atual, trilha que "marcha" até a próxima fase,
 * brilho nas fases concluídas, Duo que muda de fala e placar que conta os pontos ao abrir.
 * Visual: caixas com cantos em degrau e sombra dura, nós quadrados que afundam ao toque,
 * estrelas e trilha em pixels, barra de progresso em blocos que enche ao abrir a tela.
 *
 * Tema: todas as cores vêm de useTheme() (claro, escuro e alto contraste), igual ao Perfil.
 * Por isso a tela usa View/Text/Pressable do react-native e não o themedRN, para não
 * ter duas camadas mexendo nas mesmas cores.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { StyleSheet, Image, Animated, Easing, Dimensions, Modal } from 'react-native'
import { ResponsiveView as View, ResponsiveText as Text, ResponsivePressable as Pressable, ResponsiveScrollView as ScrollView } from '../lib/themedRN'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import { useStore } from '../store/useStore'
import {
  CHAPTERS,
  VALE,
  chapterStatus,
  isValeUnlocked,
  nextPlayable,
  totalStars,
} from '../lib/unlocks'
import { sfx } from '../lib/sounds'
import { bgm } from '../lib/bgm'
import { totalXp, cargoFor } from '../lib/xp'
import { useTheme } from './ProfileScreen'
import { C } from '../lib/colors'
import {
  loadLearningMemory,
  useLearningMemory,
  hasReviewAvailable,
  phasesNeedingReview,
  clearPhaseReview,
  logReviewCloud,
} from '../fases/learningMemory'

const DUO = require('../assets/duo.png')
const { width: W } = Dimensions.get('window')

/** Paleta da tela a partir do tema atual (tudo vem de lib/colors.js). */
function makePalette(t) {
  const c = t.c
  return {
    bg: c.bg,
    paper: c.card,
    ink: c.ink,
    inkSoft: c.inkSoft,
    muted: c.muted,
    line: c.line,
    primary: c.primary,
    primaryDark: c.primaryDark,
    onPrimary: c.onPrimary,
    progress: c.progress,
    success: c.success,
    successDark: c.successDark,
    successSoft: c.successSoft,
    successInk: c.successInk,
    orange: c.orange,
    orangeSoft: c.orangeSoft,
    violet: c.violet,
    violetSoft: c.violetSoft,
    violetEdge: c.violetLine,
    blueSoft: c.blueSoft,
    yellow: c.yellow,
    lockFace: c.lockFace,
    lockEdge: c.lockEdge,
    lockIcon: c.lockIcon,
    lockCard: c.lockCard,
    trail: c.lockEdge,
    overlay: c.scrim,
    faceInk: C.codeEdge, // ícone/texto sobre cores vivas (nó atual): escuro nos três temas
  }
}

function sideForIndex(i) {
  const sides = ['center', 'right', 'left', 'right', 'left', 'right']
  return sides[i % sides.length]
}

function shiftFor(side) {
  const max = Math.min(72, W * 0.18)
  if (side === 'left') return -max
  if (side === 'right') return max
  return 0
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

// Botão pixelado: afunda ao tocar.
function PixelBtn({ label, icon, onPress, fill, edge, shadow, ink, size = 15, minHeight = 44, style, accessibilityLabel, disabled }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || label}
      style={[{ marginTop: 8 }, style]}
    >
      {({ pressed }) => (
        <PixelBox fill={fill} edge={edge} shadow={shadow} pressed={pressed} pad={PX}>
          <View style={{ minHeight, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 8 }}>
            {icon ? <Ionicons name={icon} size={size + 3} color={ink} /> : null}
            <Text style={{ color: ink, fontWeight: '900', fontSize: size, textAlign: 'center' }}>{label}</Text>
          </View>
        </PixelBox>
      )}
    </Pressable>
  )
}

// Sombra pixelada no chão (elipse em degraus). scale/opacity podem ser números ou Animated.
function PixelShadow({ width, scale = 1, opacity = 0.3 }) {
  const rows = [0.3, 0.55, 0.7, 0.55, 0.3]
  return (
    <Animated.View style={{ alignItems: 'center', opacity, transform: [{ scaleX: scale }] }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {rows.map((w, i) => (
        <View key={i} style={{ width: Math.round((w * width) / 2) * 2, height: 3, backgroundColor: '#000' }} />
      ))}
    </Animated.View>
  )
}

// Barra em blocos. Com animate, enche um bloco por vez ao mudar o valor.
function PixelBar({ blocks, filled, height = 14, fill, empty, edge, reduce, animate = true, speed = 40 }) {
  const [shown, setShown] = useState(reduce || !animate ? filled : 0)
  const timer = useRef(null)
  useEffect(() => {
    clearInterval(timer.current)
    if (reduce || !animate) return setShown(filled)
    timer.current = setInterval(() => {
      setShown((n) => {
        if (n === filled) {
          clearInterval(timer.current)
          return n
        }
        return n + (n < filled ? 1 : -1)
      })
    }, speed) // ms por bloco: quanto maior, mais lento
    return () => clearInterval(timer.current)
  }, [filled, reduce, animate, speed])
  return (
    <PixelBox fill={empty} edge={edge} pad={PX} style={{ marginTop: 12 }}>
      <View style={{ flexDirection: 'row', gap: 2, height }}>
        {Array.from({ length: blocks }).map((_, i) => {
          const on = i < shown
          return (
            <View key={i} style={{ flex: 1, backgroundColor: on ? fill : edge, opacity: on ? 1 : 0.25 }}>
              {on ? (
                <>
                  <View style={{ height: 3, backgroundColor: 'rgba(255,255,255,0.4)' }} />
                  <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 3, backgroundColor: 'rgba(0,0,0,0.2)' }} />
                </>
              ) : null}
            </View>
          )
        })}
      </View>
    </PixelBox>
  )
}

// Estrela em pixels (grade 5x5).
const STAR = ['..X..', '.XXX.', 'XXXXX', '.XXX.', '.X.X.']
function PixelStar({ on, color, off, u = 3 }) {
  return (
    <View style={{ width: u * 5, height: u * 5 }}>
      {STAR.map((row, r) =>
        row.split('').map((ch, c) =>
          ch === 'X' ? <View key={`${r}${c}`} style={{ position: 'absolute', left: c * u, top: r * u, width: u, height: u, backgroundColor: on ? color : off }} /> : null
        )
      )}
    </View>
  )
}

// Brilho em cruz de pixels que pisca em saltos secos (sem fade).
function Twinkle({ u = 3, color, delay = 0, still, style, fast }) {
  const o = useRef(new Animated.Value(still ? 0.6 : 0.15)).current
  useEffect(() => {
    if (still) return undefined
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(o, { toValue: 1, duration: 0, useNativeDriver: true }),
        Animated.delay(fast ? 80 : 600),
        Animated.timing(o, { toValue: 0.45, duration: 0, useNativeDriver: true }),
        Animated.delay(fast ? 80 : 600),
        Animated.timing(o, { toValue: 0.15, duration: 0, useNativeDriver: true }),
        Animated.delay(fast ? 50 : 900),
      ])
    )
    loop.start()
    return () => loop.stop()
  }, [still, fast])
  const sq = (l, t) => <View style={{ position: 'absolute', left: l * u, top: t * u, width: u, height: u, backgroundColor: color }} />
  return (
    <Animated.View pointerEvents="none" style={[{ width: u * 3, height: u * 3, opacity: o }, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {sq(1, 0)}
      {sq(0, 1)}
      {sq(1, 1)}
      {sq(2, 1)}
      {sq(1, 2)}
    </Animated.View>
  )
}

// Céu fixo atrás da trilha: poucas estrelas, bem discretas.
const SKY = [[6, 30, 3, 0], [90, 36, 4, 900], [12, 52, 3, 1700], [84, 60, 3, 400], [8, 76, 4, 2300], [92, 84, 3, 1300], [48, 44, 3, 2000]]
function Starfield({ color, still }) {
  const { width, height } = Dimensions.get('window')
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {SKY.map(([x, y, u, d], i) => (
        <Twinkle key={i} u={u} delay={d} color={color} still={still} style={{ position: 'absolute', left: (x / 100) * (width - 24), top: (y / 100) * height }} />
      ))}
    </View>
  )
}

// Seta de pixels que quica em dois quadros, apontando a missão atual.
function BounceArrow({ color, reduce }) {
  const y = useRef(new Animated.Value(0)).current
  useEffect(() => {
    if (reduce) return undefined
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(y, { toValue: -PX, duration: 0, useNativeDriver: true }),
        Animated.delay(380),
        Animated.timing(y, { toValue: 0, duration: 0, useNativeDriver: true }),
        Animated.delay(380),
      ])
    )
    loop.start()
    return () => loop.stop()
  }, [reduce])
  return (
    <Animated.View
      style={{ position: 'absolute', top: -18, alignSelf: 'center', alignItems: 'center', transform: [{ translateY: y }] }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {[20, 12, 4].map((w, i) => (
        <View key={i} style={{ width: w, height: PX, backgroundColor: color }} />
      ))}
    </Animated.View>
  )
}

// Balão do Duo: a fala muda de tempos em tempos.
const DUO_SAYS = ['aqui!', 'bora!', 'vem!', 'partiu?']
function DuoBubble({ n, reduce, hot, p }) {
  const [i, setI] = useState(0)
  useEffect(() => {
    if (reduce) return undefined
    const id = setInterval(() => setI((v) => (v + 1) % DUO_SAYS.length), 2600)
    return () => clearInterval(id)
  }, [reduce])
  return (
    <View style={[n.bubble, hot && { backgroundColor: p.orange }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Text style={[n.bubbleText, hot && { color: p.faceInk }]}>{hot ? 'vai!!' : DUO_SAYS[i]}</Text>
    </View>
  )
}

// Caminho entre as fases: na fase atual, um quadradinho acende por vez, "marchando" para a próxima.
function Trail({ n, done, current, color, p, reduce }) {
  const [on, setOn] = useState(0)
  useEffect(() => {
    if (!current || reduce) return undefined
    const id = setInterval(() => setOn((v) => (v + 1) % 4), 330)
    return () => clearInterval(id)
  }, [current, reduce])
  const base = done ? p.success : current ? color : p.trail
  return (
    <View style={n.trail} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {[0, 1, 2].map((k) => (
        <View key={k} style={[n.dot, { backgroundColor: base, opacity: done ? 1 : current ? (reduce || on === k + 1 || on === 0 ? 1 : 0.35) : 0.5 }]} />
      ))}
    </View>
  )
}

// Só à noite (a partir das 18h de Brasília, até as 6h) o céu ganha estrelas.
// Brasília é UTC-3 o ano todo (sem horário de verão), então não depende de Intl/fuso do aparelho.
const isNightBR = () => {
  const h = (new Date().getUTCHours() + 21) % 24
  return h >= 18 || h < 6
}
function useIsNight() {
  const [night, setNight] = useState(isNightBR)
  useEffect(() => {
    const id = setInterval(() => setNight(isNightBR()), 60000)
    return () => clearInterval(id)
  }, [])
  return night
}

// A barra de progresso só enche animada na primeira vez que a tela abre com o app; depois fica parada.
let introPlayed = false

/* =====================================================================
 *  TRILHA
 * ===================================================================== */
function JumpingDuo({ flip, reduce, p, fast }) {
  const y = useRef(new Animated.Value(0)).current
  const rot = useRef(new Animated.Value(0)).current

  useEffect(() => {
    if (reduce) return undefined
    // empolgado (tocou no desafio): pulos mais altos, bem mais rápidos e sem pausa
    const d = fast ? 100 : 280
    const h = fast ? -26 : -16
    const loop = Animated.loop(
      Animated.sequence([
        Animated.parallel([
          Animated.timing(y, { toValue: h, duration: d, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
          Animated.timing(rot, { toValue: 1, duration: d, useNativeDriver: true }),
        ]),
        Animated.parallel([
          Animated.timing(y, { toValue: 0, duration: d, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
          Animated.timing(rot, { toValue: 0, duration: d, useNativeDriver: true }),
        ]),
        Animated.delay(fast ? 0 : 520),
      ])
    )
    loop.start()
    return () => loop.stop()
  }, [y, rot, reduce, fast])

  const spin = rot.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-8deg'] })
  // a sombra encolhe e clareia quando o Duo está no ar
  const sScale = y.interpolate({ inputRange: [-26, 0], outputRange: [0.55, 1] })
  const sOpacity = y.interpolate({ inputRange: [-26, 0], outputRange: [0.1, 0.3] })

  return (
    <View style={{ alignItems: 'center' }}>
      {fast ? (
        <>
          <Twinkle fast u={3} color={p.yellow} delay={0} style={{ position: 'absolute', left: -10, top: 0 }} />
          <Twinkle fast u={4} color={p.orange} delay={60} style={{ position: 'absolute', right: -12, top: -6 }} />
          <Twinkle fast u={3} color={p.orange} delay={30} style={{ position: 'absolute', left: -8, top: 36 }} />
          <Twinkle fast u={3} color={p.yellow} delay={110} style={{ position: 'absolute', right: -8, top: 38 }} />
        </>
      ) : null}
      <Animated.View style={{ transform: [{ translateY: y }, { rotate: spin }, { scaleX: flip ? -1 : 1 }] }}>
        <Image source={DUO} style={{ width: 62, height: 62 }} resizeMode="contain" accessibilityIgnoresInvertColors />
      </Animated.View>
      <View style={{ marginTop: -4 }}>
        <PixelShadow width={46} scale={sScale} opacity={sOpacity} />
      </View>
    </View>
  )
}

function PathNode({ item, status, starsN, onPress, isLast, side, showDuo, onLayoutY, p, n, reduce, excited }) {
  const t = useTheme()
  const locked = status === 'locked'
  const done = status === 'done'
  const current = status === 'current'
  const shift = shiftFor(side)
  const duoLeft = side !== 'left'

  const face = locked ? p.lockFace : done ? p.success : current ? item.color : p.paper
  const border = locked ? p.lockEdge : done ? p.successDark : item.color
  const edge = current ? p.ink : border // o nó atual ganha contorno forte
  const iconColor = locked ? p.lockIcon : done ? p.faceInk : current ? p.faceInk : p.ink

  const hot = excited && showDuo // só o Duo desta fase fica empolgado
  const duo = (flip) => (
    <View style={n.duoBox}>
      <JumpingDuo flip={flip} reduce={reduce} p={p} fast={hot} />
      <DuoBubble n={n} reduce={reduce} hot={hot} p={p} />
    </View>
  )

  return (
    <View style={n.wrap} onLayout={(e) => onLayoutY && onLayoutY(e.nativeEvent.layout.y)}>
      <View style={[n.row, { transform: [{ translateX: shift }] }]}>
        {showDuo && duoLeft ? duo(false) : null}

        <View style={{ alignItems: 'center' }}>
        {current && !locked ? <BounceArrow color={p.ink} reduce={reduce} /> : null}
        {done ? <Twinkle u={3} color={p.yellow} delay={(String(item.id).length * 450) % 1800} still={reduce} style={{ position: 'absolute', top: -8, right: -10, zIndex: 2 }} /> : null}
        <Pressable
          onPress={onPress}
          disabled={locked}
          accessibilityRole="button"
          accessibilityLabel={`${item.title}. ${locked ? 'Bloqueada' : done ? 'Concluída' : current ? 'Em andamento' : 'Disponível'}`}
          accessibilityState={{ disabled: locked }}
          style={{ opacity: locked ? 0.85 : 1 }}
        >
          {({ pressed }) => (
            <PixelBox fill={face} edge={edge} shadow={edge} pressed={pressed} pad={0}>
              <View style={{ width: 76, height: 72, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={locked ? 'lock-closed' : done ? 'checkmark' : item.icon || 'flag'} size={t.fs(30)} color={iconColor} />
              </View>
            </PixelBox>
          )}
        </Pressable>
        </View>

        {showDuo && !duoLeft ? duo(true) : null}
      </View>

      <PixelBox fill={locked ? p.lockCard : p.paper} edge={border} shadow={border} pad={12} style={{ marginTop: 10, width: Math.min(280, W - 48) }}>
        <Text style={[n.cardTag, { color: locked ? p.muted : item.color }]}>
          {done ? 'CONCLUÍDA' : current ? 'EM ANDAMENTO' : locked ? 'BLOQUEADA' : 'FASE'}
        </Text>
        <Text style={[n.cardTitle, locked && { color: p.muted }]}>{item.title}</Text>
        <Text style={n.cardSub}>{item.subtitle || item.short || item.blurb || ''}</Text>
        {done ? (
          <View style={n.stars} accessibilityLabel={`${starsN} de 3 estrelas`}>
            {[1, 2, 3].map((k) => (
              <PixelStar key={k} on={k <= starsN} color={p.yellow} off={p.line} />
            ))}
          </View>
        ) : null}
        {current && !locked ? (
          <PixelBtn label="Entrar na missão" icon="play" onPress={onPress} fill={item.color} edge={p.ink} shadow={p.ink} ink={p.faceInk} size={t.fs(14)} minHeight={Math.max(36, t.touch - 10)} />
        ) : null}
      </PixelBox>

      {!isLast ? <Trail n={n} done={done} current={current && !locked} color={item.color} p={p} reduce={reduce} /> : null}
    </View>
  )
}

const nodeStyles = (p, f) =>
  StyleSheet.create({
    wrap: { width: '100%', alignItems: 'center', marginBottom: 4 },
    row: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', minHeight: 104, paddingTop: 16 },
    duoBox: { alignItems: 'center', marginHorizontal: 6, marginBottom: 4 },
    // o balão inverte com o tema: fundo = cor do texto, texto = cor do fundo da tela
    bubble: { marginTop: 2, backgroundColor: p.ink, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 3 },
    bubbleText: { color: p.bg, fontWeight: '900', fontSize: f(11) },
    cardTag: { fontWeight: '900', fontSize: f(10), letterSpacing: 0.8 },
    cardTitle: { color: p.ink, fontWeight: '900', fontSize: f(18), marginTop: 2 },
    cardSub: { color: p.inkSoft, fontWeight: '600', fontSize: f(13), lineHeight: f(18), marginTop: 2 },
    stars: { flexDirection: 'row', gap: 6, marginTop: 10 },
    trail: { flexDirection: 'column', alignItems: 'center', gap: 6, marginVertical: 12 },
    dot: { width: 8, height: 8, borderRadius: 0 }, // trilha em quadradinhos
  })

/** Textos didáticos por fase. Linguagem humana. */
const REVIEW_TEACH = {
  fase1: {
    title: 'Como um programa se organiza',
    steps: [
      {
        lead: 'Olá! Vamos olhar isso com calma.',
        body: 'Um programa é como uma receita. Tem um nome, um começo, o que acontece no meio e um fim. Se a ordem mistura, o computador se perde.',
      },
      {
        lead: 'Duas ideias que salvam a vida',
        body: 'caractere guarda texto. real guarda número. leia pega o que a pessoa digita. escreval só mostra na tela. São papéis diferentes.',
      },
      {
        lead: 'Antes de tentar de novo',
        body: 'Pergunte para você: isso é entrada, saída ou só organizar as linhas? Com essa pergunta a missão fica mais leve.',
      },
    ],
  },
  fase2: {
    title: 'Caixinhas e contas',
    steps: [
      {
        lead: 'Variável é uma caixinha com nome.',
        body: 'Você guarda um valor nela e depois usa esse valor em contas ou na tela. O nome da caixinha importa porque o programa procura por ele.',
      },
      {
        lead: 'Conta e depois mostra',
        body: 'Quando multiplica preço por quantidade, o resultado precisa ser guardado de novo, por exemplo em total. Se a caixinha não for atualizada, a tela continua com o valor antigo.',
      },
      {
        lead: 'Pense no cliente',
        body: 'Quem compra precisa enxergar quantidade, preço e total com clareza, inclusive com a letra maior. Informação escondida também é um tipo de erro.',
      },
    ],
  },
  fase3: {
    title: 'Quando o programa decide',
    steps: [
      {
        lead: 'se e senao são caminhos',
        body: 'O programa olha uma condição e escolhe o que fazer. Se a condição estiver frouxa, ele libera o que não devia ou trava o que deveria passar.',
      },
      {
        lead: 'e e ou mudam tudo',
        body: 'Com e as duas partes precisam ser verdadeiras. Com ou basta uma. Em pagamento e estoque, usar ou no lugar de e é um clássico de dor de cabeça.',
      },
      {
        lead: 'Teste o zero',
        body: 'Antes de voltar para a missão, imagine estoque zero e pagamento ok. O que a loja deveria dizer? Se a sua regra falha nesse caso, ainda tem ajuste.',
      },
    ],
  },
  fase4: {
    title: 'Eventos, estados e gente de verdade',
    steps: [
      {
        lead: 'Cada toque conta',
        body: 'Enquanto o app processa, um segundo toque não pode somar de novo. Mesmo assim a pessoa precisa de uma resposta, tipo aguarde, e não de silêncio.',
      },
      {
        lead: 'Voz e confirmação',
        body: 'Cancelar pedido só por fala é arriscado. Peça confirmação. Se a frase for ambígua, ofereça também um botão na tela.',
      },
      {
        lead: 'Aviso para todo mundo',
        body: 'Som sozinho não basta. Deixe o estado escrito na tela. Para leitor de tela, anuncie uma vez e sem loop. Tamanho e contraste do preço também fazem parte da regra.',
      },
    ],
  },
}

function teachFor(phase) {
  const key = String(phase || '').toLowerCase()
  if (REVIEW_TEACH[key]) return REVIEW_TEACH[key]
  if (key.includes('1')) return REVIEW_TEACH.fase1
  if (key.includes('2')) return REVIEW_TEACH.fase2
  if (key.includes('3')) return REVIEW_TEACH.fase3
  if (key.includes('4')) return REVIEW_TEACH.fase4
  return REVIEW_TEACH.fase1
}

function logReview(event) {
  try {
    if (typeof logReviewCloud === 'function') logReviewCloud(event)
  } catch (_) {}
}

export default function JourneyScreen() {
  const insets = useSafeAreaInsets()
  const t = useTheme()
  const p = useMemo(() => makePalette(t), [t])
  const s = useMemo(() => screenStyles(p, t.fs), [p, t.fs])
  const n = useMemo(() => nodeStyles(p, t.fs), [p, t.fs])
  const setScreen = useStore((st) => st.setScreen)
  const progress = useStore((st) => st.progress) || {}
  const setValeId = useStore((st) => st.setValeId)
  const name = useStore((st) => st.displayName) || 'dev'
  const [reviewOpen, setReviewOpen] = useState(false)
  const [reviewStep, setReviewStep] = useState(0)
  const [reviewPhaseIdx, setReviewPhaseIdx] = useState(0)
  const [askConfirm, setAskConfirm] = useState(false)
  const memory = useLearningMemory()
  const needsReview = hasReviewAvailable()
  const blink = useRef(new Animated.Value(1)).current // "!" do Duo pisca em saltos secos
  const [excited, setExcited] = useState(false) // tocou num desafio: o Duo pula rápido
  const launching = useRef(null)

  useEffect(() => {
    loadLearningMemory()
    return () => clearTimeout(launching.current)
  }, [])

  // música do menu (continua ao entrar numa fase)
  useEffect(() => {
    bgm.start()
    return () => bgm.stop()
  }, [])

  // Dá ~0,6s para o Duo comemorar antes de abrir o desafio (sem espera com movimento reduzido).
  function launch(go) {
    if (t.reduce) return go()
    if (launching.current) return // ignora toques repetidos enquanto comemora
    setExcited(true)
    launching.current = setTimeout(() => {
      launching.current = null
      setExcited(false)
      go()
    }, 600)
  }

  useEffect(() => {
    if (t.reduce || !needsReview) return undefined
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(650),
        Animated.timing(blink, { toValue: 0.35, duration: 0, useNativeDriver: true }),
        Animated.delay(350),
        Animated.timing(blink, { toValue: 1, duration: 0, useNativeDriver: true }),
      ])
    )
    loop.start()
    return () => loop.stop()
  }, [t.reduce, needsReview])

  const next = nextPlayable(progress)
  const stars = totalStars(progress)
  const doneCount = CHAPTERS.filter((c) => progress[c.id]?.done).length
  const allChaptersDone = CHAPTERS.length > 0 && doneCount === CHAPTERS.length
  const xp = totalXp(progress)
  const cargo = cargoFor(xp)
  const night = useIsNight()
  const [playIntro] = useState(() => !introPlayed)
  useEffect(() => {
    introPlayed = true
  }, [])

  // Vale liberado: regra da lib OU loja inteira concluída (Plantão E Sem rede).
  const valeOpen = (v, i) => isValeUnlocked(v.id, progress) || allChaptersDone
  const openVales = VALE.filter((v, i) => valeOpen(v, i))

  // Capítulo atual; se a loja acabou, o Duo vai para o Vale do Silêncio.
  const chapterCurrentId =
    (next && !next.durationMs ? next.id : null) ||
    CHAPTERS.find((c) => chapterStatus(c.id, progress) === 'current')?.id ||
    null
  const valeTarget = chapterCurrentId ? null : openVales.find((v) => progress[v.id]?.bestScore == null) || openVales[0] || null
  const currentId = chapterCurrentId || (valeTarget && valeTarget.id) || null
  const ctaTarget = chapterCurrentId ? next : valeTarget

  // Rola a trilha até o Duo quando ele muda de lugar.
  const scrollRef = useRef(null)
  const nodeY = useRef({})
  useEffect(() => {
    if (!currentId) return undefined
    const id = setTimeout(() => {
      const y = nodeY.current[currentId]
      if (y != null && scrollRef.current && scrollRef.current.scrollTo) {
        scrollRef.current.scrollTo({ y: Math.max(0, y - 140), animated: true })
      }
    }, 450)
    return () => clearTimeout(id)
  }, [currentId])

  function openChapter(ch) {
    if (chapterStatus(ch.id, progress) === 'locked') {
      if (sfx && sfx.fail) sfx.fail()
      return
    }
    bgm.playGood()
    launch(() => setScreen && setScreen(ch.id))
  }

  function openVale(v) {
    const idx = VALE.findIndex((x) => x.id === v.id)
    if (!valeOpen(v, idx)) {
      if (sfx && sfx.fail) sfx.fail()
      return
    }
    bgm.playGood()
    launch(() => {
      if (setValeId) setValeId(v.id)
      if (setScreen) setScreen('vale')
    })
  }

  function openNext() {
    if (!ctaTarget) return
    // Plantão ou Sem rede — qualquer item de VALE
    if (VALE.some((v) => v.id === ctaTarget.id)) openVale(ctaTarget)
    else openChapter(ctaTarget)
  }

  const closeReview = () => {
    setReviewOpen(false)
    setAskConfirm(false)
    setReviewStep(0)
  }

  const tip =
    doneCount === 0
      ? 'Primeira vez por aqui? Relaxa. Cada missão é um chamado da loja.'
      : doneCount < 4
        ? 'Mandou bem nas ' + doneCount + '! Bora resolver o próximo chamado.'
        : 'Loja no ar! Agora é Vale do Silêncio: plantão ou treino Sem rede.'

  const firstName = (name || 'dev').split(' ')[0]
  const badgeSize = Math.max(t.fs(28), (t.touch || 48) * 0.48)
  const BLOCKS = 20
  const filledBlocks = Math.round((doneCount / Math.max(CHAPTERS.length, 1)) * BLOCKS)

  const pending = phasesNeedingReview()
  const phases = pending.length ? pending : [{ phase: (memory && memory.lastPhase) || 'fase1', consecutiveErrors: 0, avgTimeSec: 0 }]
  const activePhase = phases[Math.min(reviewPhaseIdx, Math.max(phases.length - 1, 0))]
  const teach = teachFor(activePhase.phase)
  const step = teach.steps[Math.min(reviewStep, teach.steps.length - 1)]
  const lastStep = reviewStep >= teach.steps.length - 1

  return (
    <View style={[s.root, { paddingTop: insets.top }]}>
      {night ? <Starfield color={p.progress} still={t.reduce} /> : null}
      <PixelBox fill={p.paper} edge={p.line} shadow={p.line} pad={16} style={{ marginHorizontal: 12, marginTop: 6 }}>
        <View style={s.heroTop}>
          <View style={{ flex: 1 }}>
            <Text style={s.hello}>𝑶𝒊, {firstName}‼</Text>
            <Text style={s.heroTitle}>Trilha da Loja do Tonho</Text>
            <Text style={s.heroSub}>{tip}</Text>
          </View>
          <Pressable
            onPress={() => {
              if (!needsReview) return
              if (sfx && sfx.tap) sfx.tap()
              setReviewStep(0)
              setReviewPhaseIdx(0)
              setAskConfirm(false)
              setReviewOpen(true)
              logReview({ action: 'open_review' })
            }}
            accessibilityRole={needsReview ? 'button' : 'image'}
            accessibilityLabel={needsReview ? 'Sarueka: ô, tem revisão te esperando!' : 'Sarueka'}
            style={s.heroDuoWrap}
          >
            <Image source={DUO} style={s.heroDuo} resizeMode="contain" accessibilityIgnoresInvertColors />
            <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, alignItems: 'center' }}>
              <PixelShadow width={52} />
            </View>
            {needsReview ? (
              <Animated.View
                style={[s.reviewBadge, { width: badgeSize, height: badgeSize, minWidth: badgeSize, minHeight: badgeSize, opacity: blink }]}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              >
                <Text style={[s.reviewBadgeText, { fontSize: t.fs(16) }]}>!</Text>
              </Animated.View>
            ) : null}
          </Pressable>
        </View>

        <View style={s.statsRow}>
          <View style={[s.chip, { backgroundColor: p.successSoft }]}>
            <Ionicons name="flag" size={t.fs(14)} color={p.successInk} />
            <Text style={[s.chipText, { color: p.successInk }]}>
              {doneCount}/{CHAPTERS.length} fases
            </Text>
          </View>
          <View style={[s.chip, { backgroundColor: p.orangeSoft }]} accessible accessibilityLabel={`${stars} estrelas`}>
            <Ionicons name="star" size={t.fs(14)} color={p.orange} />
            <Text style={[s.chipText, { color: p.orange }]}>{stars} estrelas</Text>
          </View>
          <View style={[s.chip, { backgroundColor: p.violetSoft }]} accessible accessibilityLabel={`${cargo.name}, ${xp} XP`}>
            <Ionicons name={cargo.icon} size={t.fs(14)} color={p.violet} />
            <Text style={[s.chipText, { color: p.violet }]}>
              {cargo.name} · {xp} XP
            </Text>
          </View>
        </View>

        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <PixelBar blocks={BLOCKS} filled={filledBlocks} fill={p.progress} empty={p.paper} edge={p.line} reduce={t.reduce} animate={playIntro} speed={170} />
        </View>

        {ctaTarget ? (
          <PixelBtn
            onPress={openNext}
            icon="flash"
            label={
              VALE.some((v) => v.id === ctaTarget.id)
                ? ctaTarget.durationMs
                  ? 'Ir pro plantão · ' + (ctaTarget.short || ctaTarget.title || '')
                  : 'Treinar · ' + (ctaTarget.short || ctaTarget.title || 'Sem rede')
                : 'Continuar · ' + (ctaTarget.short || '')
            }
            fill={p.primary}
            edge={p.primaryDark}
            shadow={p.primaryDark}
            ink={p.onPrimary}
            minHeight={t.touch - 6}
            style={{ marginTop: 14 }}
          />
        ) : null}
      </PixelBox>

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={{ paddingTop: 8, paddingBottom: insets.bottom + 48 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={s.sectionRow} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <View style={s.sq} />
          <Text style={s.section}>CARREIRA</Text>
          <View style={s.sq} />
        </View>

        {CHAPTERS.map((ch, i) => (
          <PathNode
            key={ch.id}
            item={ch}
            status={chapterStatus(ch.id, progress)}
            starsN={(progress[ch.id] && progress[ch.id].stars) || 0}
            onPress={() => openChapter(ch)}
            isLast={i === CHAPTERS.length - 1 && VALE.length === 0}
            side={sideForIndex(i)}
            showDuo={ch.id === currentId}
            onLayoutY={(y) => {
              nodeY.current[ch.id] = y
            }}
            p={p}
            n={n}
            reduce={t.reduce}
            excited={excited}
          />
        ))}

        <PixelBox fill={p.violetSoft} edge={p.violetEdge} shadow={p.violetEdge} pad={14} style={{ marginHorizontal: 20, marginVertical: 16 }}>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <Ionicons name="moon" size={t.fs(22)} color={p.violet} />
            <View style={{ flex: 1 }}>
              <Text style={s.bannerTitle}>Vale do Silêncio</Text>
              <Text style={s.bannerSub}>
                Do zero à sua primeira linguagem de programação. Aprenda na prática, supere desafios e ganhe XP, com ou sem renda extra.
              </Text>
            </View>
          </View>
        </PixelBox>

        {VALE.map((v, i) => {
          const open = valeOpen(v, i)
          const rec = progress[v.id]
          const sub =
            rec && rec.bestScore != null
              ? v.durationMs
                ? `Recorde: ${rec.bestScore} acertos · ${rec.xp || 0} XP`
                : `Recorde: ${rec.bestScore} questões · ${rec.xp || 0} XP`
              : v.subtitle || v.short || v.blurb || ''
          return (
            <PathNode
              key={v.id}
              item={{ ...v, subtitle: sub }}
              status={open ? 'current' : 'locked'}
              starsN={0}
              onPress={() => openVale(v)}
              isLast={i === VALE.length - 1}
              side={sideForIndex(CHAPTERS.length + i)}
              showDuo={v.id === currentId}
              onLayoutY={(y) => {
                nodeY.current[v.id] = y
              }}
              p={p}
              n={n}
              reduce={t.reduce}
              excited={excited}
            />
          )
        })}

        <PixelBox fill={p.blueSoft} edge={p.line} shadow={p.line} pad={14} style={{ marginHorizontal: 24, marginTop: 8, marginBottom: 16 }}>
          <Text style={s.footerText}>O importante é não desistir de continuar caminhando. Até porque você já chegou longe demais, e voltar também dá trabalho.</Text>
        </PixelBox>
      </ScrollView>

      <Modal visible={reviewOpen} transparent animationType={t.reduce ? 'none' : 'slide'} onRequestClose={closeReview}>
        <Pressable style={s.reviewBg} onPress={closeReview} accessibilityLabel="Fechar folha de revisão">
          <Pressable
            style={[s.reviewSheet, { paddingBottom: insets.bottom + 16, maxHeight: '90%' }]}
            onPress={() => {}}
            accessibilityViewIsModal
          >
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                <View style={{ alignItems: 'center' }}>
                  <Image source={DUO} style={{ width: t.fs(52), height: t.fs(52) }} resizeMode="contain" accessibilityIgnoresInvertColors />
                  <PixelShadow width={t.fs(40)} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[s.reviewTitle, { fontSize: t.fs(18) }]}>Ei, vamos com calma</Text>
                  <Text style={[s.reviewSub, { fontSize: t.fs(13), marginBottom: 0 }]}>
                    {teach.title}. Passo {reviewStep + 1} de {teach.steps.length}.
                  </Text>
                </View>
              </View>

              <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ marginBottom: 14 }}>
                <PixelBar blocks={teach.steps.length * 4} filled={(reviewStep + 1) * 4} height={10} fill={p.progress} empty={p.paper} edge={p.line} reduce={t.reduce} animate={false} />
              </View>

              {!askConfirm ? (
                <PixelBox fill={p.violetSoft} edge={p.violetEdge} pad={12} style={{ marginBottom: 10 }}>
                  <Text style={[s.reviewPhase, { fontSize: t.fs(12) }]}>{step.lead}</Text>
                  <Text style={[s.reviewTip, { fontSize: t.fs(15), lineHeight: t.fs(22), marginTop: 8 }]}>{step.body}</Text>

                  {lastStep ? (
                    <View style={[s.reviewTryBox, { marginTop: 12 }]}>
                      <Text style={[s.reviewTip, { fontSize: t.fs(13), lineHeight: t.fs(19), marginTop: 0 }]}>
                        Quando se sentir pronto, diga se isso fez sentido. Só então a gente tira o aviso do Sarueka.
                      </Text>
                    </View>
                  ) : null}

                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                    {reviewStep > 0 ? (
                      <PixelBtn
                        label="Voltar"
                        accessibilityLabel="Voltar passo"
                        onPress={() => {
                          if (sfx && sfx.tap) sfx.tap()
                          setReviewStep((x) => Math.max(0, x - 1))
                          logReview({ action: 'step_back', phase: activePhase.phase, step: reviewStep - 1 })
                        }}
                        fill={p.paper}
                        edge={p.violetEdge}
                        shadow={p.violetEdge}
                        ink={p.violet}
                        size={t.fs(13)}
                        minHeight={t.touch - 8}
                      />
                    ) : null}

                    <PixelBtn
                      style={{ flex: 1 }}
                      label={lastStep ? 'Quase lá' : 'Continuar'}
                      accessibilityLabel={lastStep ? 'Avançar para confirmar se entendeu' : 'Próximo passo da revisão'}
                      onPress={() => {
                        if (sfx && sfx.tap) sfx.tap()
                        if (lastStep) {
                          setAskConfirm(true)
                          logReview({ action: 'ask_understood', phase: activePhase.phase })
                        } else {
                          setReviewStep((x) => x + 1)
                          logReview({ action: 'step_next', phase: activePhase.phase, step: reviewStep + 1 })
                        }
                      }}
                      fill={p.primary}
                      edge={p.primaryDark}
                      shadow={p.primaryDark}
                      ink={p.onPrimary}
                      size={t.fs(15)}
                      minHeight={t.touch - 6}
                    />
                  </View>
                </PixelBox>
              ) : (
                <PixelBox fill={p.violetSoft} edge={p.violetEdge} pad={12} style={{ marginBottom: 10 }}>
                  <Text style={[s.reviewPhase, { fontSize: t.fs(12) }]}>Antes de tirar o aviso</Text>
                  <Text style={[s.reviewTip, { fontSize: t.fs(16), lineHeight: t.fs(23), marginTop: 8 }]}>
                    Você entendeu o que travou e como tentar de outro jeito?
                  </Text>
                  <Text style={[s.reviewTip, { fontSize: t.fs(13), lineHeight: t.fs(19), marginTop: 8, color: p.inkSoft }]}>
                    Se ainda estiver confuso, pode reler os passos. O aviso no Sarueka só some quando você confirmar.
                  </Text>

                  <PixelBtn
                    label="Sim, entendi"
                    accessibilityLabel="Confirmar que entendeu e remover aviso de revisão"
                    onPress={() => {
                      if (sfx && sfx.tap) sfx.tap()
                      clearPhaseReview(activePhase.phase)
                      logReview({ action: 'understood_clear', phase: activePhase.phase })
                      if (reviewPhaseIdx < phases.length - 1) {
                        setReviewPhaseIdx((i) => i + 1)
                        setReviewStep(0)
                        setAskConfirm(false)
                      } else {
                        closeReview()
                        setReviewPhaseIdx(0)
                      }
                    }}
                    fill={p.primary}
                    edge={p.primaryDark}
                    shadow={p.primaryDark}
                    ink={p.onPrimary}
                    size={t.fs(15)}
                    minHeight={t.touch - 6}
                    style={{ marginTop: 16 }}
                  />

                  <PixelBtn
                    label="Ainda não, quero ler de novo"
                    accessibilityLabel="Reler os passos da revisão"
                    onPress={() => {
                      if (sfx && sfx.tap) sfx.tap()
                      setAskConfirm(false)
                      setReviewStep(0)
                      logReview({ action: 'reread', phase: activePhase.phase })
                    }}
                    fill={p.paper}
                    edge={p.violetEdge}
                    shadow={p.violetEdge}
                    ink={p.violet}
                    size={t.fs(13)}
                    minHeight={t.touch - 8}
                    style={{ marginTop: 10 }}
                  />
                </PixelBox>
              )}

              <Pressable
                style={{ minHeight: (t.touch || 48) * 0.7, marginTop: 8, alignSelf: 'center', justifyContent: 'center', paddingHorizontal: 12 }}
                onPress={() => {
                  closeReview()
                  logReview({ action: 'dismiss_keep_badge', phase: activePhase.phase })
                }}
                accessibilityRole="button"
                accessibilityLabel="Fechar e manter o aviso no Sarueka"
              >
                <Text style={[s.reviewClearText, { fontSize: t.fs(12), color: p.muted }]}>Fechar e manter o aviso</Text>
              </Pressable>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  )
}

const screenStyles = (p, f) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: p.bg },
    heroTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    hello: { color: p.muted, fontWeight: '800', fontSize: f(13) },
    heroTitle: { color: p.ink, fontWeight: '900', fontSize: f(22), marginTop: 2 },
    heroSub: { color: p.inkSoft, fontWeight: '600', fontSize: f(13), lineHeight: f(18), marginTop: 4 },
    heroDuoWrap: { width: 72, height: 76 },
    heroDuo: { width: 72, height: 68 },
    reviewBadge: { position: 'absolute', top: -2, right: -4, width: 26, height: 26, borderRadius: 4, backgroundColor: p.orange, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: p.ink },
    reviewBadgeText: { color: p.faceInk, fontWeight: '900', fontSize: f(16) },
    reviewBg: { flex: 1, backgroundColor: p.overlay, justifyContent: 'flex-end' },
    reviewSheet: { backgroundColor: p.paper, borderTopLeftRadius: 8, borderTopRightRadius: 8, padding: 20, borderTopWidth: 4, borderColor: p.ink },
    reviewTitle: { color: p.ink, fontWeight: '900', fontSize: f(18) },
    reviewSub: { color: p.inkSoft, fontWeight: '600', fontSize: f(13), lineHeight: f(19), marginTop: 6, marginBottom: 12 },
    reviewPhase: { color: p.violet, fontWeight: '900', fontSize: f(12), letterSpacing: 0.6 },
    reviewTip: { color: p.ink, fontWeight: '600', fontSize: f(13), lineHeight: f(18), marginTop: 6 },
    reviewTryBox: { marginTop: 10, backgroundColor: p.orangeSoft, borderRadius: 4, padding: 10 },
    reviewClearText: { color: p.violet, fontWeight: '800', fontSize: f(12) },
    statsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
    chip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 4 },
    chipText: { fontWeight: '800', fontSize: f(12) },
    sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginTop: 12, marginBottom: 14 },
    section: { color: p.muted, fontWeight: '900', fontSize: f(11), letterSpacing: 1.2, textAlign: 'center' },
    sq: { width: 8, height: 8, backgroundColor: p.progress },
    bannerTitle: { color: p.violet, fontWeight: '900', fontSize: f(15) },
    bannerSub: { color: p.inkSoft, fontWeight: '600', fontSize: f(12), lineHeight: f(17), marginTop: 2 },
    footerText: { color: p.inkSoft, fontWeight: '600', fontSize: f(13), lineHeight: f(19), textAlign: 'center' },
  })