
import { useEffect, useMemo, useRef, useState } from 'react'
import { StyleSheet, Animated, Dimensions, Modal, View, Text, ScrollView } from 'react-native'
import { Pressable } from '../lib/Press'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import { useStore } from '../store/useStore'
import { readableOn } from '../lib/contrast'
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

const { width: W } = Dimensions.get('window')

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
    orangeInk: c.orangeInk,
    violet: c.violet,
    violetSoft: c.violetSoft,
    violetInk: c.violetInk,
    violetEdge: c.violetLine,
    blueSoft: c.blueSoft,
    yellow: c.yellow,
    lockFace: c.lockFace,
    lockEdge: c.lockEdge,
    lockIcon: c.lockIcon,
    lockCard: c.lockCard,
    trail: c.lockEdge,
    overlay: c.scrim,
    faceInk: c.ink,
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


const PX = 4

function Shape({ color, inset = 0, top = 0 }) {
  const a = { position: 'absolute', backgroundColor: color }
  return (
    <>
      <View style={[a, { left: inset, right: inset, top: top + PX + inset, bottom: -top + PX + inset }]} />
      <View style={[a, { left: PX + inset, right: PX + inset, top: top + inset, bottom: -top + inset }]} />
    </>
  )
}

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
    }, speed)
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

function BounceArrow({ color, reduce }) {
  const y = useRef(new Animated.Value(0)).current
  const scale = useRef(new Animated.Value(1)).current
  useEffect(() => {
    if (reduce) return undefined
    const loop = Animated.loop(
      Animated.sequence([
        Animated.parallel([
          Animated.timing(y, { toValue: -14, duration: 380, useNativeDriver: true }),
          Animated.timing(scale, { toValue: 1.18, duration: 380, useNativeDriver: true }),
        ]),
        Animated.parallel([
          Animated.timing(y, { toValue: 0, duration: 380, useNativeDriver: true }),
          Animated.timing(scale, { toValue: 1, duration: 380, useNativeDriver: true }),
        ]),
      ])
    )
    loop.start()
    return () => loop.stop()
  }, [reduce, y, scale])
  return (
    <Animated.View
      style={{ position: 'absolute', top: -22, alignSelf: 'center', alignItems: 'center', transform: [{ translateY: y }, { scale }] }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {[22, 14, 6].map((w, i) => (
        <View key={i} style={{ width: w, height: PX, backgroundColor: color, marginBottom: 1 }} />
      ))}
    </Animated.View>
  )
}

function FloatingStars({ reduce, color }) {
  const vals = useRef(Array.from({ length: 14 }, (_, i) => new Animated.Value(0.15 + (i % 5) * 0.08))).current
  const meta = useRef(
    Array.from({ length: 14 }, (_, i) => ({
      x: ((i * 73) % 100) / 100,
      y: ((i * 41) % 100) / 100,
      s: 2 + (i % 3),
      delay: (i * 180) % 2200,
    }))
  ).current
  useEffect(() => {
    if (reduce) return undefined
    const anims = vals.map((v, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(meta[i].delay),
          Animated.timing(v, { toValue: 0.85, duration: 900 + meta[i].delay * 0.2, useNativeDriver: true }),
          Animated.timing(v, { toValue: 0.12, duration: 900 + meta[i].delay * 0.2, useNativeDriver: true }),
        ])
      )
    )
    anims.forEach((a) => a.start())
    return () => anims.forEach((a) => a.stop())
  }, [reduce, vals, meta])
  if (reduce) return null
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, overflow: 'hidden' }}>
      {meta.map((st, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            left: st.x * 100 + '%',
            top: st.y * 100 + '%',
            width: st.s,
            height: st.s,
            borderRadius: 1,
            backgroundColor: color,
            opacity: vals[i],
          }}
        />
      ))}
    </View>
  )
}

function PulseRing({ active, color, reduce }) {
  const scale = useRef(new Animated.Value(1)).current
  const opacity = useRef(new Animated.Value(0.55)).current
  useEffect(() => {
    if (!active || reduce) return undefined
    const loop = Animated.loop(
      Animated.parallel([
        Animated.sequence([
          Animated.timing(scale, { toValue: 1.28, duration: 900, useNativeDriver: true }),
          Animated.timing(scale, { toValue: 1, duration: 900, useNativeDriver: true }),
        ]),
        Animated.sequence([
          Animated.timing(opacity, { toValue: 0.05, duration: 900, useNativeDriver: true }),
          Animated.timing(opacity, { toValue: 0.5, duration: 900, useNativeDriver: true }),
        ]),
      ])
    )
    loop.start()
    return () => loop.stop()
  }, [active, reduce, scale, opacity])
  if (!active || reduce) return null
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        width: 92,
        height: 88,
        borderWidth: 3,
        borderColor: color,
        opacity,
        transform: [{ scale }],
      }}
    />
  )
}

