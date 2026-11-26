


export function summarizeSession(state) {
  if (!state) {
    return {
      attemptCount: 0,
      activitiesTouched: [],
      autonomousSuccesses: 0,
      revealSuccesses: 0,
      conceptualErrors: 0,
      interactionFailures: 0,
      interpretationFailures: 0,
      recentAttempts: [],
    }
  }
  const attempts = state.attempts || []
  const activitiesTouched = []
  const seen = new Set()
  let autonomousSuccesses = 0
  let revealSuccesses = 0
  let conceptualErrors = 0
  let interactionFailures = 0
  let interpretationFailures = 0

  for (const e of attempts) {
    if (e.activityId && !seen.has(e.activityId)) {
      seen.add(e.activityId)
      activitiesTouched.push(e.activityId)
    }
    if (e.success && !e.usedRevealHint) autonomousSuccesses += 1
    if (e.success && e.usedRevealHint) revealSuccesses += 1
    if (!e.success && e.failureKind === 'conceptual') conceptualErrors += 1
    if (!e.success && e.failureKind === 'interaction') interactionFailures += 1
    if (!e.success && e.failureKind === 'interpretation') interpretationFailures += 1
  }

  const recentAttempts = attempts.slice(-8).map((e) => ({
    activityId: e.activityId,
    success: !!e.success,
    usedRevealHint: !!e.usedRevealHint,
    maxHintLevelUsed: e.maxHintLevelUsed || 0,
    errorCode: e.errorCode || null,
    failureKind: e.failureKind || 'unknown',
    claimedLevel: e.claimedLevel || 'none',
  }))

  return {
    attemptCount: attempts.length,
    activitiesTouched,
    autonomousSuccesses,
    revealSuccesses,
    conceptualErrors,
    interactionFailures,
    interpretationFailures,
    recentAttempts,
  }
}

export function formatSessionSummaryText(summary, recommendation) {
  const lines = [
    'Sessão (memória — não é validação pedagógica)',
    'Tentativas: ' + summary.attemptCount,
    'Atividades tocadas: ' + (summary.activitiesTouched.join(', ') || '(nenhuma)'),
    'Sucessos autônomos: ' + summary.autonomousSuccesses,
    'Sucessos com dica reveladora: ' + summary.revealSuccesses,
    'Erros conceituais registrados: ' + summary.conceptualErrors,
    'Falhas de interação: ' + summary.interactionFailures,
    'Falhas de interpretação/incompleto: ' + summary.interpretationFailures,
  ]
  if (recommendation) {
    lines.push('Motor: ' + recommendation.action + (recommendation.activityId ? ' → ' + recommendation.activityId : ''))
    lines.push('Motivo: ' + (recommendation.reason || ''))
  }
  return lines.join('\n')
}
