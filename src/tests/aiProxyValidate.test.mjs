import { parseAndValidateQuestion } from '../../server/ai/validateGenerated.js'
import { validateBank } from '../fase1/bank/validateItem.js'
import { FASE1_ITEMS } from '../fase1/bank/items.js'
import { evaluateAnswer } from '../fase1/evaluate.js'
import { requestGeneratedQuestion } from '../fase1/ai/client.js'

let f = 0
const ok = (n, c) => {
  if (c) console.log('  ok', n)
  else {
    f++
    console.log('  FAIL', n)
  }
}

const good = {
  id: 'gen-1',
  objectiveId: 'obj-m1-structure-order',
  type: 'mc',
  characterId: 'tonho',
  prompt: 'Qual linha vem primeiro?',
  options: [
    { id: 'a', label: 'algoritmo' },
    { id: 'b', label: 'fim' },
  ],
  correctId: 'a',
  hints: [{ level: 1, text: 'nome', reveals: false }],
  feedback: { ok: 'ok' },
  evidenceOnSuccess: { claimedLevel: 'recognition' },
}
ok('validate gen ok', parseAndValidateQuestion(JSON.stringify(good)).ok)
ok(
  'reject bad objective',
  !parseAndValidateQuestion(JSON.stringify({ ...good, objectiveId: 'obj-m8' })).ok
)
ok('bank still valid', validateBank(FASE1_ITEMS).ok)

const item = FASE1_ITEMS[1]
ok('order eval', evaluateAnswer(item, item.correctOrder).ok)

const local = await requestGeneratedQuestion({ objectiveId: 'obj-m1-structure-roles' })
ok('client fallback local', local.ok && (local.source === 'local_seed' || local.source === 'local_seed_fallback'))

console.log(f ? f + ' FAILED' : 'ALL PASSED')
process.exit(f ? 1 : 0)
