import { View, Text, Pressable, Ionicons, AccessibilityInfo } from '../../lib/themedRN'
import { C } from '../../lib/colors'
import { CodeCard, MONO } from '../ui'
import { buzz } from '../../lib/haptics'

export default function ResponseOrder({
  items = [],
  order = [],
  onChangeOrder,
  mode = 'buttons',
  onChangeMode,
  pickOptions = [],
  pickId,
  onChangePick,
  disabled,
  title = 'programa.abc',
}) {
  const byId = Object.fromEntries(items.map((it) => [it.id, it]))

  function shift(id, dir) {
    if (disabled || !onChangeOrder) return
    const next = order.slice()
    const i = next.indexOf(id)
    const j = i + dir
    if (i < 0 || j < 0 || j >= next.length) return
    ;[next[i], next[j]] = [next[j], next[i]]
    buzz.tap()
    onChangeOrder(next)
    try {
      AccessibilityInfo.announceForAccessibility?.(
        'Nova ordem: ' + next.map((id) => byId[id]?.text || id).join(', ')
      )
    } catch (_) {}
  }

  return (
    <View>
      {onChangeMode ? (
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
          <ModeChip label="Botões ↑↓" selected={mode === 'buttons'} onPress={() => onChangeMode('buttons')} disabled={disabled} />
          <ModeChip label="Escolher sequência" selected={mode === 'pick'} onPress={() => onChangeMode('pick')} disabled={disabled} />
        </View>
      ) : null}

      {mode === 'buttons' ? (
        <CodeCard title={title}>
          <View style={{ paddingVertical: 4 }}>
            {order.map((id, index) => (
              <View
                key={id}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  minHeight: 48,
                  paddingHorizontal: 10,
                  borderBottomWidth: 1,
                  borderBottomColor: C.codeLine || C.line,
                }}
                accessible
                accessibilityLabel={`Posição ${index + 1}: ${byId[id]?.text || id}`}
              >
                <Text style={{ width: 28, color: C.codeMuted || C.muted, fontWeight: '800' }}>{index + 1}.</Text>
                <Text style={{ flex: 1, fontFamily: MONO, fontSize: 13, color: C.codeText || C.onPrimary || '#fff' }}>
                  {byId[id]?.text || id}
                </Text>
                <Pressable
                  onPress={() => shift(id, -1)}
                  disabled={disabled || index === 0}
                  accessibilityRole="button"
                  accessibilityLabel={`Mover ${byId[id]?.text || id} para cima`}
                  style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center', opacity: index === 0 || disabled ? 0.35 : 1 }}
                >
                  <Ionicons name="chevron-up" size={20} color={C.codeIcon || C.muted} />
                </Pressable>
                <Pressable
                  onPress={() => shift(id, 1)}
                  disabled={disabled || index === order.length - 1}
                  accessibilityRole="button"
                  accessibilityLabel={`Mover ${byId[id]?.text || id} para baixo`}
                  style={{
                    width: 40,
                    height: 40,
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: index === order.length - 1 || disabled ? 0.35 : 1,
                  }}
                >
                  <Ionicons name="chevron-down" size={20} color={C.codeIcon || C.muted} />
                </Pressable>
              </View>
            ))}
          </View>
        </CodeCard>
      ) : (
        <View>
          {pickOptions.map((opt) => {
            const selected = pickId === opt.id
            return (
              <Pressable
                key={opt.id}
                onPress={() => {
                  if (disabled) return
                  buzz.tap()
                  if (onChangePick) onChangePick(opt.id, opt.order)
                }}
                disabled={disabled}
                accessibilityRole="radio"
                accessibilityState={{ selected: !!selected }}
                accessibilityLabel={(selected ? 'Selecionado. ' : '') + (opt.label || '')}
                style={{
                  marginBottom: 8,
                  borderWidth: 2,
                  borderColor: selected ? C.primary : C.line,
                  backgroundColor: C.card,
                  padding: 12,
                  minHeight: 48,
                  justifyContent: 'center',
                }}
              >
                <Text style={{ fontFamily: MONO, fontSize: 12, color: C.ink, fontWeight: '600' }}>{opt.label}</Text>
              </Pressable>
            )
          })}
        </View>
      )}
    </View>
  )
}

function ModeChip({ label, selected, onPress, disabled }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="tab"
      accessibilityState={{ selected: !!selected }}
      accessibilityLabel={(selected ? 'Selecionado. ' : '') + label}
      style={{
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderWidth: 2,
        borderColor: selected ? C.primary : C.line,
        backgroundColor: C.card,
        minHeight: 44,
        justifyContent: 'center',
      }}
    >
      <Text style={{ fontWeight: '800', fontSize: 13, color: C.ink }}>{label}</Text>
    </Pressable>
  )
}
