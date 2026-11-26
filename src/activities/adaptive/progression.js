

import { getObjective } from './concepts.js'
import { getActivityMeta } from './activityMeta.js'
import { hasConsistentMastery, DAY_MS } from './evidenceModel.js'

const COMPREHENSION_OR_ABOVE = ['comprehension', 'application', 'transfer', 'consistent_mastery']


export function autonomousSuccessesForObjective(state, objectiveId) {
  return (state.attempts || []).filter(
    (e) =>
      (e.objectiveIds || []).includes(objectiveId) &&
      e.success &&
      !e.usedRevealHint
  )
}


export function autonomousAtLeast(state, objectiveId, minLevel) {
  const order = ['none', 'recognition', 'comprehension', 'application', 'transfer', 'consistent_mastery']
  const minIdx = order.indexOf(minLevel)
  return autonomousSuccessesForObjective(state, objectiveId).filter((e) => {
    const idx = order.indexOf(e.claimedLevel || 'none')
    return idx >= minIdx
  })
}


export function hasAutonomousApplication(state, conceptIds) {
  return (state.attempts || []).some((e) => {
    if (!e.success || e.usedRevealHint) return false
    if (e.claimedLevel !== 'application') return false
    const meta = getActivityMeta(e.activityId)
    if (!meta || !(meta.roles || []).includes('application')) return false
    return (e.conceptIds || []).some((c) => conceptIds.includes(c))
  })
}

export function hasAutonomousTransfer(state, conceptIds) {
  return (state.attempts || []).some((e) => {
    if (!e.success || e.usedRevealHint) return false
    if (e.claimedLevel !== 'transfer') return false
    const meta = getActivityMeta(e.activityId)
    if (!meta || !(meta.roles || []).includes('transfer')) return false
    return (e.conceptIds || []).some((c) => conceptIds.includes(c))
  })
}


export function isObjectiveSatisfied(state, objectiveId) {
  const obj = getObjective(objectiveId)
  if (!obj) return false

  const auto = autonomousSuccessesForObjective(state, objectiveId)
  if (auto.length === 0) return false

  if (objectiveId === 'obj-m1-structure-apply') {
    return hasAutonomousApplication(state, obj.conceptIds)
  }
  if (objectiveId === 'obj-m1-structure-transfer') {
    return hasAutonomousTransfer(state, obj.conceptIds)
  }
  return auto.some((e) => COMPREHENSION_OR_ABOVE.includes(e.claimedLevel))
}


export function arePhaseObjectivesSatisfied(state, objectiveIds) {
  if (!objectiveIds || objectiveIds.length === 0) return false
  return objectiveIds.every((id) => isObjectiveSatisfied(state, id))
}


export function mapUnlockAllowed(state, objectiveIds) {
  return arePhaseObjectivesSatisfied(state, objectiveIds)
}


export function conceptMasteryStrict(state, conceptId) {
  return hasConsistentMastery(state, conceptId, {
    minAutonomous: 2,
    minSpanMs: DAY_MS,
    minDistinctDays: 2,
    minLevel: 'application',
  })
}
