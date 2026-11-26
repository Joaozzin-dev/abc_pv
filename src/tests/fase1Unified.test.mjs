import { FASE1_ITEMS } from '../fase1/bank/items.js'
import { validateBank, validateItem } from '../fase1/bank/validateItem.js'
import { evaluateAnswer } from '../fase1/evaluate.js'
import { createFase1Session, pickNextItem, recordItemAttempt } from '../fase1/session.js'
import { OfflineItemProvider } from '../fase1/ai/provider.js'
import { getCharacter } from '../fase1/characters.js'

let f = 0
const ok = (n, c) => {
  if (c) console.log('  ok', n)
  else {
    f++
    console.log('  FAIL', n)
  }
}

console.log('bank validation')
const bank = validateBank(FASE1_ITEMS)
ok('all items valid', bank.ok)
if (!bank.ok) console.log(bank.failed)

console.log('evaluate')
const orderItem = FASE1_ITEMS.find((i) => i.id === 'f1-order-vitrine')
ok(
  'order correct',
  evaluateAnswer(orderItem, orderItem.correctOrder, { maxHintLevelUsed: 0 }).ok
)
ok(
  'order wrong',
  !evaluateAnswer(orderItem, orderItem.initialOrder, { maxHintLevelUsed: 0 }).ok
)
const mc = FASE1_ITEMS.find((i) => i.id === 'f1-role-inicio')
ok('mc correct', evaluateAnswer(mc, 'open').ok)
ok('mc wrong feedback', !evaluateAnswer(mc, 'name').ok)

const teach = FASE1_ITEMS.find((i) => i.id === 'f1-teach-structure')
const goodMatch = Object.fromEntries(teach.matches.map((m) => [m.id, m.correct]))
ok('teach match', evaluateAnswer(teach, goodMatch).ok)

console.log('session flow')
let sess = createFase1Session()
let next = pickNextItem(sess)
ok('starts with teach', next.itemId === 'f1-teach-structure')
const item = FASE1_ITEMS.find((i) => i.id === next.itemId)
const ev = evaluateAnswer(item, goodMatch)
sess = recordItemAttempt(sess, item, ev, 0)
ok('recorded', sess.learner.attempts.length === 1)
next = pickNextItem(sess)
ok('next after teach', next.itemId === 'f1-order-vitrine')

console.log('offline provider')
const prov = new OfflineItemProvider()
const gen = await prov.generateForObjective('obj-m1-structure-order')
ok('gen ok', gen.ok && gen.source === 'local_seed')
ok('gen validates', validateItem(gen.item).ok)

console.log('characters')
ok('tonho speak', getCharacter('tonho').speak('success').length > 5)
ok('catia speak', getCharacter('catia').speak('teach').length > 5)

const rev = evaluateAnswer(mc, 'open', { maxHintLevelUsed: 3 })
ok('reveal flag', rev.ok && rev.usedRevealHint)

console.log(f ? f + ' FAILED' : 'ALL PASSED')
process.exit(f ? 1 : 0)
