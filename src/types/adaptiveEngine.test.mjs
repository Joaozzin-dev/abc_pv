
import {
  createEmptyLearnerState,
  recordAttempt,
  hasConsistentMastery,
  diagnoseConcept,
  selectNext,
  getActivityMeta,
} from '../activities/adaptive/index.js'

let failed = 0
function ok(name, cond) {
  if (cond) console.log('  ok', name)
  else {
    failed++
    console.log('  FAIL', name)
  }
}

function attempt(partial) {
  return {
    activityId: 'piloto-m1-estrutura-01',
    conceptIds: ['concept-program-structure', 'concept-inicio-role'],
    objectiveIds: ['obj-m1-structure-order'],
    success: false,
    maxHintLevelUsed: 0,
    usedRevealHint: false,
    errorCode: null,
    failureKind: 'conceptual',
    timestamp: Date.now(),
    ...partial,
  }
}

console.log('evidence + diagnosis')
let state = createEmptyLearnerState('t1')
ok('empty diagnosis none', diagnoseConcept(state, 'concept-program-structure').kind === 'none')

state = recordAttempt(state, attempt({
  activityId: 'piloto-m1-estrutura-02',
  conceptIds: ['concept-fim-role', 'concept-commands-between'],
  objectiveIds: ['obj-m1-structure-diagnose'],
  errorCode: 'fim_before_cmd',
}))
state = recordAttempt(state, attempt({
  activityId: 'piloto-m1-estrutura-02',
  conceptIds: ['concept-fim-role', 'concept-commands-between'],
  objectiveIds: ['obj-m1-structure-diagnose'],
  errorCode: 'fim_before_cmd',
  timestamp: Date.now() + 1,
}))
const dRec = diagnoseConcept(state, 'concept-fim-role')
ok('recurring misconception', dRec.kind === 'recurring_misconception')
ok('misconception code', dRec.misconceptionCodes.includes('fim_before_cmd'))

let s2 = createEmptyLearnerState('t2')
s2 = recordAttempt(s2, attempt({
  success: false,
  failureKind: 'interaction',
  errorCode: null,
  conceptIds: ['concept-program-structure'],
}))
ok('interaction not conceptual', diagnoseConcept(s2, 'concept-program-structure').kind === 'interaction_issue')

let s3 = createEmptyLearnerState('t3')
s3 = recordAttempt(s3, attempt({
  success: true,
  usedRevealHint: true,
  maxHintLevelUsed: 3,
  conceptIds: ['concept-inicio-role'],
  objectiveIds: ['obj-m1-structure-roles'],
}))
ok('hint dependent', diagnoseConcept(s3, 'concept-inicio-role').kind === 'hint_dependent')

let s4 = createEmptyLearnerState('t4')
s4 = recordAttempt(s4, attempt({
  success: true,
  usedRevealHint: false,
  conceptIds: ['concept-program-structure'],
  claimedLevel: 'comprehension',
  timestamp: 1000,
}))
s4 = recordAttempt(s4, attempt({
  success: true,
  usedRevealHint: false,
  conceptIds: ['concept-program-structure'],
  claimedLevel: 'comprehension',
  timestamp: 5000,
}))
ok('mastery span', hasConsistentMastery(s4, 'concept-program-structure', { minAutonomous: 2, minSpanMs: 1 }))

console.log('selector')
const avail = ['piloto-m1-estrutura-01', 'piloto-m1-estrutura-02']

const n0 = selectNext(createEmptyLearnerState('x'), { phase: 'fase1', availableActivityIds: avail })
ok('select intro', n0.action === 'assign_activity' && n0.activityId === 'piloto-m1-estrutura-01')

let sB = createEmptyLearnerState('b')
sB = recordAttempt(sB, attempt({
  activityId: 'piloto-m1-estrutura-02',
  conceptIds: ['concept-fim-role'],
  objectiveIds: ['obj-m1-structure-diagnose'],
  errorCode: 'fim_before_cmd',
}))
sB = recordAttempt(sB, attempt({
  activityId: 'piloto-m1-estrutura-02',
  conceptIds: ['concept-fim-role'],
  objectiveIds: ['obj-m1-structure-diagnose'],
  errorCode: 'fim_before_cmd',
  timestamp: Date.now() + 2,
}))
const nB = selectNext(sB, { phase: 'fase1', availableActivityIds: avail })
ok('select has action', nB.action === 'assign_activity' || nB.action === 'catalog_gap')

let sOne = createEmptyLearnerState('one')
sOne = recordAttempt(sOne, attempt({ success: true, usedRevealHint: false, conceptIds: ['concept-inicio-role'] }))
ok('single success not mastery', !hasConsistentMastery(sOne, 'concept-inicio-role', { minAutonomous: 2 }))

ok('meta exists', !!getActivityMeta('piloto-m1-estrutura-01'))

console.log(failed ? failed + ' FAILED' : 'ALL PASSED')
process.exit(failed ? 1 : 0)
