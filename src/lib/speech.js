/**
 * Leitor de tela do próprio app: fala as missões em voz alta (pt-BR), sem precisar do TalkBack/VoiceOver.
 * Usa expo-speech (instale com: npx expo install expo-speech). Se não existir, os botões "OUVIR" somem.
 */
let S = null
try {
  S = require('expo-speech')
} catch (_) {}

export const speechAvailable = !!S

// tira emojis e símbolos que o sintetizador leria em voz alta ("ponteiro apontando para a direita"...)
const clean = (t) =>
  String(t || '')
    .replace(/[\u{1F000}-\u{1FAFF}\u{2190}-\u{21FF}\u{2600}-\u{27BF}\u{FE0F}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()

export function speak(text, onEnd) {
  if (!S) return false
  const t = clean(text)
  if (!t) return false
  try {
    S.stop()
    S.speak(t, { language: 'pt-BR', rate: 0.95, onDone: onEnd, onStopped: onEnd, onError: onEnd })
    return true
  } catch (_) {
    return false
  }
}

export function stopSpeech() {
  try {
    S?.stop()
  } catch (_) {}
}
