
import {
  createEmptyLearnerState,
  recordAttempt,
  selectNext,
  diagnoseConcept,
  isObjectiveSatisfied,
  arePhaseObjectivesSatisfied,
  hasConsistentMastery,
} from '../activities/adaptive/index.js'
import { attemptFromPilotEvidence } from '../activities/adaptive/fromPilotEvidence.js'
import { PHASE_OBJECTIVE_ORDER } from '../activities/adaptive/concepts.js'
import { feedbackB, PART_B } from '../fases/m1TransferLogic.js'

const avail = [
  'm1-estrutura-ensinar-01',
  'piloto-m1-estrutura-01',
  'piloto-m1-estrutura-02',
  'm1-estrutura-construir-01',
  'm1-estrutura-aplicar-01',
  'm1-estrutura-transferir-01',
]
const objs = PHASE_OBJECTIVE_ORDER.fase1

let f = 0
const ok = (n, c) => {
  if (c) console.log('  ok', n)
  else {
    f++
    console.log('  FAIL', n)
  }
}

function ev(activityId, evidence, extra = {}) {
  return attemptFromPilotEvidence(activityId, evidence, extra)
}

console.log('1) Catalogo vazio != dominio')
let st = createEmptyLearnerState('gap')
let next = selectNext(st, { phase: 'fase1', availableActivityIds: ['piloto-m1-estrutura-01'] })
st = recordAttempt(
  st,
  ev('piloto-m1-estrutura-01', { recognition: true, comprehension: true }, { maxHintLevelUsed: 0 })
)
next = selectNext(st, {
  phase: 'fase1',
  availableActivityIds: ['piloto-m1-estrutura-01', 'piloto-m1-estrutura-02'],
})
let guard = 0
while (next.action === 'assign_activity' && guard < 20) {
  st = recordAttempt(
    st,
    ev(next.activityId, { recognition: true, comprehension: true }, {
      maxHintLevelUsed: 0,
      timestamp: Date.now() + guard,
    })
  )
  next = selectNext(st, {
    phase: 'fase1',
    availableActivityIds: ['piloto-m1-estrutura-01', 'piloto-m1-estrutura-02'],
  })
  guard++
}
ok('no false mastery without apply/transfer', next.action !== 'phase_objectives_satisfied')
ok('gap or still assign', next.action === 'catalog_gap' || next.action === 'assign_activity')
ok('mapUnlock false on gap', next.mapUnlockOk !== true)

console.log('2) Dica reveladora != dominio')
st = createEmptyLearnerState('hint')
st = recordAttempt(
  st,
  ev('m1-estrutura-aplicar-01', { application: true }, {
    maxHintLevelUsed: 3,
    claimedLevel: 'application',
  })
)
ok('reveal flagged', st.attempts[0].usedRevealHint === true)
ok('apply not satisfied with reveal', !isObjectiveSatisfied(st, 'obj-m1-structure-apply'))

console.log('3) Aprendiz rapido com evidencias reais')
st = createEmptyLearnerState('fast')
const ts = [1000, 2000, 3000, 4000, 5000, 6000, 7000]
for (const oid of ['obj-m1-structure-order', 'obj-m1-structure-roles', 'obj-m1-structure-diagnose']) {
  st = recordAttempt(st, {
    activityId: 'piloto-m1-estrutura-01',
    conceptIds: ['concept-program-structure', 'concept-inicio-role', 'concept-fim-role'],
    objectiveIds: [oid],
    success: true,
    usedRevealHint: false,
    maxHintLevelUsed: 0,
    errorCode: null,
    failureKind: 'unknown',
    timestamp: ts[0] + objs.indexOf(oid),
    claimedLevel: 'comprehension',
  })
}
st = recordAttempt(st, {
  activityId: 'm1-estrutura-aplicar-01',
  conceptIds: ['concept-program-structure', 'concept-commands-between'],
  objectiveIds: ['obj-m1-structure-apply'],
  success: true,
  usedRevealHint: false,
  maxHintLevelUsed: 0,
  errorCode: null,
  failureKind: 'unknown',
  timestamp: ts[5],
  claimedLevel: 'application',
})
st = recordAttempt(st, {
  activityId: 'm1-estrutura-transferir-01',
  conceptIds: ['concept-program-structure', 'concept-inicio-role', 'concept-fim-role'],
  objectiveIds: ['obj-m1-structure-transfer'],
  success: true,
  usedRevealHint: false,
  maxHintLevelUsed: 0,
  errorCode: null,
  failureKind: 'unknown',
  timestamp: ts[6],
  claimedLevel: 'transfer',
})
ok('all objectives satisfied', arePhaseObjectivesSatisfied(st, objs))
next = selectNext(st, { phase: 'fase1', availableActivityIds: avail })
ok('phase satisfied action', next.action === 'phase_objectives_satisfied')
ok('map unlock ok', next.mapUnlockOk === true)

