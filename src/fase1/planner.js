
import {
  selectNext,
  arePhaseObjectivesSatisfied,
  isObjectiveSatisfied,
  conceptMasteryStrict,
  getObjective,
  activitiesForObjective,
  PHASE_OBJECTIVE_ORDER,
  EVIDENCE_LEVELS,
} from '../activities/adaptive/index.js'
import { getActivityMeta } from '../activities/adaptive/activityMeta.js'
import { getItem } from './bank/items.js'
import { primmOf, BEFORE_CREATE } from './bank/primm.js'

const PHASE = 'fase1'
const objectives = () => PHASE_OBJECTIVE_ORDER[PHASE] || []


export function primmAllowed(itemId, attempts) {
  const stage = primmOf(getItem(itemId))
  if (stage !== 'criar') return true
  return (attempts || []).some((a) => BEFORE_CREATE.includes(primmOf(getItem(a.activityId))))
}

export function isAutonomousAttempt(a) {
  return !!a && a.success === true && !a.usedRevealHint && !(a.maxHintLevelUsed > 0) && !(a.wrongAttempts > 0)
}

function attemptsOf(learner) {
  return (learner && learner.attempts) || []
}

function autonomousOf(learner, objectiveId) {
  return attemptsOf(learner).filter((a) => isAutonomousAttempt(a) && (a.objectiveIds || []).includes(objectiveId))
}

function bestLevel(list) {
  let best = 'none'
  for (const a of list) {
    if (EVIDENCE_LEVELS.indexOf(a.claimedLevel) > EVIDENCE_LEVELS.indexOf(best)) best = a.claimedLevel
  }
  return best
}


export function nextMove({ learner, catalog = [], seenIds = [] }) {
  if (arePhaseObjectivesSatisfied(learner, objectives())) {
    return { kind: 'complete', reason: 'Todos os objetivos da Fase 1 têm evidência autônoma no motor.' }
  }

  const attempts0 = attemptsOf(learner)
  const lastAttempt = attemptsOf(learner)[attemptsOf(learner).length - 1]
  if (lastAttempt && !lastAttempt.success && lastAttempt.failureKind === 'interaction') {
    const interactionTimes = attemptsOf(learner).filter((a) => a.activityId === lastAttempt.activityId && a.failureKind === 'interaction').length
    if (interactionTimes <= 1) {
      return { kind: 'item', itemId: lastAttempt.activityId, objectiveId: (lastAttempt.objectiveIds || [])[0], rule: 'retry_interaction', reason: 'falha de interação, não de aprendizagem: tentar de novo' }
    }
  }
  if (!attempts0.some(isAutonomousAttempt)) {
    const guided = catalog.find(
      (i) =>
        !attemptsOf(learner).some((a) => a.activityId === i.id) && (getActivityMeta(i.id)?.roles || []).includes('guided_example') && !(seenIds || []).includes(i.id)
    )
    if (guided) return { kind: 'item', itemId: guided.id, objectiveId: guided.objectiveId, rule: 'teach_first', reason: 'ensinar antes de cobrar: exemplo guiado primeiro' }
  }

  const allowed = catalog.filter((i) => primmAllowed(i.id, attemptsOf(learner)))
  const isRemediation = (i) => (getActivityMeta(i.id)?.roles || []).includes('remediation')
  let offered = allowed.filter((i) => !isRemediation(i))
  let decision = selectNext(learner, { phase: PHASE, availableActivityIds: offered.map((i) => i.id) })
  if (decision.diagnosis && decision.diagnosis.kind === 'recurring_misconception') {
    const withSupport = selectNext(learner, { phase: PHASE, availableActivityIds: allowed.map((i) => i.id) })
    if (withSupport.activityId) {
      decision = withSupport
      offered = allowed
    }
  }
  if (decision.action === 'phase_objectives_satisfied') return { kind: 'complete', reason: decision.reason }

  const objectiveId = decision.objectiveId
  const attempts = attemptsOf(learner)
  const seen = new Set([...(seenIds || []), ...attempts.map((a) => a.activityId)])

  if (decision.diagnosis && decision.diagnosis.kind === 'interaction_issue') {
    const inObj = attempts.filter((a) => (a.objectiveIds || []).includes(objectiveId))
    const last = inObj[inObj.length - 1]
    if (last && !last.success && last.failureKind === 'interaction') {
      const times = attempts.filter((a) => a.activityId === last.activityId && a.failureKind === 'interaction').length
      if (times <= 1) {
        return { kind: 'item', itemId: last.activityId, objectiveId, rule: 'retry_interaction', reason: 'falha de interação, não de aprendizagem: tentar de novo' }
      }
    }
  }

  if (decision.action === 'assign_activity' && decision.activityId && !seen.has(decision.activityId)) {
    return { kind: 'item', itemId: decision.activityId, objectiveId, rule: 'engine', reason: decision.reason }
  }

  if (decision.action === 'assign_activity' || (decision.diagnosis && decision.diagnosis.kind === 'interaction_issue')) {
    const pool = new Set(activitiesForObjective(objectiveId).map((m) => m.id))
    const alt = offered
      .filter((i) => pool.has(i.id) && !seen.has(i.id))
      .sort((a, b) => (a.difficulty ?? 0) - (b.difficulty ?? 0))[0]
    if (alt) return { kind: 'item', itemId: alt.id, objectiveId, rule: 'alternative', reason: 'situação nova da mesma habilidade (a anterior já foi respondida)' }
  }

  const exhausted = !!decision.activityId && seen.has(decision.activityId)
  const reason = exhausted
    ? 'Não há atividade nova neste ponto: as que restam já foram respondidas. Precisa de intervenção do professor.'
    : decision.reason
  return { kind: 'gap', objectiveId, reason }
}

export function report(learner) {
  return objectives().map((objectiveId) => {
    const obj = getObjective(objectiveId)
    const attempts = attemptsOf(learner).filter((a) => (a.objectiveIds || []).includes(objectiveId))
    const auto = autonomousOf(learner, objectiveId)
    return {
      objectiveId,
      title: obj ? obj.title : objectiveId,
      satisfied: isObjectiveSatisfied(learner, objectiveId),
      bestAutonomousLevel: bestLevel(auto),
      autonomousCount: auto.length,
      guidedCount: attempts.filter((a) => a.success && !isAutonomousAttempt(a)).length,
      learningFails: attempts.filter((a) => !a.success && a.failureKind !== 'interaction').length,
      interactionFails: attempts.filter((a) => !a.success && a.failureKind === 'interaction').length,
      consistentMastery: obj ? obj.conceptIds.some((c) => conceptMasteryStrict(learner, c)) : false,
    }
  })
}

export function realTotals(learner) {
  const attempts = attemptsOf(learner)
  return {
    stars: Math.min(5, attempts.filter(isAutonomousAttempt).length),
    mistakes: attempts.filter((a) => !a.success).length,
  }
}
