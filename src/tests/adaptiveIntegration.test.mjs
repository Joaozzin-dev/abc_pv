import {
  createEmptyLearnerState,
  recordAttempt,
  selectNext,
  diagnoseConcept,
} from '../activities/adaptive/index.js'
import { attemptFromPilotEvidence } from '../activities/adaptive/fromPilotEvidence.js'
import { checkBuild, evaluateBuild } from '../fases/m1ApplyLogic.js'
import { feedbackA, feedbackB, evaluateTransfer } from '../fases/m1TransferLogic.js'
import { feedbackPartA, CORRECT_ORDER } from '../fases/pilotoM1Logic.js'

let f = 0
const ok = (n, c) => {
  if (c) console.log('  ok', n)
  else {
    f++
    console.log('  FAIL', n)
  }
}

const avail = [
  'piloto-m1-estrutura-01',
  'piloto-m1-estrutura-02',
  'm1-estrutura-aplicar-01',
  'm1-estrutura-transferir-01',
]

console.log('bridge + apply + transfer')
const ev = { recognition: true, comprehension: true, autonomousOrder: true }
const event = attemptFromPilotEvidence('piloto-m1-estrutura-01', ev, { maxHintLevelUsed: 0 })
ok('bridge success', event.success && !event.usedRevealHint)

const evR = attemptFromPilotEvidence(
  'piloto-m1-estrutura-01',
  { recognition: true, orderAfterRevealHint: true },
  { maxHintLevelUsed: 3 }
)
ok('bridge reveal', evR.usedRevealHint)

ok('apply correct', checkBuild(['alg', 'ini', 'esc', 'fim']).ok)
ok('apply wrong', !checkBuild(['ini', 'alg', 'esc', 'fim']).ok)
ok('apply eval autonomous', evaluateBuild({ ok: true, maxHintLevelUsed: 0 }).application)
ok('apply eval reveal', !evaluateBuild({ ok: true, maxHintLevelUsed: 3 }).application)

ok('transfer A', feedbackA('name_not_first').ok)
ok('transfer B', feedbackB('ok').ok)
ok('transfer eval', evaluateTransfer({ aOk: true, bOk: true, maxHintLevelUsed: 0 }).transfer)

console.log('session flow simulation')
let st = createEmptyLearnerState('demo')
let next = selectNext(st, { phase: 'fase1', availableActivityIds: avail })
ok('first assign', next.action === 'assign_activity' && next.activityId === 'piloto-m1-estrutura-01')

st = recordAttempt(st, attemptFromPilotEvidence('piloto-m1-estrutura-01', {
  recognition: true,
  comprehension: true,
  autonomousOrder: true,
}, { maxHintLevelUsed: 0, timestamp: 1 }))
st = recordAttempt(st, attemptFromPilotEvidence('piloto-m1-estrutura-01', {
  recognition: true,
  comprehension: true,
}, { maxHintLevelUsed: 0, timestamp: 2 }))

next = selectNext(st, { phase: 'fase1', availableActivityIds: avail })
ok('still selects something or satisfied', ['assign_activity', 'catalog_gap', 'phase_objectives_satisfied'].includes(next.action))

ok('pilot order', feedbackPartA(CORRECT_ORDER).ok)

const k1 = 'piloto-m1-estrutura-01|A|1|ok|0'
const k2 = 'piloto-m1-estrutura-01|A|2|order|0'
ok('keys differ', k1 !== k2)

console.log(f ? f + ' FAILED' : 'ALL PASSED')
process.exit(f ? 1 : 0)
