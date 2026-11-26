

export const EVIDENCE_SCHEMA = 2

const INTERACTION_CODES = new Set(['empty', 'incomplete', 'not_submitted'])

export function failureKindOf(ev) {
  if (ev.ok) return 'none'
  return INTERACTION_CODES.has(ev.code) ? 'interaction' : 'conceptual'
}


export function isAutonomousEvent({ ok, hintLevel = 0, wrongAttempts = 0, usedRevealHint = false }) {
  return !!ok && hintLevel === 0 && !(wrongAttempts > 0) && !usedRevealHint
}


export function buildRecord({ sessionId, attemptNo, item, ev, hintLevel = 0, at }) {
  const when = at || new Date().toISOString()
  const ok = !!ev.ok
  return {
    id: `${sessionId}:${item.id}:${attemptNo}`,
    schema: EVIDENCE_SCHEMA,
    sessionId,
    at: when,
    day: when.slice(0, 10),
    timestamp: Date.parse(when),
    activityId: item.id,
    objectiveIds: [item.objectiveId],
    conceptIds: item.conceptIds || [],
    variantOf: item.variantOf || item.id,
    difficulty: Number.isFinite(item.difficulty) ? item.difficulty : null,
    type: item.type,
    attemptNo,
    success: ok,
    maxHintLevelUsed: hintLevel,
    usedRevealHint: !!ev.usedRevealHint,
    errorCode: ok ? null : ev.code || 'unknown',
    failureKind: failureKindOf(ev),
    claimedLevel: ev.claimedLevel || 'none',
    wrongAttempts: ev.wrongAttempts || 0,
    autonomous: isAutonomousEvent({ ok, hintLevel, wrongAttempts: ev.wrongAttempts, usedRevealHint: ev.usedRevealHint }),
  }
}
