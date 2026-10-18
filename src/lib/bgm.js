/**
 * Música de fundo do menu/fases + som de "entrar na fase".
 * Arquivos: assets/sounds/music.wav (loop) e assets/sounds/good.wav.
 *
 * - Usa expo-audio (createAudioPlayer). Se o módulo não existir, tudo vira no-op, o app não quebra.
 * - Respeita o "Som e música" do Perfil (music.isMuted() de lib/sounds).
 * - stop() é adiado ~250 ms e cancelado por um start() logo em seguida: ao ir do menu para uma fase
 *   a música continua sem reiniciar.
 */
import { music } from './sounds'

let EA = null
try {
  EA = require('expo-audio')
} catch (_) {}

const MUSIC_SRC = require('../assets/sounds/music.wav')
const GOOD_SRC = require('../assets/sounds/good.wav')

let bgmPlayer = null
let goodPlayer = null
let wanted = false
let stopTimer = null
let modeSet = false

const muted = () => {
  try {
    return !!music?.isMuted?.()
  } catch (_) {
    return false
  }
}

function setupMode() {
  if (modeSet || !EA?.setAudioModeAsync) return
  modeSet = true
  try {
    EA.setAudioModeAsync({ playsInSilentMode: true }).catch(() => {})
  } catch (_) {}
}

function getBgm() {
  if (!EA?.createAudioPlayer) return null
  if (!bgmPlayer) {
    try {
      setupMode()
      bgmPlayer = EA.createAudioPlayer(MUSIC_SRC)
      bgmPlayer.loop = true
      bgmPlayer.volume = 0.35
      // Reserva: se o loop nativo falhar (música curta), recomeça quando termina.
      bgmPlayer.addListener?.('playbackStatusUpdate', (st) => {
        if (st?.didJustFinish && wanted && !muted()) {
          try {
            bgmPlayer.seekTo(0)
            bgmPlayer.play()
          } catch (_) {}
        }
      })
    } catch (_) {
      bgmPlayer = null
    }
  }
  return bgmPlayer
}

export const bgm = {
  /** Começa (ou continua) a música em loop. */
  start() {
    wanted = true
    clearTimeout(stopTimer)
    if (muted()) return
    const p = getBgm()
    try {
      if (p && !p.playing) {
        if (p.duration && p.currentTime >= p.duration - 0.1) p.seekTo(0)
        p.play()
      }
    } catch (_) {}
  },
  /** Para a música (adiado, para não reiniciar ao trocar de tela). */
  stop() {
    wanted = false
    clearTimeout(stopTimer)
    stopTimer = setTimeout(() => {
      if (wanted) return
      try {
        bgmPlayer?.pause()
        bgmPlayer?.seekTo?.(0)
      } catch (_) {}
    }, 250)
  },
  /** Para na hora (usado quando a fase troca para a música própria da Speed Run). */
  stopNow() {
    wanted = false
    clearTimeout(stopTimer)
    try {
      bgmPlayer?.pause()
      bgmPlayer?.seekTo?.(0)
    } catch (_) {}
  },
  /** Chame quando o usuário ligar/desligar o som no Perfil. */
  setMuted(m) {
    if (m) {
      try {
        bgmPlayer?.pause()
      } catch (_) {}
    } else if (wanted) {
      bgm.start()
    }
  },
  /** good.wav: toque numa fase. */
  playGood() {
    if (muted() || !EA?.createAudioPlayer) return
    try {
      setupMode()
      if (!goodPlayer) goodPlayer = EA.createAudioPlayer(GOOD_SRC)
      goodPlayer.seekTo(0)
      goodPlayer.play()
    } catch (_) {}
  },
}

export default bgm