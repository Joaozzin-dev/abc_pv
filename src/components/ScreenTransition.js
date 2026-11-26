import { useEffect, useRef, useState } from 'react'
import { Animated, StyleSheet, View } from 'react-native'
import { useTheme } from '../screens/ProfileScreen'

const TAB_ORDER = ['jornada', 'ranking', 'perfil']

function baseId(key) {
  return String(key || '').split(':')[0]
}

function directionBetween(fromKey, toKey) {
  const from = baseId(fromKey)
  const to = baseId(toKey)
  const a = TAB_ORDER.indexOf(from)
  const b = TAB_ORDER.indexOf(to)
  if (a >= 0 && b >= 0 && a !== b) return b > a ? 1 : -1
  if (from === 'jornada' && (to.startsWith('fase') || to === 'vale' || to === 'trail' || to === 'activity')) return 1
  if (to === 'jornada' && (from.startsWith('fase') || from === 'vale' || from === 'trail' || from === 'activity')) return -1
  return 0
}

export default function ScreenTransition({ screenKey, children }) {
  const t = useTheme()
  const reduce = !!t?.reduce
  const opacity = useRef(new Animated.Value(1)).current
  const translateX = useRef(new Animated.Value(0)).current
  const keyRef = useRef(screenKey)
  const kidsRef = useRef(children)
  const [shown, setShown] = useState(children)
  const [shownKey, setShownKey] = useState(screenKey)
  const busy = useRef(false)
  const pending = useRef(null)

  useEffect(() => {
    kidsRef.current = children
  }, [children])

  useEffect(() => {
    if (screenKey === keyRef.current) {
      if (!busy.current) setShown(children)
      return undefined
    }

    const fromKey = keyRef.current
    const toKey = screenKey
    keyRef.current = toKey

    const apply = () => {
      if (reduce) {
        opacity.setValue(1)
        translateX.setValue(0)
        setShownKey(toKey)
        setShown(kidsRef.current)
        busy.current = false
        const wait = pending.current
        pending.current = null
        if (wait) wait()
        return
      }
      const dir = directionBetween(fromKey, toKey)
      const outX = dir === 0 ? 0 : dir * 48
      const inX = dir === 0 ? 0 : -dir * 48
      busy.current = true
      Animated.parallel([
        Animated.timing(opacity, { toValue: 0, duration: 180, useNativeDriver: true }),
        Animated.timing(translateX, { toValue: outX, duration: 180, useNativeDriver: true }),
      ]).start(({ finished }) => {
        if (!finished) {
          busy.current = false
          return
        }
        setShownKey(toKey)
        setShown(kidsRef.current)
        translateX.setValue(inX)
        Animated.parallel([
          Animated.timing(opacity, { toValue: 1, duration: 280, useNativeDriver: true }),
          Animated.timing(translateX, { toValue: 0, duration: 280, useNativeDriver: true }),
        ]).start(() => {
          busy.current = false
          const wait = pending.current
          pending.current = null
          if (wait) wait()
        })
      })
    }

    if (busy.current) {
      pending.current = apply
      return undefined
    }
    apply()
    return undefined
  }, [screenKey, children, reduce, opacity, translateX])

  return (
    <View style={styles.fill}>
      <Animated.View style={[styles.fill, { opacity, transform: [{ translateX }] }]}>
        <View key={shownKey} style={styles.fill}>
          {shown}
        </View>
      </Animated.View>
    </View>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
})
