

export function setSoundEnabled() {}

const noop = () => {}

export const sfx = {
  tap: noop,
  deploy: noop,
  fail: noop,
  win: noop,
}

export const music = {
  isMuted: () => true,
  setMuted: noop,
  start: noop,
  stop: noop,
}

export const VOICE = {
  catia: { language: 'pt-BR', pitch: 1.05, rate: 0.9 },
  cliente: { language: 'pt-BR', pitch: 1.0, rate: 0.95 },
  tonho: { language: 'pt-BR', pitch: 0.92, rate: 0.93 },
}
