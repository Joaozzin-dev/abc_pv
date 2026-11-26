
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { createStateFor, reduceFor, evaluateFor, mechanicFor } from '../src/fase1/mechanics/index.js'
import { evaluateAnswer } from '../src/fase1/evaluate.js'
import { runProgram } from '../src/engine/abc.js'
import { FASE1_ITEMS } from '../src/fase1/bank/items.js'
import { kindOf, textOf } from '../src/fase1/mechanics/programs.js'

const item = (id) => FASE1_ITEMS.find((i) => i.id === id)

function play(it, actions) {
  let state = createStateFor(it)
  const outcomes = []
  for (const a of actions) {
    const r = reduceFor(it, state, a)
    state = r.state
    outcomes.push(r.outcome)
  }
  return { state, outcomes }
}


describe('prever (predict)', () => {
  const it = item('f1-predict-inicio')
  test('escolher a saída correta conta; a execução real do ABC é conferida', () => {
    const { state } = play(it, [{ type: 'select', id: it.correctId }])
    assert.equal(mechanicFor('predict').isComplete(state), true)
    const ev = evaluateFor(it, state.answer, { maxHintLevelUsed: 0, wrongAttempts: 0 })
    assert.equal(ev.ok, true)
    assert.equal(ev.claimedLevel, 'comprehension')
    assert.deepEqual(ev.actualOutput, runProgram(it.program.map((l) => l.text).join('\n')).output)
  })
  test('escolher outra saída falha e mostra a execução real como comparação', () => {
    const wrong = it.options.find((o) => o.id !== it.correctId)
    const ev = evaluateFor(it, wrong.id, { maxHintLevelUsed: 0, wrongAttempts: 0 })
    assert.equal(ev.ok, false)
    assert.equal(ev.claimedLevel, 'none')
    assert.ok(Array.isArray(ev.actualOutput))
    assert.notDeepEqual(ev.actualOutput, wrong.output)
  })
  test('acerto com dica vale só reconhecimento (não é autônomo)', () => {
    const ev = evaluateFor(it, it.correctId, { maxHintLevelUsed: 1, wrongAttempts: 0 })
    assert.equal(ev.ok, true)
    assert.equal(ev.claimedLevel, 'recognition')
  })
  test('acerto após leitura que revela a resposta conta como ajuda revelada', () => {
    const ev = evaluateFor(it, it.correctId, { maxHintLevelUsed: 3, wrongAttempts: 0 })
    assert.equal(ev.usedRevealHint, true)
  })
})


describe('modificar (modify)', () => {
  const it = item('f1-modify-saudacao')
  test('a opção que faz a saída pedida é aceita; a linha é trocada no programa', () => {
    const { state } = play(it, [{ type: 'select', id: it.correctId }])
    const ev = evaluateFor(it, state.answer, { maxHintLevelUsed: 0, wrongAttempts: 0 })
    assert.equal(ev.ok, true)
    assert.equal(ev.claimedLevel, 'application')
    assert.deepEqual(ev.actualOutput, it.expectOutput)
  })
  test('uma opção que não muda a saída é recusada, com a saída que ela produziria', () => {
    const bad = it.options.find((o) => o.id !== it.correctId)
    const ev = evaluateFor(it, bad.id, { maxHintLevelUsed: 0, wrongAttempts: 0 })
    assert.equal(ev.ok, false)
    assert.notDeepEqual(ev.actualOutput, it.expectOutput)
  })
  test('sem escolher nada, não há resposta', () => {
    const { state } = play(it, [])
    assert.equal(mechanicFor('modify').isComplete(state), false)
  })
})


describe('depurar (debug)', () => {
  const it = item('f1-debug-troco')
  const wrongLine = it.program.find((l) => l.id !== it.bugLineId).id
  test('tocar em linha inocente não avança; a linha que causa o erro abre a correção', () => {
    const r = play(it, [{ type: 'tap', id: wrongLine }])
    assert.equal(r.outcomes[0], 'not_cause')
    assert.equal(r.state.phase, 'find')
    assert.equal(r.state.wrongs, 1)
    const r2 = play(it, [{ type: 'tap', id: wrongLine }, { type: 'tap', id: it.bugLineId }])
    assert.equal(r2.outcomes[1], 'found')
    assert.equal(r2.state.phase, 'fix')
  })
  test('a correção precisa ser a que faz a saída pedida; a correção errada é recusada com resultado', () => {
    const wrongFix = it.options.find((o) => o.id !== it.correctFixId)
    const { state } = play(it, [{ type: 'tap', id: it.bugLineId }, { type: 'pick', id: wrongFix.id }])
    const ev = evaluateFor(it, { found: state.found, fix: state.fix }, { maxHintLevelUsed: 0, wrongAttempts: 1 })
    assert.equal(ev.ok, false)
    assert.ok(ev.code.startsWith('fix:'))
  })
  test('acertar a linha e a correção conta como aplicação autônoma', () => {
    const { state } = play(it, [{ type: 'tap', id: it.bugLineId }, { type: 'pick', id: it.correctFixId }])
    const ev = evaluateFor(it, { found: state.found, fix: state.fix }, { maxHintLevelUsed: 0, wrongAttempts: 0 })
    assert.equal(ev.ok, true)
    assert.equal(ev.claimedLevel, 'application')
  })
  test('linha errada na etapa de investigar é recusada mesmo com a correção certa', () => {
    const ev = evaluateFor(it, { found: wrongLine, fix: it.correctFixId }, { maxHintLevelUsed: 0, wrongAttempts: 1 })
    assert.equal(ev.ok, false)
    assert.ok(ev.code.startsWith('find:'))
  })
  test('voltar permite escolher outra linha', () => {
    const { state, outcomes } = play(it, [{ type: 'tap', id: it.bugLineId }, { type: 'back' }])
    assert.equal(outcomes[1], 'back')
    assert.equal(state.phase, 'find')
    assert.equal(state.found, null)
  })
})


