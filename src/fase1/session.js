
import { FASE1_ITEMS } from './bank/items.js'
import { recordAttempt, normalizeLearnerState } from '../activities/adaptive/index.js'
import { buildRecord } from './evidence.js'
import { nextMove } from './planner.js'

export function newSessionId() {
  return 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
}

export function createFase1Session(restoredLearner = null) {
  const learner = normalizeLearnerState(restoredLearner, 'local')
  return {
    sessionId: newSessionId(),
    learner,
    seenItemIds: [...new Set(learner.attempts.map((a) => a.activityId))],
    stepIndex: 0,
  }
}

const CATALOG = FASE1_ITEMS.map((i) => ({
  id: i.id,
  objectiveId: i.objectiveId,
  type: i.type,
  difficulty: i.difficulty,
  variantOf: i.variantOf,
}))

export function pickNextItem(session) {
  const move = nextMove({ learner: session.learner, catalog: CATALOG, seenIds: session.seenItemIds || [] })
  if (move.kind === 'item') {
    return { action: 'item', itemId: move.itemId, objectiveId: move.objectiveId, rule: move.rule, reason: move.reason }
  }
  if (move.kind === 'complete') return { action: 'phase_complete', itemId: null, reason: move.reason }
  return { action: 'gap', itemId: null, objectiveId: move.objectiveId, reason: move.reason }
}

export function recordItemAttempt(session, item, evaluation, maxHintLevelUsed) {
  const attemptNo = session.learner.attempts.filter((a) => a.activityId === item.id).length + 1
  const record = buildRecord({
    sessionId: session.sessionId,
    attemptNo,
    item,
    ev: evaluation,
    hintLevel: maxHintLevelUsed || 0,
  })
  if (session.learner.attempts.some((a) => a.id === record.id)) return session
  const learner = recordAttempt(session.learner, record)
  const seenItemIds = (session.seenItemIds || []).includes(item.id)
    ? session.seenItemIds
    : [...(session.seenItemIds || []), item.id]
  return { ...session, learner, seenItemIds, stepIndex: (session.stepIndex || 0) + 1 }
}
