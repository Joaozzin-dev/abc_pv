

import { EVIDENCE_LEVELS } from './concepts.js'



export const DAY_MS = 24 * 60 * 60 * 1000

export function createEmptyLearnerState(learnerId = 'local') {
  return {
    learnerId,
    attempts: [],
    concepts: {},
    objectives: {},
    activityStats: {},
  }
}


export function isConceptualFailure(failureKind) {
  return failureKind === 'conceptual' || failureKind === 'unknown'
}


export function recordAttempt(state, event) {
  const next = {
    ...state,
    attempts: state.attempts.concat([event]),
    concepts: { ...state.concepts },
    objectives: { ...state.objectives },
    activityStats: { ...state.activityStats },
  }

  const stats = next.activityStats[event.activityId] || { attempts: 0, successes: 0, revealSuccesses: 0 }
  stats.attempts += 1
  if (event.success) {
    stats.successes += 1
    if (event.usedRevealHint) stats.revealSuccesses += 1
  }
  next.activityStats[event.activityId] = stats

  for (const cid of event.conceptIds || []) {
    next.concepts[cid] = updateConceptSummary(next.concepts[cid], event)
  }
  for (const oid of event.objectiveIds || []) {
    next.objectives[oid] = updateObjectiveSummary(next.objectives[oid], event)
  }

  return next
}

function updateConceptSummary(prev, event) {
  const s = prev || {
    attempts: 0,
    autonomousSuccesses: 0,
    revealSuccesses: 0,
    conceptualErrors: 0,
    recentErrorCodes: [],
    highestEvidence: 'none',
    hintDependency: 0,
  }
  s.attempts += 1
  if (event.success && !event.usedRevealHint) {
    s.autonomousSuccesses += 1
    s.highestEvidence = maxLevel(s.highestEvidence, inferLevelFromEvent(event))
  } else if (event.success && event.usedRevealHint) {
    s.revealSuccesses += 1
    s.highestEvidence = maxLevel(s.highestEvidence, 'recognition')
  } else if (!event.success && isConceptualFailure(event.failureKind)) {
    s.conceptualErrors += 1
    if (event.errorCode) {
      s.recentErrorCodes = s.recentErrorCodes.concat([event.errorCode]).slice(-5)
    }
  }
  if (event.maxHintLevelUsed > 0) {
    s.hintDependency = Math.max(s.hintDependency, event.maxHintLevelUsed)
  }
  return { ...s }
}

function updateObjectiveSummary(prev, event) {
  const s = prev || {
    attempts: 0,
    autonomousSuccesses: 0,
    status: 'not_started',
  }
  s.attempts += 1
  if (event.success && !event.usedRevealHint) s.autonomousSuccesses += 1
  if (s.autonomousSuccesses >= 1) s.status = 'in_progress'
  if (event.success && event.usedRevealHint) s.status = 'needs_support'
  if (!event.success) s.status = s.autonomousSuccesses > 0 ? 'in_progress' : 'needs_support'
  return { ...s }
}

function inferLevelFromEvent(event) {
  if (!event.success) return 'none'
  if (event.usedRevealHint) return 'recognition'
  return event.claimedLevel || 'comprehension'
}

function levelIndex(l) {
  const i = EVIDENCE_LEVELS.indexOf(l)
  return i < 0 ? 0 : i
}

export function maxLevel(a, b) {
  return levelIndex(a) >= levelIndex(b) ? a : b
}


export function hasConsistentMastery(state, conceptId, { minAutonomous = 2, minSpanMs = 1, minDistinctDays = 1, minLevel = 'none' } = {}) {
  const minIdx = levelIndex(minLevel)
  const events = (state.attempts || []).filter(
    (e) =>
      (e.conceptIds || []).includes(conceptId) &&
      e.success &&
      !e.usedRevealHint &&
      !(e.maxHintLevelUsed > 0) &&
      levelIndex(e.claimedLevel) >= minIdx
  )
  if (events.length < minAutonomous) return false
  const times = events.map((e) => e.timestamp).sort((a, b) => a - b)
  if (times[times.length - 1] - times[0] < minSpanMs) return false
  const days = new Set(events.map((e) => new Date(e.timestamp).toISOString().slice(0, 10)))
  return days.size >= minDistinctDays
}


export function normalizeLearnerState(state, learnerId = 'local') {
  const attempts = state && Array.isArray(state.attempts) ? state.attempts : []
  let next = createEmptyLearnerState(state?.learnerId || learnerId)
  const seen = new Set()
  for (const a of attempts) {
    if (!a || typeof a !== 'object') continue
    if (a.id !== undefined) {
      if (seen.has(a.id)) continue
      seen.add(a.id)
    }
    next = recordAttempt(next, a)
  }
  return next
}