function StarBurst({ show, reduce, color }) {
  const scale = useRef(new Animated.Value(0.4)).current
  const opacity = useRef(new Animated.Value(0)).current
  useEffect(() => {
    if (!show || reduce) return undefined
    scale.setValue(0.4)
    opacity.setValue(0)
    Animated.parallel([
      Animated.spring(scale, { toValue: 1.15, friction: 5, tension: 80, useNativeDriver: true }),
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0, duration: 700, useNativeDriver: true }),
      ]),
    ]).start()
  }, [show, reduce, scale, opacity])
  if (!show || reduce) return null
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: -8,
        right: -8,
        transform: [{ scale }],
        opacity,
      }}
    >
      <Ionicons name="sparkles" size={28} color={color} />
    </Animated.View>
  )
}

function PixelStarParticle({ x, y, size, color, delay, reduce }) {
  const ox = useRef(new Animated.Value(0)).current
  const oy = useRef(new Animated.Value(0)).current
  const op = useRef(new Animated.Value(0)).current
  const sc = useRef(new Animated.Value(0.4)).current
  useEffect(() => {
    if (reduce) return undefined
    ox.setValue(0)
    oy.setValue(0)
    op.setValue(0)
    sc.setValue(0.4)
    const anim = Animated.sequence([
      Animated.delay(delay),
      Animated.parallel([
        Animated.timing(op, { toValue: 1, duration: 80, useNativeDriver: true }),
        Animated.timing(sc, { toValue: 1, duration: 120, useNativeDriver: true }),
        Animated.timing(ox, { toValue: x, duration: 700, useNativeDriver: true }),
        Animated.timing(oy, { toValue: y, duration: 700, useNativeDriver: true }),
      ]),
      Animated.timing(op, { toValue: 0, duration: 280, useNativeDriver: true }),
    ])
    anim.start()
    return () => anim.stop()
  }, [x, y, delay, reduce, ox, oy, op, sc])
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        width: size,
        height: size,
        backgroundColor: color,
        opacity: op,
        transform: [{ translateX: ox }, { translateY: oy }, { scale: sc }],
      }}
    />
  )
}

function PixelStarBurst({ active, reduce, color, origin }) {
  const bits = useRef(
    Array.from({ length: 16 }, (_, i) => {
      const ang = (i / 16) * Math.PI * 2
      const dist = 28 + (i % 4) * 14
      return {
        x: Math.cos(ang) * dist,
        y: Math.sin(ang) * dist - 8,
        size: 3 + (i % 3),
        delay: (i % 5) * 30,
      }
    })
  ).current
  if (!active) return null
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: origin?.x ?? 24,
        top: origin?.y ?? 8,
        width: 1,
        height: 1,
        zIndex: 50,
      }}
    >
      {bits.map((b, i) => (
        <PixelStarParticle key={i} x={b.x} y={b.y} size={b.size} color={color} delay={b.delay} reduce={reduce} />
      ))}
      {bits.slice(0, 8).map((b, i) => (
        <PixelStarParticle
          key={'b' + i}
          x={b.x * 0.55}
          y={b.y * 0.55 - 10}
          size={2}
          color={color}
          delay={b.delay + 40}
          reduce={reduce}
        />
      ))}
    </View>
  )
}

function LevelUpBanner({ visible, label, reduce, p, onDone }) {
  const y = useRef(new Animated.Value(-80)).current
  const opacity = useRef(new Animated.Value(0)).current
  const [burst, setBurst] = useState(false)
  useEffect(() => {
    if (!visible) {
      setBurst(false)
      return undefined
    }
    y.setValue(-80)
    opacity.setValue(0)
    setBurst(true)
    Animated.sequence([
      Animated.parallel([
        Animated.spring(y, { toValue: 0, friction: 7, tension: 60, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 220, useNativeDriver: true }),
      ]),
      Animated.delay(reduce ? 500 : 1800),
      Animated.parallel([
        Animated.timing(y, { toValue: -80, duration: 280, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0, duration: 280, useNativeDriver: true }),
      ]),
    ]).start(({ finished }) => {
      if (finished && onDone) onDone()
    })
  }, [visible, reduce, y, opacity, onDone])
  if (!visible) return null
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: 12,
        left: 16,
        right: 16,
        zIndex: 40,
        transform: [{ translateY: y }],
        opacity,
      }}
    >
      <PixelStarBurst active={burst} reduce={reduce} color={p.yellow || p.progress} origin={{ x: 36, y: 18 }} />
      <PixelStarBurst active={burst} reduce={reduce} color={p.progress} origin={{ x: 120, y: 22 }} />
      <PixelBox fill={p.primary} edge={p.primaryDark} shadow={p.primaryDark} pad={14}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, justifyContent: 'center' }}>
          <Ionicons name="rocket" size={22} color={p.onPrimary} />
          <Text style={{ color: p.onPrimary, fontWeight: '900', fontSize: 15, flex: 1 }}>{label}</Text>
        </View>
      </PixelBox>
    </Animated.View>
  )
}

