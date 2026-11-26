
export function stopSpeech() {}

export function speakCharacter(text) {
  if (!text) return
  try {
    const { AccessibilityInfo } = require('react-native')
    AccessibilityInfo.announceForAccessibility?.(String(text))
  } catch (_) {}
}
