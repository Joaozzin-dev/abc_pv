
import { useEffect, useRef } from 'react'
import { Animated, AccessibilityInfo } from 'react-native'
import { View, Text, Pressable } from '../../lib/themedRN'
import { C } from '../../lib/colors'
import { ChunkyButton, MONO, Msg } from '../../activities/ui'
import { useReduceMotion } from '../a11y'

const ROW_H = 64
const PORT_X = 26
const CARD_LEFT = 56

function announce(msg) {
  try {
    AccessibilityInfo.announceForAccessibility?.(msg)
  } catch (_) {}
}

function Segment({ y1, y2, delay }) {
  const grow = useRef(new Animated.Value(0)).current
  const reduce = useReduceMotion()
  useEffect(() => {
    if (reduce) {
      grow.setValue(1)
      return
    }
    Animated.timing(grow, { toValue: 1, duration: 260, delay: delay || 0, useNativeDriver: false }).start()
  }, [])
  const top = Math.min(y1, y2)
  const height = Math.abs(y2 - y1)
  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        position: 'absolute',
        left: PORT_X - 2,
        top,
        width: 4,
        height: grow.interpolate({ inputRange: [0, 1], outputRange: [0, height] }),
        backgroundColor: C.phaseAccent,
        borderRadius: 2,
      }}
    />
  )
}

export default function LinkBoard({
  lines = [],
  displayOrder = [],
  path = [],
  wrongs = 0,
  lastWrong = null,
  complete = false,
  disabled = false,
  onTap,
  onUndo,
  onReset,
}) {
  const byId = Object.fromEntries(lines.map((l) => [l.id, l]))
  const label = (id) => byId[id]?.text || id
  const rowOf = (id) => displayOrder.indexOf(id)
  const yOf = (id) => rowOf(id) * ROW_H + ROW_H / 2
  const active = path.length && !complete ? path[path.length - 1] : null

  function tap(id) {
    if (disabled) return
    onTap?.(id)
  }

  const status = (id) => {
    const n = path.indexOf(id)
    if (n >= 0) return `Ligada, peça ${n + 1}`
    if (id === active) return 'Ponto ativo'
    if (path.length === 0) return 'Solta. Toque para começar por aqui'
    return 'Solta. Toque para ligar'
  }

  return (
    <View>
      <Text style={{ color: C.inkSoft, fontWeight: '700', fontSize: 13, lineHeight: 19, marginBottom: 10 }}>
        {path.length === 0
          ? 'Toque na peça que o programa lê primeiro.'
          : complete
            ? 'Caminho completo. Confira e toque em Verificar.'
            : 'Toque na próxima peça. A linha sai do ponto ativo.'}
      </Text>

      <View style={{ height: displayOrder.length * ROW_H, position: 'relative' }}>
        {path.slice(0, -1).map((id, k) => (
          <Segment key={`seg-${id}-${path[k + 1]}`} y1={yOf(id)} y2={yOf(path[k + 1])} delay={k * 120} />
        ))}

        {displayOrder.map((id, row) => {
          const n = path.indexOf(id)
          const linked = n >= 0
          const isActive = id === active
          return (
            <Pressable
              key={id}
              onPress={() => tap(id)}
              disabled={disabled || linked}
              accessibilityRole="button"
              accessibilityLabel={`${label(id)}. ${status(id)}`}
              accessibilityState={{ disabled: !!disabled || linked, selected: linked }}
              style={{ position: 'absolute', left: 0, right: 0, top: row * ROW_H, height: ROW_H }}
            >
              <View
                style={{
                  position: 'absolute',
                  left: PORT_X - (isActive ? 15 : 11),
                  top: ROW_H / 2 - (isActive ? 15 : 11),
                  width: isActive ? 30 : 22,
                  height: isActive ? 30 : 22,
                  borderRadius: 15,
                  borderWidth: isActive ? 3 : 2,
                  borderColor: linked || isActive ? C.phaseAccent : C.line,
                  backgroundColor: linked ? C.phaseAccent : C.card,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {linked ? <Text style={{ color: C.onPrimary, fontWeight: '900', fontSize: 12 }}>{n + 1}</Text> : null}
              </View>
              <View
                style={{
                  position: 'absolute',
                  left: CARD_LEFT,
                  right: 0,
                  top: 8,
                  bottom: 8,
                  borderRadius: 12,
                  borderWidth: 2,
                  borderColor: isActive ? C.phaseAccent : linked ? C.phaseAccentSoft : C.line,
                  backgroundColor: linked ? C.phaseAccentSoft : C.card,
                  paddingHorizontal: 12,
                  justifyContent: 'center',
                }}
              >
                <Text style={{ fontFamily: MONO, color: C.ink, fontWeight: '700', fontSize: 13 }} numberOfLines={2}>
                  {label(id)}
                </Text>
                <Text style={{ color: C.muted, fontWeight: '700', fontSize: 11, marginTop: 2 }}>
                  {isActive ? 'Ponto ativo: daqui sai a próxima ligação' : linked ? `Peça ${n + 1}` : path.length === 0 ? 'Comece aqui' : ''}
                </Text>
              </View>
            </Pressable>
          )
        })}
      </View>

      {lastWrong ? (
        <Msg tone="orange" text={`"${label(lastWrong)}" não vem agora. Tente outra peça, pensando no que o programa lê antes.`} />
      ) : null}

      {path.length > 0 ? (
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
          <View style={{ flex: 1 }}>
            <ChunkyButton
              label="Desfazer última"
              tone="ghost"
              disabled={disabled}
              onPress={() => {
                onUndo?.()
                announce('Última ligação desfeita.')
              }}
            />
          </View>
          <View style={{ flex: 1 }}>
            <ChunkyButton
              label="Recomeçar"
              tone="ghost"
              disabled={disabled}
              onPress={() => {
                onReset?.()
                announce('Caminho reiniciado.')
              }}
            />
          </View>
        </View>
      ) : null}

      {wrongs > 0 ? (
        <Text style={{ color: C.muted, fontWeight: '700', fontSize: 12, marginTop: 8 }}>
          Ligações fora de ordem até agora: {wrongs}
        </Text>
      ) : null}
    </View>
  )
}