function CurrentGlow({ active, color, reduce }) {
  const pulse = useRef(new Animated.Value(0)).current
  useEffect(() => {
    if (!active || reduce) return undefined
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 700, useNativeDriver: true }),
      ])
    )
    loop.start()
    return () => loop.stop()
  }, [active, reduce, pulse])
  if (!active) return null
  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] })
  const opacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.85] })
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: -6,
        right: -6,
        top: -6,
        bottom: -6,
        borderWidth: 3,
        borderColor: color,
        opacity,
        transform: [{ scale }],
      }}
    />
  )
}

function NowBadge({ show, reduce, p }) {
  const bob = useRef(new Animated.Value(0)).current
  useEffect(() => {
    if (!show || reduce) return undefined
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: 500, useNativeDriver: true }),
        Animated.timing(bob, { toValue: 0, duration: 500, useNativeDriver: true }),
      ])
    )
    loop.start()
    return () => loop.stop()
  }, [show, reduce, bob])
  if (!show) return null
  const ty = bob.interpolate({ inputRange: [0, 1], outputRange: [0, -4] })
  return (
    <Animated.View
      style={{
        position: 'absolute',
        top: -14,
        alignSelf: 'center',
        transform: [{ translateY: ty }],
        zIndex: 5,
      }}
    >
      <View style={{ backgroundColor: p.ink, paddingHorizontal: 8, paddingVertical: 3 }}>
        <Text style={{ color: p.bg, fontWeight: '900', fontSize: 10, letterSpacing: 1 }}>BORA!</Text>
      </View>
    </Animated.View>
  )
}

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

let introPlayed = false


