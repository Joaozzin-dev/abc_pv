

export const FAST_MS = 8000
export const REPEAT_ERROR_STREAK = 2
export const MASTERY_STREAK = 3
export const STRUGGLE_STREAK = 2


export function reactionFor({
  ok,
  hintUsed = false,
  wrongStreak = 0,
  cleanStreak = 0,
  sameError = false,
  struggling = false,
  recovered = false,
  fast = false,
}) {
  if (!ok) {
    if (sameError) return 'wrong_same'
    if (struggling) return 'struggle'
    return wrongStreak >= REPEAT_ERROR_STREAK ? 'wrong_again' : 'wrong'
  }
  if (recovered && !hintUsed) return 'recovered'
  if (hintUsed) return 'correct_hint'
  if (cleanStreak >= MASTERY_STREAK) return 'mastery'
  if (fast) return 'quick'
  return 'correct'
}

export function hintOutcome(level) {
  if (level >= 3) return 'hint_3'
  if (level === 2) return 'hint_2'
  return 'hint'
}

export function objectiveFailStreak(attempts = [], objectiveId) {
  let n = 0
  for (let i = attempts.length - 1; i >= 0; i -= 1) {
    const a = attempts[i]
    if (!(a.objectiveIds || []).includes(objectiveId)) continue
    if (a.success) break
    n += 1
  }
  return n
}

export function hadFailureOn(attempts = [], activityId) {
  return attempts.some((a) => a.activityId === activityId && !a.success)
}

export function isFast(elapsedMs) {
  return typeof elapsedMs === 'number' && elapsedMs >= 0 && elapsedMs < FAST_MS
}


const MOTION = {
  intro: { motion: 'none', icon: null, label: '' },
  explain: { motion: 'none', icon: null, label: '' },
  example: { motion: 'none', icon: null, label: '' },
  ask: { motion: 'none', icon: null, label: '' },
  hint: { motion: 'lean', icon: 'bulb', label: 'Dica' },
  hint_2: { motion: 'lean', icon: 'bulb', label: 'Dica mais direta' },
  hint_3: { motion: 'lean', icon: 'bulb', label: 'Última dica' },
  correct: { motion: 'bounce', icon: 'checkmark-circle', label: 'Acertou' },
  correct_hint: { motion: 'bounce', icon: 'bulb', label: 'Acertou com dica' },
  recovered: { motion: 'bounce', icon: 'trending-up', label: 'Acertou depois de rever' },
  quick: { motion: 'pulse', icon: 'flash', label: 'Resposta rápida' },
  mastery: { motion: 'pulse', icon: 'ribbon', label: 'Domínio demonstrado' },
  wrong: { motion: 'shake', icon: 'close-circle', label: 'Errou' },
  wrong_again: { motion: 'shake', icon: 'alert-circle', label: 'Errou de novo' },
  wrong_same: { motion: 'shake', icon: 'repeat', label: 'Mesmo erro de novo' },
  wrong_link: { motion: 'shake', icon: 'close-circle', label: 'Peça fora de ordem' },
  struggle: { motion: 'lean', icon: 'help-circle', label: 'Precisa de apoio' },
  review: { motion: 'none', icon: null, label: '' },
  complete: { motion: 'pulse', icon: 'trophy', label: 'Trecho concluído' },
  tutorial_intro: { motion: 'none', icon: null, label: '' },
  tutorial_ok: { motion: 'bounce', icon: 'checkmark-circle', label: 'Treino concluído' },
  tutorial_help: { motion: 'lean', icon: 'help-circle', label: 'Ajuda' },
}

export function motionFor(kind) {
  return MOTION[kind] || MOTION.ask
}

export function nextStreaks(prev = { wrong: 0, clean: 0 }, ok, hintUsed = false) {
  if (ok && !hintUsed) return { wrong: 0, clean: prev.clean + 1 }
  return { wrong: ok ? 0 : prev.wrong + 1, clean: 0 }
}


export function attemptReaction({
  objectiveId,
  activityId,
  prior = [],
  ok,
  hintUsed = false,
  answerKey,
  lastWrongKey,
  helpedBefore = false,
  elapsedMs,
  wrongStreak = 0,
  cleanStreak = 0,
}) {
  const wrongNow = ok ? 0 : wrongStreak + 1
  const cleanNow = ok && !hintUsed ? cleanStreak + 1 : 0
  return reactionFor({
    ok,
    hintUsed,
    wrongStreak: wrongNow,
    cleanStreak: cleanNow,
    sameError: !ok && lastWrongKey !== undefined && lastWrongKey === answerKey,
    struggling: !ok && objectiveFailStreak(prior, objectiveId) + 1 >= STRUGGLE_STREAK,
    recovered: ok && !hintUsed && (hadFailureOn(prior, activityId) || helpedBefore),
    fast: ok && !hintUsed && isFast(elapsedMs),
  })
}


export function isAutonomous(a) {
  return !!a && a.success === true && !a.usedRevealHint && !(a.maxHintLevelUsed > 0) && !(a.wrongAttempts > 0)
}
