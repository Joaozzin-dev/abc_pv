
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { evaluateAnswer } from '../src/fase1/evaluate.js'
import { runProgram } from '../src/engine/abc.js'
import { FASE1_ITEMS } from '../src/fase1/bank/items.js'

const write = FASE1_ITEMS.find((i) => i.type === 'write')

describe('interpretador ABC · atividade de escrita', () => {
  test('a linha pedida, executada, imprime a mensagem esperada', () => {
    const ev = evaluateAnswer(write, `escreval("${write.expectText}")`, { runProgram, wrongAttempts: 0 })
    assert.equal(ev.ok, true, JSON.stringify(ev))
  })
  test('texto diferente é recusado pela avaliação textual, antes da execução', () => {
    const ev = evaluateAnswer(write, 'escreval("outra coisa")', { runProgram, wrongAttempts: 0 })
    assert.equal(ev.ok, false)
  })
  test('erro de execução do interpretador reprova a resposta (lista de errors)', () => {
    const fake = () => ({ vars: {}, output: [], errors: [{ line: 3, message: 'Falta fim', hint: 'Termine com fim' }], ok: false })
    const ev = evaluateAnswer(write, `escreval("${write.expectText}")`, { runProgram: fake, wrongAttempts: 0 })
    assert.equal(ev.ok, false)
    assert.equal(ev.code, 'run')
    assert.match(ev.runReason, /Falta fim/)
  })
  test('sem interpretador, a avaliação textual continua valendo (sem fingir execução)', () => {
    const ev = evaluateAnswer(write, `escreval("${write.expectText}")`, { wrongAttempts: 0 })
    assert.equal(ev.ok, true)
  })
})
