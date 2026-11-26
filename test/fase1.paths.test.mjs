
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { createFase1Session, pickNextItem, recordItemAttempt } from '../src/fase1/session.js'
import { report, primmAllowed, isAutonomousAttempt } from '../src/fase1/planner.js'
import { claimedLevelFor } from '../src/fase1/mechanics/index.js'
import { evaluateAnswer } from '../src/fase1/evaluate.js'
import { runProgram } from '../src/engine/abc.js'
import { FASE1_ITEMS } from '../src/fase1/bank/items.js'
import { effectiveHintLevel, feedbackRevealsAnswer } from '../src/fase1/bank/reveal.js'

const byId = (id) => FASE1_ITEMS.find((i) => i.id === id)
const isRemedy = (id) => id.startsWith('f1-remedy')
const auto = (it) => ({ ok: true, code: 'ok', claimedLevel: claimedLevelFor(it, { clean: true }), wrongAttempts: 0, usedRevealHint: false })
const hinted = (it, level = 2) => ({ ok: true, code: 'ok', claimedLevel: claimedLevelFor(it, { clean: false }), wrongAttempts: 0, usedRevealHint: level >= 3, hintLevel: level })
const conceptual = { ok: false, code: 'wrong', claimedLevel: 'none', wrongAttempts: 1, usedRevealHint: false }

const wrongOrderOf = (it) => {
  const same = (a, b) => a.join('|') === b.join('|')
  return same(it.initialOrder, it.correctOrder) ? [...it.correctOrder].reverse() : it.initialOrder
}


const answer = (it, mode, hint = 0) => {
  if (it.type === 'order' || it.type === 'connect_order') {
    const ids = mode === 'right' ? it.correctOrder : wrongOrderOf(it)
    return evaluateAnswer(it, ids, { maxHintLevelUsed: hint, wrongAttempts: 0, runProgram })
  }
  const h = effectiveHintLevel(it, hint, false)
  if (mode === 'right') return h ? hinted(it, h) : auto(it)
  return conceptual
}
const interaction = { ok: false, code: 'incomplete', claimedLevel: 'none', wrongAttempts: 0, usedRevealHint: false }


function drive(policy, { max = 40 } = {}) {
  let s = createFase1Session(null)
  const path = []
  const tries = {}
  let end = 'limit'
  let reason = ''
  for (let k = 0; k < max; k++) {
    const move = pickNextItem(s)
    if (move.action !== 'item') {
      end = move.action
      reason = move.reason || ''
      break
    }
    const it = byId(move.itemId)
    tries[it.id] = (tries[it.id] || 0) + 1
    const { ev, hintLevel = 0 } = policy(it, tries[it.id], s)
    path.push({ id: it.id, rule: move.rule, ok: ev.ok, hintLevel })
    s = recordItemAttempt(s, it, ev, hintLevel)
  }
  return { s, path, end, reason, tries }
}

const learnedFromHelp = (s, objectiveId) =>
  s.learner.attempts.some(
    (a) => a.success && (a.objectiveIds || []).includes(objectiveId) && (isRemedy(a.activityId) || a.activityId === 'f1-teach-structure')
  )

describe('aluno que acerta de primeira (rápido)', () => {
  const r = drive((it) => ({ ev: answer(it, 'right') }))
  test('chega à conclusão, com evidência autônoma em todos os objetivos', () => {
    assert.equal(r.end, 'phase_complete')
    for (const row of report(r.s.learner)) assert.equal(row.satisfied, true, row.objectiveId)
  })
  test('nenhuma atividade é repetida e o percurso é curto (não passa por todo o banco)', () => {
    const ids = r.path.map((p) => p.id)
    assert.equal(new Set(ids).size, ids.length)
    assert.ok(ids.length <= 12, `percurso com ${ids.length} atividades`)
    assert.ok(ids.length < FASE1_ITEMS.length)
  })
  test('apoio (remediação) não entra no percurso de quem não precisa', () => {
    assert.equal(r.path.some((p) => isRemedy(p.id)), false)
  })
  test('cada atividade acertada de primeira vira evidência autônoma', () => {
    assert.ok(r.s.learner.attempts.every((a) => a.success && isAutonomousAttempt(a)))
  })
})

describe('aluno que depende de dicas', () => {
  const r = drive((it) => ({ ev: hinted(it, 2), hintLevel: 2 }))
  test('nunca conclui a fase: dica não é domínio', () => {
    assert.notEqual(r.end, 'phase_complete')
    for (const row of report(r.s.learner)) assert.equal(row.satisfied, false, row.objectiveId)
  })
  test('nenhuma tentativa com dica conta como autônoma', () => {
    assert.equal(r.s.learner.attempts.filter(isAutonomousAttempt).length, 0)
  })
  test('termina numa lacuna explicada (não num desbloqueio)', () => {
    assert.equal(r.end, 'gap')
    assert.ok(r.reason.length > 0)
  })
})