function PathNode({ item, status, starsN, onPress, isLast, side, onLayoutY, p, n, reduce }) {
  const t = useTheme()
  const locked = status === 'locked'
  const done = status === 'done'
  const current = status === 'current'
  const shift = shiftFor(side)

  const face = locked ? p.lockFace : done ? p.success : current ? item.color : p.paper
  const border = locked ? p.lockEdge : done ? p.successDark : item.color
  const edge = current ? p.ink : border
  const iconColor = locked ? p.lockIcon : done || current ? readableOn(p.faceInk, face) : p.ink

  return (
    <View style={n.wrap} onLayout={(e) => onLayoutY && onLayoutY(e.nativeEvent.layout.y)}>
      <View style={[n.row, { transform: [{ translateX: shift }] }]}>
        <View style={{ alignItems: 'center' }}>
        {current && !locked ? <BounceArrow color={item.color || p.ink} reduce={reduce} /> : null}
        <View style={{ alignItems: 'center', justifyContent: 'center' }}>
          <NowBadge show={current && !locked} reduce={reduce} p={p} />
          <PulseRing active={current && !locked} color={item.color} reduce={reduce} />
          <CurrentGlow active={current && !locked} color={item.color} reduce={reduce} />
          <StarBurst show={done} reduce={reduce} color={p.yellow} />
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
        </View>

      </View>

      <PixelBox fill={locked ? p.lockCard : p.paper} edge={border} shadow={border} pad={12} style={{ marginTop: 10, width: Math.min(280, W - 48) }}>
        <Text style={[n.cardTag, { color: locked ? p.muted : readableOn(item.color, p.paper) }]}>
          {done ? 'CONCLUÍDA' : current ? '▶ FASE ATUAL' : locked ? 'BLOQUEADA' : 'FASE'}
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
          <PixelBtn label="Entrar na missão" icon="play" onPress={onPress} fill={item.color} edge={p.ink} shadow={p.ink} ink={readableOn(p.faceInk, item.color)} size={t.fs(14)} minHeight={Math.max(36, t.touch - 10)} />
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
    bubble: { marginTop: 2, backgroundColor: p.ink, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 3 },
    bubbleText: { color: p.bg, fontWeight: '900', fontSize: f(11) },
    cardTag: { fontWeight: '900', fontSize: f(10), letterSpacing: 0.8 },
    cardTitle: { color: p.ink, fontWeight: '900', fontSize: f(18), marginTop: 2 },
    cardSub: { color: p.inkSoft, fontWeight: '600', fontSize: f(13), lineHeight: f(18), marginTop: 2 },
    stars: { flexDirection: 'row', gap: 6, marginTop: 10 },
    trail: { flexDirection: 'column', alignItems: 'center', gap: 6, marginVertical: 12 },
    dot: { width: 8, height: 8, borderRadius: 0 },
  })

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
  useEffect(() => {
    loadLearningMemory()
  }, [])

  useEffect(() => {
    bgm.start()
    return () => bgm.stop()
  }, [])

  function launch(go) {
    go()
  }

  const next = nextPlayable(progress)
  const stars = totalStars(progress)
  const doneCount = CHAPTERS.filter((c) => progress[c.id]?.done).length
  const allChaptersDone = CHAPTERS.length > 0 && doneCount === CHAPTERS.length
  const xp = totalXp(progress)
  const cargo = cargoFor(xp)
  const [levelUp, setLevelUp] = useState(null)
  const prevCargo = useRef(null)
  useEffect(() => {
    if (prevCargo.current && cargo?.id && prevCargo.current !== cargo.id) {
      setLevelUp(cargo.name || 'Novo cargo')
      if (sfx && sfx.win) sfx.win()
    }
    prevCargo.current = cargo?.id
  }, [cargo?.id, cargo?.name])
  const [playIntro] = useState(() => !introPlayed)
  useEffect(() => {
    introPlayed = true
  }, [])

  const valeOpen = (v, i) => isValeUnlocked(v.id, progress) || allChaptersDone
  const openVales = VALE.filter((v, i) => valeOpen(v, i))

  const chapterCurrentId =
    (next && !next.durationMs ? next.id : null) ||
    CHAPTERS.find((c) => chapterStatus(c.id, progress) === 'current')?.id ||
    null
  const valeTarget = chapterCurrentId ? null : openVales.find((v) => progress[v.id]?.bestScore == null) || openVales[0] || null
  const currentId = chapterCurrentId || (valeTarget && valeTarget.id) || null
  const ctaTarget = chapterCurrentId ? next : valeTarget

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
      <FloatingStars reduce={t.reduce} color={p.progress} />
      <LevelUpBanner
        visible={!!levelUp}
        label={levelUp ? `Subiu de cargo · ${levelUp}` : ''}
        reduce={t.reduce}
        p={p}
        onDone={() => setLevelUp(null)}
      />
      {levelUp ? (
        <PixelStarBurst
          active
          reduce={t.reduce}
          color={p.yellow}
          origin={{ x: W - 72, y: insets.top + 96 }}
        />
      ) : null}
      {levelUp ? (
        <PixelStarBurst
          active
          reduce={t.reduce}
          color={p.progress}
          origin={{ x: W - 48, y: insets.top + 110 }}
        />
      ) : null}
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
            accessibilityRole={needsReview ? 'button' : 'text'}
            accessibilityLabel={needsReview ? 'Revisão pendente. Toque para revisar.' : 'Revisão: nada pendente no momento'}
            style={s.heroDuoWrap}
          >
            {needsReview ? (
              <View
                style={[s.reviewBadge, { width: badgeSize, height: badgeSize, minWidth: badgeSize, minHeight: badgeSize }]}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              >
                <Text style={[s.reviewBadgeText, { fontSize: t.fs(16) }]}>!</Text>
              </View>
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
            <Ionicons name="star" size={t.fs(14)} color={p.orangeInk || p.orange} />
            <Text style={[s.chipText, { color: p.orangeInk || p.orange }]}>{stars} estrelas</Text>
          </View>
          <View style={[s.chip, { backgroundColor: p.violetSoft }]} accessible accessibilityLabel={`${cargo.name}, ${xp} XP`}>
            <Ionicons name={cargo.icon} size={t.fs(14)} color={p.violetInk || p.violet} />
            <Text style={[s.chipText, { color: p.violetInk || p.violet }]}>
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
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingTop: 8, paddingBottom: insets.bottom + 48 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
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
            onLayoutY={(y) => {
              nodeY.current[ch.id] = y
            }}
            p={p}
            n={n}
            reduce={t.reduce}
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
              onLayoutY={(y) => {
                nodeY.current[v.id] = y
              }}
              p={p}
              n={n}
              reduce={t.reduce}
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
    reviewIcon: { width: 64, height: 64, borderRadius: 32, borderWidth: 2, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginTop: 6 },
    reviewBadge: { position: 'absolute', top: -2, right: -4, width: 26, height: 26, borderRadius: 4, backgroundColor: p.orange, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: p.ink },
    reviewBadgeText: { color: p.onPrimary || p.faceInk, fontWeight: '900', fontSize: f(16) },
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