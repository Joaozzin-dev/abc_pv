
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { FASE1_ITEMS } from '../src/fase1/bank/items.js'
import { validateBank } from '../src/fase1/bank/validateItem.js'
import { claimedLevelFor, CLAIMED_LEVEL_BY_TYPE } from '../src/fase1/mechanics/levels.js'
import { explanationRevealsAnswer, revealsAnswer, effectiveHintLevel, feedbackRevealsAnswer } from '../src/fase1/bank/reveal.js'
import { runLines, structureErrors, kindSequence, textOf } from '../src/fase1/mechanics/programs.js'
import { PHASE_OBJECTIVE_ORDER } from '../src/activities/adaptive/concepts.js'

const OBJECTIVES = PHASE_OBJECTIVE_ORDER.fase1
const REQUIRED = {
  'obj-m1-structure-order': 'comprehension',
  'obj-m1-structure-roles': 'comprehension',
  'obj-m1-structure-diagnose': 'comprehension',
  'obj-m1-structure-apply': 'application',
  'obj-m1-structure-transfer': 'transfer',
}
const LEVEL_RANK = ['none', 'recognition', 'comprehension', 'application', 'transfer', 'consistent_mastery']
const rank = (l) => LEVEL_RANK.indexOf(l)

function permutations(xs) {
  if (xs.length <= 1) return [xs]
  return xs.flatMap((x, i) => permutations([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p]))
}

describe('banco · validade', () => {
  test('todos os itens passam na validação (estrutura, saída do ABC, teto e ids)', () => {
    const r = validateBank(FASE1_ITEMS)
    assert.equal(r.ok, true, JSON.stringify(r.failed.map((f) => [f.id, f.errors])))
  })
  test('ids únicos e objetivos existentes', () => {
    const ids = FASE1_ITEMS.map((i) => i.id)
    assert.equal(new Set(ids).size, ids.length)
    for (const it of FASE1_ITEMS) assert.ok(OBJECTIVES.includes(it.objectiveId), it.id)
  })
})

describe('banco · cobertura por evidência', () => {
  test('cada objetivo tem pelo menos um item capaz de sustentar o nível exigido (sem limite artificial)', () => {
    for (const obj of OBJECTIVES) {
      const items = FASE1_ITEMS.filter((i) => i.objectiveId === obj)
      const best = items.reduce((b, i) => (rank(claimedLevelFor(i, { clean: true })) > rank(b) ? claimedLevelFor(i, { clean: true }) : b), 'none')
      assert.ok(rank(best) >= rank(REQUIRED[obj]), `${obj}: melhor teto ${best}, exigido ${REQUIRED[obj]}`)
    }
  })
  test('ordenação tem ao menos três itens de compreensão (não só uma atividade)', () => {
    const ordering = FASE1_ITEMS.filter(
      (i) => i.objectiveId === 'obj-m1-structure-order' && (i.type === 'order' || i.type === 'connect_order')
    )
    const comprehension = ordering.filter((i) => rank(claimedLevelFor(i, { clean: true })) >= rank('comprehension'))
    assert.ok(comprehension.length >= 3, `só ${comprehension.length} de compreensão`)
  })
  test('início e fim têm previsão de saída (compreensão da função, não só reconhecimento)', () => {
    const predict = FASE1_ITEMS.filter((i) => i.type === 'predict').map((i) => i.id)
    assert.ok(predict.includes('f1-predict-inicio'))
    assert.ok(predict.includes('f1-predict-fim'))
  })
})

describe('banco · ordem única verificada pelo ABC', () => {
  for (const it of FASE1_ITEMS.filter((i) => i.type === 'order' || i.type === 'connect_order')) {
    test(`${it.id}: só uma ordem estrutural produz a mesma saída que a ordem correta`, () => {
      const byId = new Map(it.lines.map((l) => [l.id, l]))
      const correct = it.correctOrder.map((id) => byId.get(id))
      const want = runLines(correct).output
      const valid = permutations(it.lines).filter((p) => structureErrors(p).length === 0 && JSON.stringify(runLines(p).output) === JSON.stringify(want))
      assert.equal(valid.length, 1, `${valid.length} ordens produzem a mesma saída`)
      assert.deepEqual(valid[0].map((l) => l.id), it.correctOrder)
    })
  }
})

