
import { getActivityMeta } from './activityMeta.js'

export function attemptFromPilotEvidence(activityId, evidence, extra = {}) {
  const meta = getActivityMeta(activityId) || {
    primaryConceptIds: [],
    objectiveIds: [],
  }
  const usedReveal =
    !!evidence.orderAfterRevealHint ||
    !!evidence.partAAfterRevealHint ||
    (extra.maxHintLevelUsed || 0) >= 3

  const success =
    evidence.comprehension === true ||
    evidence.recognition === true ||
    evidence.autonomousOrder === true ||
    evidence.autonomousPartA === true ||
    evidence.application === true ||
    evidence.transfer === true

  let claimed = 'none'
  if (evidence.transfer) claimed = 'transfer'
  else if (evidence.application) claimed = 'application'
  else if (evidence.comprehension) claimed = 'comprehension'
  else if (evidence.recognition || evidence.autonomousOrder) claimed = 'recognition'
  if (extra.claimedLevel) claimed = extra.claimedLevel

  return {
    activityId,
    conceptIds: meta.primaryConceptIds || [],
    objectiveIds: meta.objectiveIds || [],
    success: !!success && !extra.forceFail,
    maxHintLevelUsed: extra.maxHintLevelUsed || 0,
    usedRevealHint: usedReveal,
    errorCode: extra.errorCode || null,
    failureKind: extra.failureKind || (success && !extra.forceFail ? 'unknown' : 'conceptual'),
    timestamp: extra.timestamp || Date.now(),
    claimedLevel: claimed,
  }
}