console.log('4) Erro recorrente')
st = createEmptyLearnerState('recur')
st = recordAttempt(st, {
  activityId: 'piloto-m1-estrutura-02',
  conceptIds: ['concept-fim-role'],
  objectiveIds: ['obj-m1-structure-diagnose'],
  success: false,
  usedRevealHint: false,
  maxHintLevelUsed: 0,
  errorCode: 'fim_before_cmd',
  failureKind: 'conceptual',
  timestamp: 1,
  claimedLevel: 'none',
})
st = recordAttempt(st, {
  activityId: 'piloto-m1-estrutura-02',
  conceptIds: ['concept-fim-role'],
  objectiveIds: ['obj-m1-structure-diagnose'],
  success: false,
  usedRevealHint: false,
  maxHintLevelUsed: 0,
  errorCode: 'fim_before_cmd',
  failureKind: 'conceptual',
  timestamp: 2,
  claimedLevel: 'none',
})
ok('recurring diag', diagnoseConcept(st, 'concept-fim-role').kind === 'recurring_misconception')
st = recordAttempt(st, {
  activityId: 'piloto-m1-estrutura-01',
  conceptIds: ['concept-program-structure'],
  objectiveIds: ['obj-m1-structure-order'],
  success: true,
  usedRevealHint: false,
  maxHintLevelUsed: 0,
  errorCode: null,
  failureKind: 'unknown',
  timestamp: 3,
  claimedLevel: 'recognition',
})
st = recordAttempt(st, {
  activityId: 'piloto-m1-estrutura-01',
  conceptIds: ['concept-inicio-role'],
  objectiveIds: ['obj-m1-structure-roles'],
  success: true,
  usedRevealHint: false,
  maxHintLevelUsed: 0,
  errorCode: null,
  failureKind: 'unknown',
  timestamp: 4,
  claimedLevel: 'comprehension',
})
next = selectNext(st, { phase: 'fase1', availableActivityIds: avail })
ok(
  'recurring not phase satisfied',
  next.action !== 'phase_objectives_satisfied'
)
ok(
  'recurring alt or gap',
  next.action === 'catalog_gap' || next.action === 'assign_activity'
)

console.log('5) Interacao != conceitual')
st = createEmptyLearnerState('a11y')
st = recordAttempt(st, {
  activityId: 'piloto-m1-estrutura-01',
  conceptIds: ['concept-program-structure'],
  objectiveIds: ['obj-m1-structure-order'],
  success: false,
  usedRevealHint: false,
  maxHintLevelUsed: 0,
  errorCode: null,
  failureKind: 'interaction',
  timestamp: 1,
  claimedLevel: 'none',
})
ok('interaction issue', diagnoseConcept(st, 'concept-program-structure').kind === 'interaction_issue')

console.log('6) Avancar sem evidencia')
st = createEmptyLearnerState('empty')
ok('empty not satisfied', !arePhaseObjectivesSatisfied(st, objs))
next = selectNext(st, { phase: 'fase1', availableActivityIds: avail })
ok('empty assigns', next.action === 'assign_activity')
ok('empty no map unlock', !next.mapUnlockOk)

console.log('7) Dominio em momentos distintos')
st = createEmptyLearnerState('span')
st = recordAttempt(st, {
  activityId: 'piloto-m1-estrutura-01',
  conceptIds: ['concept-program-structure'],
  objectiveIds: ['obj-m1-structure-order'],
  success: true,
  usedRevealHint: false,
  maxHintLevelUsed: 0,
  errorCode: null,
  failureKind: 'unknown',
  timestamp: 1000,
  claimedLevel: 'comprehension',
})
ok(
  'one shot not consistent mastery',
  !hasConsistentMastery(st, 'concept-program-structure', { minAutonomous: 2, minSpanMs: 1000 })
)
st = recordAttempt(st, {
  activityId: 'm1-estrutura-aplicar-01',
  conceptIds: ['concept-program-structure'],
  objectiveIds: ['obj-m1-structure-apply'],
  success: true,
  usedRevealHint: false,
  maxHintLevelUsed: 0,
  errorCode: null,
  failureKind: 'unknown',
  timestamp: 5000,
  claimedLevel: 'application',
})
ok(
  'span mastery',
  hasConsistentMastery(st, 'concept-program-structure', { minAutonomous: 2, minSpanMs: 1000 })
)

console.log('8) Transferencia')
ok('transfer B correct conceptual', feedbackB(PART_B.correctId).ok)
ok('transfer B wrong free order', !feedbackB('fim_early').ok)

console.log(f ? f + ' FAILED' : 'ALL PASSED')
process.exit(f ? 1 : 0)