describe('banco · transferência em contexto novo', () => {
  const transfer = FASE1_ITEMS.filter((i) => i.objectiveId === 'obj-m1-structure-transfer' && i.transferContext)
  test('há itens de produção (build) com transferContext no objetivo de transferência', () => {
    assert.ok(transfer.length >= 2)
    for (const it of transfer) assert.equal(it.type, 'build', it.id)
  })
  test('a sequência de tipos da transferência não copia a de nenhum outro item', () => {
    for (const t of transfer) {
      const seq = kindSequence(t.solution.map((id) => ({ text: textOf(t.pool.find((p) => p.id === id)) })))
      for (const other of FASE1_ITEMS.filter((i) => i.id !== t.id && i.type === 'build')) {
        const oseq = kindSequence(other.solution.map((id) => ({ text: textOf(other.pool.find((p) => p.id === id)) })))
        assert.notEqual(seq, oseq, `${t.id} copia a estrutura de ${other.id}`)
      }
    }
  })
  test('a saída pedida da transferência não reaparece em outros itens', () => {
    for (const t of transfer) {
      const mine = t.expectOutput.join('|')
      for (const other of FASE1_ITEMS.filter((i) => i.id !== t.id)) {
        assert.ok(!(other.expectOutput || []).join('|').includes(mine) || mine.length < 6, `${t.id} repete saída de ${other.id}`)
      }
    }
  })
})

describe('banco · teto de evidência', () => {
  test('só build com transferContext pode sustentar transferência', () => {
    for (const it of FASE1_ITEMS) {
      const level = claimedLevelFor(it, { clean: true })
      if (level === 'transfer') assert.ok(it.type === 'build' && it.transferContext, it.id)
    }
  })
  test('declarar acima do teto não eleva o nível (mc declarando transfer continua em recognition)', () => {
    const fake = { type: 'mc', evidenceOnSuccess: { claimedLevel: 'transfer' } }
    assert.equal(claimedLevelFor(fake, { clean: true }), 'recognition')
  })
  test('build sem contexto novo fica no teto de aplicação, mesmo declarando transferência', () => {
    const fake = { type: 'build', evidenceOnSuccess: { claimedLevel: 'transfer' } }
    assert.equal(claimedLevelFor(fake, { clean: true }), 'application')
    const withCtx = { type: 'build', transferContext: true }
    assert.equal(claimedLevelFor(withCtx, { clean: true }), 'transfer')
  })
  test('acerto com ajuda nunca passa de recognition', () => {
    for (const it of FASE1_ITEMS) assert.equal(claimedLevelFor(it, { clean: false }), 'recognition', it.id)
  })
  test('a tabela de tetos cobre todos os tipos do banco', () => {
    for (const it of FASE1_ITEMS) assert.ok(it.type in CLAIMED_LEVEL_BY_TYPE, it.type)
  })
})

describe('banco · ajuda: leitura e feedback que revelam a resposta', () => {
  test('o material de leitura de itens de atividade não entrega a resposta (só teach_match, guiado por definição)', () => {
    const revealing = FASE1_ITEMS.filter((i) => explanationRevealsAnswer(i)).map((i) => i.type)
    assert.ok(revealing.every((t) => t === 'teach_match'), revealing.join(','))
  })
  test('o feedback de erro de nenhum item revela a resposta', () => {
    for (const it of FASE1_ITEMS) {
      const fb = it.feedback || {}
      const texts = [fb.wrong, fb.run, fb.why, ...Object.values(fb.errors || {}), ...Object.values(fb.lines || {})].filter(Boolean)
      for (const t of texts) assert.equal(revealsAnswer(it, t), false, `${it.id}: "${t}"`)
    }
  })
  test('resposta revelada vira ajuda: explicação que entrega a resposta ou erro que a mostrou', () => {
    const item = { type: 'mc', correctId: 'a', options: [{ id: 'a', label: 'algoritmo "loja"' }], scene: 'Use algoritmo "loja" para nomear.', feedback: {} }
    assert.equal(explanationRevealsAnswer(item), true)
    assert.equal(effectiveHintLevel(item, 0, false), 3)
    const quiet = { ...item, scene: 'Nomeie o programa.' }
    assert.equal(effectiveHintLevel(quiet, 0, false), 0)
    assert.equal(effectiveHintLevel(quiet, 1, false), 1)
    assert.equal(effectiveHintLevel(quiet, 0, true), 3)
    assert.equal(feedbackRevealsAnswer(quiet, { ok: false, message: 'A resposta é algoritmo "loja".' }), true)
    assert.equal(feedbackRevealsAnswer(quiet, { ok: true, message: 'algoritmo "loja"' }), false)
  })
})
