/**
 * Vibração como alternativa (ou reforço) ao som de acerto e erro.
 * Ligada em Perfil → Movimento e toque → "Vibração em acertos e erros".
 * Usa expo-haptics se existir; senão, a Vibration do próprio React Native (sem dependência extra).
 */
import { Vibration } from 'react-native'

let H = null
try {
  H = require('expo-haptics')
} catch (_) {}

let enabled = false
export const setHapticsEnabled = (v) => {
  enabled = !!v
}

const run = (kind, pattern) => {
  if (!enabled) return
  try {
    if (H?.notificationAsync) {
      const T = H.NotificationFeedbackType
      H.notificationAsync(kind === 'fail' ? T.Error : T.Success).catch(() => {})
    } else {
      Vibration.vibrate(pattern)
    }
  } catch (_) {}
}

export const buzz = {
  ok: () => run('ok', [0, 40]),
  fail: () => run('fail', [0, 70, 60, 70]),
  win: () => run('ok', [0, 40, 60, 40, 60, 120]),
}
