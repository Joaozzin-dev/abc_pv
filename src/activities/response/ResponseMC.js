import { View, Text, Pressable } from '../../lib/themedRN'
import { C } from '../../lib/colors'
import { PixelBox, PX } from '../../lib/pixel'
import { MONO } from '../ui'
import { buzz } from '../../lib/haptics'

export default function ResponseMC({ options = [], value, onChange, disabled, mono }) {
  return (
    <View>
      {options.map((opt) => {
        const selected = value === opt.id
        return (
          <Pressable
            key={opt.id}
            onPress={() => {
              if (disabled) return
              buzz.tap()
              if (onChange) onChange(opt.id)
            }}
            disabled={disabled}
            accessibilityRole="radio"
            accessibilityState={{ selected: !!selected, disabled: !!disabled }}
            accessibilityLabel={(selected ? 'Selecionado. ' : '') + opt.label}
            style={{ marginBottom: 10, opacity: disabled && !selected ? 0.7 : 1 }}
          >
            {({ pressed }) => (
              <PixelBox
                fill={selected ? C.blueSoft || C.card : C.card}
                edge={selected ? C.primary : C.line}
                shadow={selected ? C.primaryDark || C.primary : C.line}
                pad={14}
                pressed={pressed && !disabled}
              >
                <Text
                  style={{
                    color: C.ink,
                    fontWeight: '700',
                    fontSize: 14,
                    lineHeight: 20,
                    fontFamily: mono || opt.mono ? MONO : undefined,
                  }}
                >
                  {opt.label}
                </Text>
              </PixelBox>
            )}
          </Pressable>
        )
      })}
    </View>
  )
}
