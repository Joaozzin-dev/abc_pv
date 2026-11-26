
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { createFase1Session, pickNextItem, recordItemAttempt } from '../src/fase1/session.js'
import { nextMove, report, realTotals, isAutonomousAttempt } from '../src/fase1/planner.js'
import { buildRecord, failureKindOf } from '../src/fase1/evidence.js'
import { createEmptyLearnerState, recordAttempt } from '../src/activities/adaptive/index.js'
import { FASE1_ITEMS } from '../src/fase1/bank/items.js'
import { claimedLevelFor } from '../src/fase1/mechanics/index.js'
import { ACTIVITY_META } from '../src/activities/adaptive/activityMeta.js'

const byId = (id) => FASE1_ITEMS.find((i) => i.id === id)
const okAuto = (item) => ({ ok: true, code: 'ok', claimedLevel: claimedLevelFor(item, { clean: true }), wrongAttempts: 0, usedRevealHint: false })
const fail = (code) => ({ ok: false, code, claimedLevel: 'none', wrongAttempts: 0, usedRevealHint: false })

function run(policy, { max = 20 } = {}) {
  let s = createFase1Session(null)
  const path = []
  const attemptsByItem = {}
  for (let step = 0; step < max; step++) {
    const move = pickNextItem(s)
    if (move.action !== 'item') return { s, path, end: move.action, reason: move.reason }
    const item = byId(move.itemId)
    attemptsByItem[item.id] = (attemptsByItem[item.id] || 0) + 1
    const out = policy(item, attemptsByItem[item.id])
    path.push(`${item.id}:${move.rule}:${out.ok ? 'ok' : out.code}`)
    s = recordItemAttempt(s, item, out, out.hintLevel || 0)
  }
  return { s, path, end: 'limit' }
}

describe('percurso · aluno que acerta de primeira', () => {
  test('nenhuma atividade é repetida e cada tentativa vira evidência autônoma', () => {
    const r = run((item) => okAuto(item))
    const ids = r.path.map((p) => p.split(':')[0])
    assert.equal(new Set(ids).size, ids.length, 'nenhuma questão repetida')
    assert.ok(r.s.learner.attempts.every((a) => a.success && isAutonomousAttempt(a)))
  })
  test('o fim do percurso é explicado: gap com motivo, nunca liberação indevida', () => {
    const r = run((item) => okAuto(item))
    assert.ok(['gap', 'phase_complete'].includes(r.end), r.end)
    assert.ok(typeof (r.reason) === 'string' && r.reason.length > 0)
  })
})

describe('percurso · erro de aprendizagem', () => {
  test('a questão que errou não volta (o planejador oferece outra ou declara lacuna)', () => {
    const policy = (item, n) => (n === 1 ? fail('order') : okAuto(item))
    const r = run(policy)
    const first = r.path[0].split(':')[0]
    const again = r.path.filter((p) => p.startsWith(first + ':'))
    assert.equal(again.length, 1, 'não repete a questão que errou')
  })
  test('erro de aprendizagem é classificado como conceitual, não como interação', () => {
    assert.equal(failureKindOf(fail('order')), 'conceptual')
    assert.equal(failureKindOf(fail('empty')), 'interaction')
  })
})

describe('percurso · falha de interação', () => {
  test('uma falha de interação repete a mesma atividade uma vez, sem virar erro de aprendizagem', () => {
    const policy = (item, n) => (n === 1 ? fail('empty') : okAuto(item))
    const r = run(policy)
    assert.equal(r.path[1].split(':').slice(1).join(':').startsWith('retry_interaction'), true, r.path.join(' | '))
    const rep = report(r.s.learner)
    assert.ok(rep.every((o) => o.learningFails === 0))
  })
  test('na segunda falha de interação, a mesma atividade não é repetida', () => {
    const policy = (item) => fail('empty')
    const r = run(policy, { max: 6 })
    const ids = r.path.map((p) => p.split(':')[0])
    const counts = {}
    for (const id of ids) counts[id] = (counts[id] || 0) + 1
    assert.ok(Object.values(counts).every((c) => c <= 2), 'no máximo uma repetição por falha de interação')
  })
})