describe('aluno que erra uma vez e acerta a seguinte (nova situação)', () => {
  const r = drive((it, _n, s) => {
    if (isRemedy(it.id) || it.id === 'f1-teach-structure') return { ev: answer(it, 'right', 3), hintLevel: 3 }
    const failedOrderBefore = s.learner.attempts.some((a) => !a.success && (a.objectiveIds || []).includes('obj-m1-structure-order'))
    return { ev: answer(it, it.objectiveId === 'obj-m1-structure-order' && !failedOrderBefore ? 'wrong' : 'right') }
  })
  test('chega à conclusão, com evidência autônoma em todos os objetivos', () => {
    assert.equal(r.end, 'phase_complete')
    for (const row of report(r.s.learner)) assert.equal(row.satisfied, true, row.objectiveId)
  })
  test('o erro é de aprendizagem com código estrutural, e a ordenação segue com outra situação', () => {
    const failed = r.s.learner.attempts.filter((a) => !a.success)
    assert.equal(failed.length, 1)
    assert.equal(failed[0].errorCode, 'alg_not_first')
    const after = r.path.slice(r.path.findIndex((p) => !p.ok) + 1)
    assert.ok(after.some((p) => p.id.startsWith('f1-order-')), 'segue em ordenação com item novo')
    assert.equal(r.path.filter((p) => p.id === failed[0].activityId).length, 1, 'a questão errada não volta')
  })
  test('o apoio entra antes da cobrança (teach_first) e não conta como autônomo', () => {
    assert.equal(r.path[0].rule, 'teach_first')
    const help = r.s.learner.attempts.filter((a) => isRemedy(a.activityId) || a.activityId === 'f1-teach-structure')
    assert.ok(help.length >= 1)
    assert.ok(help.every((a) => !isAutonomousAttempt(a)))
  })
})

describe('aluno que erra todas as ordenações e só aprende no apoio', () => {
  const r = drive((it) => {
    if (isRemedy(it.id) || it.id === 'f1-teach-structure') return { ev: answer(it, 'right', 3), hintLevel: 3 }
    return { ev: answer(it, it.objectiveId === 'obj-m1-structure-order' ? 'wrong' : 'right') }
  })
  test('nunca conclui: o apoio não sustenta o objetivo', () => {
    assert.notEqual(r.end, 'phase_complete')
    const order = report(r.s.learner).find((row) => row.objectiveId === 'obj-m1-structure-order')
    assert.equal(order.satisfied, false)
  })
  test('termina numa lacuna que pede intervenção do professor (não numa conclusão nem num laço)', () => {
    assert.equal(r.end, 'gap')
    assert.match(r.reason, /professor/)
  })
  test('o apoio foi oferecido pelo equívoco recorrente, não em repetição da mesma questão', () => {
    assert.ok(r.path.some((p) => isRemedy(p.id) && p.rule === 'engine'))
    for (const [id, n] of Object.entries(r.tries)) assert.ok(n <= 1, `${id} tentada ${n} vezes`)
  })
})

describe('erro persistente (nada se sustenta)', () => {
  const r = drive(() => ({ ev: conceptual }))
  test('não conclui e termina numa lacuna com o motivo', () => {
    assert.equal(r.end, 'gap')
    assert.ok(r.reason.length > 0)
    assert.notEqual(r.end, 'phase_complete')
  })
  test('o percurso é limitado pelo banco (não entra em laço)', () => {
    assert.ok(r.path.length <= FASE1_ITEMS.length)
  })
})

describe('falha de interação (não de aprendizagem)', () => {
  const r = drive((it, n) => ({ ev: n === 1 ? interaction : auto(it) }))
  test('repete a atividade uma vez e segue; conclui', () => {
    assert.equal(r.end, 'phase_complete')
    assert.ok(r.path.some((p) => p.rule === 'retry_interaction'))
  })
  test('nenhuma atividade é tentada mais de duas vezes por falha de interação', () => {
    for (const [id, n] of Object.entries(r.tries)) assert.ok(n <= 2, `${id} tentada ${n} vezes`)
  })
  test('falha de interação não gera falha de aprendizagem no relatório', () => {
    const rows = report(r.s.learner)
    assert.ok(rows.every((row) => row.learningFails === 0))
    assert.ok(rows.some((row) => row.interactionFails > 0))
  })
})

describe('PRIMM coerente nos percursos', () => {
  test('a construção (criar) só é oferecida depois de uma tentativa em prever, executar, investigar ou modificar', () => {
    const build = byId('f1-transfer-padaria')
    assert.equal(primmAllowed(build.id, []), false)
    const predict = byId('f1-predict-inicio')
    assert.equal(primmAllowed(build.id, [{ activityId: predict.id, success: true }]), true)
  })
  test('uma tentativa só de associação (teach_match) não libera a construção', () => {
    const build = byId('f1-transfer-padaria')
    assert.equal(primmAllowed(build.id, [{ activityId: 'f1-teach-structure', success: true }]), false)
  })
})

describe('feedback que revela a resposta conta como ajuda', () => {
  test('um erro cujo feedback mostra a resposta torna o próximo acerto deste item ajuda', () => {
    const it = byId('f1-role-inicio')
    const label = it.options.find((o) => o.id === it.correctId).label
    const ev = { ok: false, message: `A resposta é ${label}.` }
    assert.equal(feedbackRevealsAnswer(it, ev), true)
    const hint = effectiveHintLevel(it, 0, true)
    const ok = { ok: true, code: 'ok', claimedLevel: claimedLevelFor(it, { clean: false }), wrongAttempts: 1, usedRevealHint: hint >= 3 }
    assert.equal(ok.usedRevealHint, true)
    assert.equal(claimedLevelFor(it, { clean: false }), 'recognition')
  })
})