describe('construir (build)', () => {
  const it = item('f1-transfer-padaria')
  const solution = it.solution
  const poolLine = (id) => it.pool.find((p) => p.id === id)
  test('montar a solução na ordem de leitura fecha o programa (done) e roda no ABC', () => {
    const { state, outcomes } = play(it, solution.map((id) => ({ type: 'tap', id })))
    assert.equal(outcomes[outcomes.length - 1], 'done')
    assert.equal(mechanicFor('build').isComplete(state), true)
    const ev = evaluateFor(it, state.seq, { maxHintLevelUsed: 0, wrongAttempts: 0 })
    assert.equal(ev.ok, true)
    assert.equal(ev.claimedLevel, 'transfer')
  })
  test('peça que quebra a estrutura naquele ponto é recusada, com o motivo', () => {
    const ending = solution.find((id) => poolLine(id).text.trim() === 'fim')
    const { state, outcomes } = play(it, [{ type: 'tap', id: ending }])
    assert.equal(outcomes[0], 'wrong')
    assert.ok(state.lastReason && state.lastReason.length > 0)
    assert.deepEqual(state.seq, [])
  })
  test('distrator (peça que não é comando desta fase) é recusado', () => {
    const distractor = it.pool.find((p) => !solution.includes(p.id) && !kindOf(textOf(p)))
    assert.ok(distractor, 'o pool precisa de um distrator que não seja comando desta fase')
    const { outcomes } = play(it, [{ type: 'tap', id: distractor.id }])
    assert.equal(outcomes[0], 'wrong')
  })
  test('peça já colocada não entra de novo; desfazer tira a última', () => {
    const r = play(it, [{ type: 'tap', id: solution[0] }, { type: 'tap', id: solution[0] }])
    assert.equal(r.outcomes[1], 'duplicate')
    assert.equal(r.state.seq.length, 1)
    const u = play(it, [{ type: 'tap', id: solution[0] }, { type: 'tap', id: solution[1] }, { type: 'undo' }])
    assert.deepEqual(u.state.seq, [solution[0]])
    const z = play(it, [{ type: 'tap', id: solution[0] }, { type: 'reset' }])
    assert.deepEqual(z.state.seq, [])
  })
  test('programa sem fim não é aceito (falha de estrutura)', () => {
    const ev = evaluateFor(it, solution.slice(0, -1), { maxHintLevelUsed: 0, wrongAttempts: 0 })
    assert.equal(ev.ok, false)
    assert.equal(ev.code, 'structure')
  })
  test('programa bem formado que mostra a saída errada é recusado pela saída (falha de execução)', () => {
    const wrongText = it.pool.find((p) => p.text.includes('escreval') && !solution.includes(p.id))
    const ev = evaluateFor(it, solution.map((id) => (id === solution.find((s) => poolLine(s).text.includes('escreval')) ? wrongText.id : id)), { maxHintLevelUsed: 0, wrongAttempts: 0 })
    assert.equal(ev.ok, false)
    assert.ok(['output', 'run'].includes(ev.code), ev.code)
  })
  test('construção com contexto novo não vale transferência sem a marca transferContext', () => {
    const plain = { ...it, transferContext: false }
    const { state } = play(plain, solution.map((id) => ({ type: 'tap', id })))
    const ev = evaluateFor(plain, state.seq, { maxHintLevelUsed: 0, wrongAttempts: 0 })
    assert.equal(ev.claimedLevel, 'application')
  })
  test('pela aula inteira (evaluateAnswer com o interpretador), a montagem certa é aceita', () => {
    const { state } = play(it, solution.map((id) => ({ type: 'tap', id })))
    const ev = evaluateAnswer(it, state.seq, { maxHintLevelUsed: 0, wrongAttempts: 0, runProgram })
    assert.equal(ev.ok, true)
  })
})