describe('percurso · dependência de dica', () => {
  test('acertos apenas com dica não satisfazem objetivo e não viram autonomia', () => {
    const policy = (item) => ({ ok: true, code: 'ok', claimedLevel: 'recognition', wrongAttempts: 0, usedRevealHint: false, hintLevel: 2 })
    const r = run(policy, { max: 8 })
    assert.ok(r.s.learner.attempts.every((a) => !isAutonomousAttempt(a)))
    assert.ok(report(r.s.learner).every((o) => o.satisfied === false))
  })
})

describe('registros · contexto e consistência com o relatório', () => {
  test('o relatório reflete exatamente as tentativas registradas', () => {
    const r = run((item) => okAuto(item))
    const rep = report(r.s.learner)
    const total = rep.reduce((n, o) => n + o.autonomousCount, 0)
    const autos = r.s.learner.attempts.filter(isAutonomousAttempt).length
    assert.ok(total <= autos, 'contagem por objetivo não excede os registros reais')
    assert.deepEqual(realTotals(r.s.learner).stars, Math.min(5, autos))
    assert.equal(realTotals(r.s.learner).mistakes, 0)
  })
  test('cada registro guarda sessão, atividade, objetivo, nível e dia', () => {
    const r = run((item) => okAuto(item))
    const a = r.s.learner.attempts[0]
    assert.ok(a.id.startsWith(r.s.sessionId + ':'))
    assert.ok(a.activityId && a.objectiveIds.length === 1)
    assert.ok(a.claimedLevel)
    assert.match(a.id, /:\d+$/)
  })
})

describe('planejador · escolha de alternativa com catálogo sintético (regra, não conteúdo)', () => {
  ACTIVITY_META['syn-order-a'] = { id: 'syn-order-a', objectiveIds: ['obj-m1-structure-order'], primaryConceptIds: ['concept-program-structure'], roles: ['comprehension'], approach: 'syn-a', alternativesFor: [] }
  ACTIVITY_META['syn-order-b'] = { id: 'syn-order-b', objectiveIds: ['obj-m1-structure-order'], primaryConceptIds: ['concept-program-structure'], roles: ['comprehension'], approach: 'syn-b', alternativesFor: [] }
  const catalog = [
    { id: 'syn-order-a', objectiveId: 'obj-m1-structure-order', type: 'order', difficulty: 1 },
    { id: 'syn-order-b', objectiveId: 'obj-m1-structure-order', type: 'order', difficulty: 2 },
  ]
  test('após erro na atividade oferecida, a outra situação do mesmo objetivo é oferecida', () => {
    const errItem = { ...catalog[0], conceptIds: ['concept-program-structure'], objectiveIds: ['obj-m1-structure-order'] }
    const learner = recordAttempt(createEmptyLearnerState(), buildRecord({ sessionId: 'T', attemptNo: 1, item: errItem, ev: fail('order'), at: '2026-11-01T10:00:00.000Z' }))
    const next = nextMove({ learner, catalog, seenIds: ['syn-order-a'] })
    assert.equal(next.kind, 'item')
    assert.equal(next.itemId, 'syn-order-b')
  })
  test('sem outra situação disponível, o planejador declara lacuna e não repete a questão', () => {
    const errItem = { ...catalog[0], conceptIds: ['concept-program-structure'], objectiveIds: ['obj-m1-structure-order'] }
    const learner = recordAttempt(createEmptyLearnerState(), buildRecord({ sessionId: 'T', attemptNo: 1, item: errItem, ev: fail('order'), at: '2026-11-01T10:00:00.000Z' }))
    const next = nextMove({ learner, catalog: [catalog[0]], seenIds: ['syn-order-a'] })
    assert.equal(next.kind, 'gap')
  })
})

describe('banco · cobertura de objetivos (informação, não aprovação)', () => {
  test('cada objetivo da Fase 1 tem pelo menos uma atividade no banco', () => {
    const objs = new Set(FASE1_ITEMS.map((i) => i.objectiveId))
    for (const o of ['obj-m1-structure-order', 'obj-m1-structure-roles', 'obj-m1-structure-diagnose', 'obj-m1-structure-apply', 'obj-m1-structure-transfer']) {
      assert.ok(objs.has(o), o)
    }
  })
})
