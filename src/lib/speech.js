/**
 * Leitor de tela do próprio app: fala as missões em voz alta (pt-BR), sem precisar do TalkBack/VoiceOver.
 * Usa expo-speech (instale com: npx expo install expo-speech). Se não existir, os botões "OUVIR" somem.
 */
let S = null
try {
  S = require('expo-speech')
} catch (_) {}

export const speechAvailable = !!S

const DEFAULT_LANGUAGE = 'pt-BR'
const SPEECH_RATE = 0.92
const SENTENCE_PAUSE_MS = 240

let voicePromise
let sequenceId = 0
let pauseTimer = null

const clean = (text) =>
  String(text || '')
    .replace(/[\u{1F000}-\u{1FAFF}\u{2190}-\u{21FF}\u{2600}-\u{27BF}\u{FE0F}]/gu, ' ')
    .replace(/\r/g, '')
    .replace(/[\t ]+/g, ' ')
    .replace(/\n{2,}/g, '. ')
    .replace(/\n/g, ', ')
    .replace(/\s+([,.;!?])/g, '$1')
    .replace(/([,;:])(?=\S)/g, '$1 ')
    .replace(/([.!?])(?=\S)/g, '$1 ')
    .replace(/\s+/g, ' ')
    .trim()

const splitSentences = (text) => {
  const decimalSafe = text.replace(/(\d)\.(\d)/g, '$1\uE000$2')
  const parts = decimalSafe.match(/[^.!?…]+[.!?…]*/g) || [decimalSafe]
  return parts
    .map((part) => part.replace(/\uE000/g, '.').trim())
    .filter(Boolean)
}

async function getPreferredVoice() {
  if (!S?.getAvailableVoicesAsync) return null
  if (voicePromise) return voicePromise

  voicePromise = S.getAvailableVoicesAsync()
    .then((voices) => {
      const brazilianPortuguese = (voices || [])
        .filter((voice) => /^pt[-_]br(?:$|[-_])/i.test(voice.language || ''))
        .map((voice) => {
          const description = `${voice.name || ''} ${voice.identifier || ''}`
          let score = 0
          if (String(voice.quality || '').toLowerCase() === 'enhanced') score += 5
          if (/neural|natural|premium|enhanced|network|online/i.test(description)) score += 4
          if (/google|luciana|francisca|thalita|maria|brasil|brazil/i.test(description)) score += 2
          if (/compact|e.?speak/i.test(description)) score -= 3
          return { voice, score }
        })
        .sort((a, b) => b.score - a.score)

      const preferred = brazilianPortuguese[0]?.voice
      return preferred?.identifier || preferred?.voiceURI || null
    })
    .catch(() => null)

  return voicePromise
}

export function speak(text, onEnd) {
  if (!S) return false

  const cleanedText = clean(text)
  const sentences = splitSentences(cleanedText)
  if (!sentences.length) return false

  stopSpeech()
  const mine = sequenceId
  let index = 0
  let finished = false

  const finish = () => {
    if (mine !== sequenceId || finished) return
    finished = true
    if (pauseTimer) {
      clearTimeout(pauseTimer)
      pauseTimer = null
    }
    onEnd?.()
  }

  const playNext = (voice) => {
    if (mine !== sequenceId) return
    if (index >= sentences.length) {
      finish()
      return
    }

    const options = {
      language: DEFAULT_LANGUAGE,
      rate: SPEECH_RATE,
      pitch: 1.0,
      volume: 1.0,
      onDone: () => {
        if (mine !== sequenceId) return
        pauseTimer = setTimeout(() => playNext(voice), SENTENCE_PAUSE_MS)
      },
      onStopped: finish,
      onError: finish,
    }
    if (voice) options.voice = voice

    try {
      S.speak(sentences[index++], options)
    } catch (_) {
      finish()
    }
  }

  getPreferredVoice().then((voice) => {
    if (mine === sequenceId) playNext(voice)
  })
  return true
}

export function stopSpeech() {
  sequenceId += 1
  if (pauseTimer) {
    clearTimeout(pauseTimer)
    pauseTimer = null
  }
  try {
    S?.stop()
  } catch (_) {}
}
