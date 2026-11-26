
const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const path = require('path')

async function load() {
  const mod = await import(pathToFileURL(path.join(__dirname, '../fases/pilotoM1Logic.js')).href)
  return mod
}

function pathToFileURL(p) {
  const { pathToFileURL: f } = require('url')
  return f(p)
}

describe('pilotoM1Logic Parte A', async () => {
  const {
    CORRECT_ORDER,
    INITIAL_ORDER,
    feedbackPartA,
    moveLine,
  } = await load()

  it('ordem correta é aceita', () => {
    const r = feedbackPartA(CORRECT_ORDER)
    assert.equal(r.ok, true)
  })

  it('ordem inicial embaralhada é rejeitada', () => {
    const r = feedbackPartA(INITIAL_ORDER)
    assert.equal(r.ok, false)
  })

  it('algoritmo fora do início gera feedback alg_first', () => {
    const r = feedbackPartA(['ini', 'alg', 'esc', 'fim'])
    assert.equal(r.ok, false)
    assert.equal(r.code, 'alg_first')
  })

  it('fim antes de escreval gera feedback específico', () => {
    const r = feedbackPartA(['alg', 'ini', 'fim', 'esc'])
    assert.equal(r.ok, false)
    assert.equal(r.code, 'fim_before_esc')
  })

  it('escreval primeiro gera esc_first ou alg_first', () => {
    const r = feedbackPartA(['esc', 'alg', 'ini', 'fim'])
    assert.equal(r.ok, false)
    assert.ok(r.code === 'esc_first' || r.code === 'alg_first')
  })

  it('moveLine sobe e desce', () => {
    const o = ['a', 'b', 'c']
    assert.deepEqual(moveLine(o, 'b', -1), ['b', 'a', 'c'])
    assert.deepEqual(moveLine(o, 'b', 1), ['a', 'c', 'b'])
  })
})

describe('pilotoM1Logic Parte B', async () => {
  const { feedbackPartB, PART_B } = await load()

  it('resposta correta start', () => {
    assert.equal(feedbackPartB(PART_B.correctId).ok, true)
  })

  it('respostas erradas têm mensagem', () => {
    for (const opt of PART_B.options) {
      if (opt.id === PART_B.correctId) continue
      const r = feedbackPartB(opt.id)
      assert.equal(r.ok, false)
      assert.ok(r.message && r.message.length > 10)
    }
  })
})

describe('pilotoM1Logic evidências', async () => {
  const { evaluateEvidence } = await load()

  it('A+B sem dica 3 → recognition e comprehension', () => {
    const e = evaluateEvidence({ orderOk: true, partBOk: true, maxHintLevelUsed: 0 })
    assert.equal(e.recognition, true)
    assert.equal(e.comprehension, true)
    assert.equal(e.autonomousOrder, true)
    assert.equal(e.consistentMasteryM1, false)
  })

  it('ordem após dica 3 não é autonomousOrder', () => {
    const e = evaluateEvidence({ orderOk: true, partBOk: true, maxHintLevelUsed: 3 })
    assert.equal(e.autonomousOrder, false)
    assert.equal(e.orderAfterRevealHint, true)
    assert.equal(e.comprehension, true)
    assert.equal(e.consistentMasteryM1, false)
  })

  it('só A correta → sem comprehension', () => {
    const e = evaluateEvidence({ orderOk: true, partBOk: false, maxHintLevelUsed: 0 })
    assert.equal(e.recognition, true)
    assert.equal(e.comprehension, false)
  })
})
