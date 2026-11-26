
import { useEffect, useRef } from 'react'
import { Animated } from 'react-native'
import { useReduceMotion } from '../a11y'

export default function StageFade({ stageKey, children }) {
  const reduce = useReduceMotion()
  const v = useRef(new Animated.Value(reduce ? 1 : 0)).current

  useEffect(() => {
    if (reduce) {
      v.setValue(1)
      return
    }
    v.setValue(0)
    Animated.timing(v, { toValue: 1, duration: 220, useNativeDriver: true }).start()
  }, [stageKey])

  if (reduce) return children
  return (
    <Animated.View
      style={{
        opacity: v,
        transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }],
      }}
    >
      {children}
    </Animated.View>
  )
}
