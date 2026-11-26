
import { FASE1_ITEMS, getItem } from '../fase1/bank/items.js'
import { evaluateAnswer } from '../fase1/evaluate.js'
import { createFase1Session, pickNextItem, recordItemAttempt, hydrateSessionFromLearner } from '../fase1/session.js'
import { createStateFor, reduceFor, mechanicFor } from '../fase1/mechanics/index.js'
import { levelProgress } from '../fase1/progressStates.js'
import { mergeSemRedeAttempt, evidenceReport, semRedeEventToAttempt } from '../fase1/evidenceBridge.js'
import { preferredItemIdsForError } from '../activities/adaptive/interventions.js'

let fails = 0
const ok = (name, cond) => {
  if (cond) console.log('  ok', name)
  else {
    fails++
    console.log('  FAIL', name)
  }
}

function answerFor(item) {
  if (!item) return null
  if (item.type === 'mc') return item.correctId
  if (item.type === 'teach_match') return Object.fromEntries(item.matches.map((m) => [m.id, m.correct]))
  if (item.type === 'order' || item.type === 'connect_order') return item.correctOrder
  if (item.type === 'fill') return Object.fromEntries(item.blanks.map((b) => [b.id, b.answer]))
  if (item.type === 'investigate') return item.culpritId
  if (item.type === 'write') return `escreval("${item.expectText}")`
  if (item.type === 'structure_lab') {
    let st = createStateFor(item)
    st = reduceFor(item, st, { type: 'move', order: item.correctOrder }).state
    st = reduceFor(item, st, { type: 'run' }).state
    return mechanicFor('structure_lab').answerOf(st)
  }
  return null
}

function runPath(policy, maxSteps = 14) {
  let sess = createFase1Session()
  const path = []
  for (let i = 0; i < maxSteps; i++) {
    const n = pickNextItem(sess)
    if (n.action !== 'item') {
      path.push({ action: n.action, reason: n.reason })
      break
    }
    path.push({ id: n.itemId, reason: n.reason })
    const item = getItem(n.itemId)
    let ev
    if (policy === 'strong') {
      ev = evaluateAnswer(item, answerFor(item), { maxHintLevelUsed: 0 })
    } else if (policy === 'reveal') {
      ev = evaluateAnswer(item, answerFor(item), { maxHintLevelUsed: 3 })
    } else {
      const bad =
        item.type === 'mc'
          ? 'name'
          : item.type === 'teach_match'
            ? {}
            : item.type === 'order' || item.type === 'connect_order'
              ? (item.initialOrder || []).slice().reverse()
              : item.type === 'investigate'
                ? 'l1'
                : item.type === 'structure_lab'
                  ? { order: item.initialOrder, ran: true, lastRun: null }
                  : 'x'
      ev = evaluateAnswer(item, bad, { maxHintLevelUsed: 0 })
    }
    sess = recordItemAttempt(sess, item, ev, policy === 'reveal' ? 3 : 0)
  }
  return { sess, path }
}

console.log('bank')
ok('has lab', !!getItem('f1-lab-observar'))
ok('has transfer escola', !!getItem('f1-transfer-escola'))
ok('has build livre', !!getItem('f1-build-livre'))
ok('has predict', !!getItem('f1-predict-saida'))

console.log('lab mechanic')
const lab = getItem('f1-lab-observar')
const ans = answerFor(lab)
const labEv = evaluateAnswer(lab, ans, {})
ok('lab correct ok', labEv.ok && labEv.claimedLevel === 'comprehension')

console.log('paths diverge')
const strong = runPath('strong')
const weak = runPath('struggle')
const idsA = strong.path.map((p) => p.id).filter(Boolean)
const idsB = weak.path.map((p) => p.id).filter(Boolean)
ok('strong has length', idsA.length >= 4)
ok('weak has length', idsB.length >= 4)
ok('paths not identical', idsA.join() !== idsB.join())
ok('weak does not loop same id consecutively', idsB.every((id, i) => i === 0 || id !== idsB[i - 1]))

console.log('reveal is not autonomous')
const rev = runPath('reveal', 4)
const auto = (rev.sess.learner.attempts || []).filter((a) => a.success && !a.usedRevealHint)
ok('reveal path has no autonomous', auto.length === 0)

console.log('intervention by error')
ok('cmd_after prefers lab', preferredItemIdsForError('cmd_after').some((id) => id.includes('lab')))

console.log('hydrate + span')
const h = hydrateSessionFromLearner(strong.sess.learner)
ok('hydrate keeps attempts', h.learner.attempts.length === strong.sess.learner.attempts.length)

console.log('sem rede bridge')
const ioOrderQ = {
  id: 'io-2',
  concept: 'io',
  mechanic: 'order',
  prompt: 'Organize um programa que recebe e confirma o nome do cliente.',
  items: ['escreval(nome)', 'fim', 'leia(nome)', 'inicio'],
}
const mapped = semRedeEventToAttempt({
  correct: true,
  hintCount: 0,
  question: ioOrderQ,
})
ok('io order maps to structure concepts', mapped && mapped.conceptIds.includes('concept-program-structure'))
ok('io choice does not map', semRedeEventToAttempt({
  correct: true,
  hintCount: 0,
  question: { id: 'io-1', concept: 'io', mechanic: 'choice', prompt: 'Qual comando guarda a entrada?' },
}) === null)
const merged = mergeSemRedeAttempt(null, {
  correct: true,
  hintCount: 0,
  question: ioOrderQ,
})
ok('merge records attempt', merged.attempts.length === 1)
const unrelated = mergeSemRedeAttempt(merged, {
  correct: true,
  hintCount: 0,
  question: { id: 'loops-1', concept: 'loops', mechanic: 'choice' },
})
ok('unrelated concept does not add M1 noise', unrelated.attempts.length === 1)

const report = evidenceReport(merged)
ok('report autonomous 1', report.autonomous === 1)

const concepts = ['concept-program-structure', 'concept-inicio-role', 'concept-fim-role', 'concept-commands-between']
const lp = levelProgress(strong.sess.learner.attempts, concepts)
ok('level progress defined', typeof lp.reached === 'number')

console.log('\n' + (fails ? fails + ' FAIL(s)' : 'ALL PASS'))
process.exit(fails ? 1 : 0)
