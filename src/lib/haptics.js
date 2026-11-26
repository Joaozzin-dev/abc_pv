import { Platform, Vibration } from 'react-native'
import * as Haptics from 'expo-haptics'

let enabled = true
let strong = false
let fired = 0

export const setHapticsEnabled = (v) => {
  enabled = v !== false
}

export const setHapticsStrong = (v) => {
  strong = v === true
}

export const isHapticsStrong = () => strong

export const hapticCount = () => fired

const S = Haptics.ImpactFeedbackStyle
const N = Haptics.NotificationFeedbackType
const android = Platform.OS === 'android'

const swallow = (p) => {
  try {
    p?.catch?.(() => {})
  } catch (_) {}
}

const impact = (style) => swallow(Haptics.impactAsync(style))
const notify = (type) => swallow(Haptics.notificationAsync(type))
const later = (ms, fn) => setTimeout(fn, ms)

const normal = {
  press: () => impact(S.Medium),
  tap: () => impact(S.Light),
  long: () => impact(S.Heavy),
  blocked: () => notify(N.Warning),
  success: () => notify(N.Success),
  error: () => notify(N.Error),
  warning: () => notify(N.Warning),
  win: () => {
    notify(N.Success)
    later(160, () => impact(S.Heavy))
  },
}

const strongAndroid = {
  press: () => Vibration.vibrate(50),
  tap: () => Vibration.vibrate(35),
  long: () => Vibration.vibrate(110),
  blocked: () => Vibration.vibrate([0, 35, 45, 35]),
  success: () => Vibration.vibrate([0, 80, 50, 80]),
  error: () => Vibration.vibrate([0, 150, 60, 150]),
  warning: () => Vibration.vibrate([0, 110, 60, 70]),
  win: () => Vibration.vibrate([0, 90, 50, 90, 50, 240]),
}

const strongIos = {
  press: () => {
    impact(S.Heavy)
    later(60, () => impact(S.Rigid))
  },
  tap: () => {
    impact(S.Heavy)
  },
  long: () => {
    impact(S.Heavy)
    later(70, () => impact(S.Heavy))
    later(140, () => impact(S.Rigid))
  },
  blocked: () => {
    notify(N.Warning)
    later(90, () => impact(S.Heavy))
  },
  success: () => {
    notify(N.Success)
    later(90, () => impact(S.Heavy))
  },
  error: () => {
    notify(N.Error)
    later(90, () => impact(S.Heavy))
    later(180, () => impact(S.Heavy))
  },
  warning: () => {
    notify(N.Warning)
    later(90, () => impact(S.Heavy))
  },
  win: () => {
    notify(N.Success)
    later(100, () => impact(S.Heavy))
    later(200, () => impact(S.Heavy))
    later(320, () => impact(S.Rigid))
  },
}

const fire = (kind) => {
  if (!enabled) return
  fired += 1
  const table = strong ? (android ? strongAndroid : strongIos) : normal
  try {
    table[kind]()
  } catch (_) {
    try {
      Vibration.vibrate(40)
    } catch (__) {}
  }
}

export const buzz = {
  press: () => fire('press'),
  tap: () => fire('tap'),
  light: () => fire('tap'),
  longPress: () => fire('long'),
  blocked: () => fire('blocked'),
  ok: () => fire('success'),
  success: () => fire('success'),
  fail: () => fire('error'),
  error: () => fire('error'),
  warning: () => fire('warning'),
  win: () => fire('win'),
}
