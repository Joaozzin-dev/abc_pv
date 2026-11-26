import React, { forwardRef } from 'react'
import { Pressable as RNPressable } from 'react-native'
import { buzz, hapticCount } from './haptics'

export function withHaptics(p) {
  const { onPress, onLongPress, onPressIn, disabled } = p
  const out = {}
  if (typeof onPress === 'function') {
    out.onPress = (e) => {
      const before = hapticCount()
      const result = onPress(e)
      if (hapticCount() === before) buzz.press()
      return result
    }
  }
  if (typeof onLongPress === 'function') {
    out.onLongPress = (e) => {
      const before = hapticCount()
      const result = onLongPress(e)
      if (hapticCount() === before) buzz.longPress()
      return result
    }
  }
  if (disabled && (typeof onPress === 'function' || typeof onLongPress === 'function')) {
    out.onPressIn = (e) => {
      buzz.blocked()
      if (typeof onPressIn === 'function') onPressIn(e)
    }
  }
  return out
}

export const Pressable = forwardRef(function Pressable(p, ref) {
  return <RNPressable ref={ref} {...p} {...withHaptics(p)} />
})
