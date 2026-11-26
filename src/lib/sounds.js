import { buzz } from './haptics'

export function setSoundEnabled() {}

export const sfx = {
  tap: () => {
    buzz.tap()
  },
  click: () => {
    buzz.tap()
  },
  select: () => {
    buzz.tap()
  },
  pick: () => {
    buzz.tap()
  },
  press: () => {
    buzz.press()
  },
  deploy: () => {
    buzz.ok()
  },
  good: () => {
    buzz.ok()
  },
  success: () => {
    buzz.ok()
  },
  correct: () => {
    buzz.ok()
  },
  star: () => {
    buzz.ok()
  },
  rank: () => {
    buzz.ok()
  },
  done: () => {
    buzz.ok()
  },
  fail: () => {
    buzz.fail()
  },
  bad: () => {
    buzz.fail()
  },
  error: () => {
    buzz.fail()
  },
  wrong: () => {
    buzz.fail()
  },
  lock: () => {
    buzz.fail()
  },
  win: () => {
    buzz.win()
  },
  level: () => {
    buzz.win()
  },
  victory: () => {
    buzz.win()
  },
  complete: () => {
    buzz.win()
  },
  finish: () => {
    buzz.win()
  },
  ticket: () => {
    buzz.ok()
  },
  warn: () => {
    buzz.warning()
  },
  warning: () => {
    buzz.warning()
  },
  blocked: () => {
    buzz.blocked()
  },
}

export const music = {
  isMuted: () => true,
  setMuted: () => {},
  start: () => {},
  stop: () => {},
}

export const VOICE = {
  catia: { language: 'pt-BR', pitch: 1.05, rate: 0.9 },
  cliente: { language: 'pt-BR', pitch: 1.0, rate: 0.95 },
  tonho: { language: 'pt-BR', pitch: 0.92, rate: 0.93 },
}
