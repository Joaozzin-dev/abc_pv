
import { useStore } from '../../store/useStore'
import { createEmptyLearnerState, recordAttempt } from './evidenceModel.js'
import { attemptFromPilotEvidence } from './fromPilotEvidence.js'

function getState() {
  return useStore.getState()
}

export function getLearnerState() {
  const s = getState()
  return s.learnerAdaptive || createEmptyLearnerState(s.user?.uid || 'local')
}


export function commitAttempt(event, dedupeKey) {
  const st = getState()
  const key = dedupeKey || `${event.activityId}|${event.timestamp}|${event.success}|${event.errorCode || ''}|${event.usedRevealHint}`
  if (st.adaptiveAttemptKeys && st.adaptiveAttemptKeys[key]) return false

  const prev = st.learnerAdaptive || createEmptyLearnerState(st.user?.uid || 'local')
  const next = recordAttempt(prev, event)
  if (st.markAdaptiveAttemptKey) st.markAdaptiveAttemptKey(key)
  if (st.setLearnerAdaptive) st.setLearnerAdaptive(next)
  return true
}


export function commitFromEvidence(activityId, evidence, extra = {}, dedupeKey) {
  const event = attemptFromPilotEvidence(activityId, evidence, extra)
  return commitAttempt(event, dedupeKey)
}

export function resetLearnerAdaptiveSession() {
  const st = getState()
  if (st.setLearnerAdaptive) st.setLearnerAdaptive(createEmptyLearnerState(st.user?.uid || 'local'))
  if (st.setLearnerAdaptive) {
    useStore.setState({ adaptiveAttemptKeys: {} })
  }
}


export function commitInteractionIssue(activityId, detail = {}) {
  return commitAttempt(
    {
      activityId,
      conceptIds: detail.conceptIds || [],
      objectiveIds: detail.objectiveIds || [],
      success: false,
      maxHintLevelUsed: detail.maxHintLevelUsed || 0,
      usedRevealHint: false,
      errorCode: detail.errorCode || 'interaction',
      failureKind: 'interaction',
      timestamp: Date.now(),
      claimedLevel: 'none',
    },
    detail.dedupeKey || `${activityId}|interaction|${Date.now()}`
  )
}

export function failureKindForEmptyAnswer() {
  return 'interpretation'
}
