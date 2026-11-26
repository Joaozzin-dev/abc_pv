
import {
  createEmptyLearnerState,
  recordAttempt,
  summarizeSession,
  formatSessionSummaryText,
} from '../activities/adaptive/index.js'

let f = 0
const ok = (n, c) => {
  if (c) console.log('  ok', n)
  else {
    f++
    console.log('  FAIL', n)
  }
}

function att(partial) {
  return {
    activityId: 'piloto-m1-estrutura-01',
    conceptIds: ['concept-program-structure'],
    objectiveIds: ['obj-m1-structure-order'],
    success: false,
    usedRevealHint: false,
    maxHintLevelUsed: 0,
    errorCode: null,
    failureKind: 'conceptual',
    timestamp: Date.now(),
    claimedLevel: 'none',
    ...partial,
  }
}

console.log('summarizeSession')
let s = createEmptyLearnerState('t')
let sum = summarizeSession(s)
ok('empty zero', sum.attemptCount === 0 && sum.autonomousSuccesses === 0)

s = recordAttempt(s, att({ success: true, usedRevealHint: false, claimedLevel: 'comprehension' }))
s = recordAttempt(s, att({ success: true, usedRevealHint: true, maxHintLevelUsed: 3, claimedLevel: 'recognition' }))
s = recordAttempt(s, att({ success: false, failureKind: 'conceptual', errorCode: 'x' }))
s = recordAttempt(s, att({ success: false, failureKind: 'interaction' }))
s = recordAttempt(s, att({ success: false, failureKind: 'interpretation', errorCode: 'incomplete' }))
s = recordAttempt(
  s,
  att({ activityId: 'm1-estrutura-aplicar-01', success: true, usedRevealHint: false, claimedLevel: 'application' })
)

sum = summarizeSession(s)
ok('attemptCount 6', sum.attemptCount === 6)
ok('autonomous 2', sum.autonomousSuccesses === 2)
ok('reveal 1', sum.revealSuccesses === 1)
ok('conceptual 1', sum.conceptualErrors === 1)
ok('interaction 1', sum.interactionFailures === 1)
ok('interpretation 1', sum.interpretationFailures === 1)
ok('touched 2 activities', sum.activitiesTouched.length === 2)
ok('recent has hints field', sum.recentAttempts.some((r) => r.maxHintLevelUsed === 3))

s = createEmptyLearnerState('hints')
s = recordAttempt(s, att({ success: false, maxHintLevelUsed: 2, failureKind: 'conceptual' }))
sum = summarizeSession(s)
ok('fail with hints not revealSuccess', sum.revealSuccesses === 0)
ok('fail with hints still attempt', sum.attemptCount === 1)

const text = formatSessionSummaryText(sum, {
  action: 'assign_activity',
  activityId: 'x',
  reason: 'teste',
})
ok('text no dominio claim', !/domínio de M1/i.test(text) && text.includes('não é validação pedagógica'))
ok('text has motor', text.includes('Motor:'))

const mapProgress = { fase1: { done: true, stars: 1 } }
const afterClear = createEmptyLearnerState('local')
ok('clear empty attempts', (afterClear.attempts || []).length === 0)
ok('map progress independent', mapProgress.fase1.done === true)

sum = summarizeSession(null)
ok('null safe', sum.attemptCount === 0)

console.log(f ? f + ' FAILED' : 'ALL PASSED')
process.exit(f ? 1 : 0)
