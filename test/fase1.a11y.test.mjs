
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { C } from '../src/lib/colors.js'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (f) => readFileSync(join(ROOT, f), 'utf8')
const UI = ['src/fase1/components/Interactions.js', 'src/fase1/LessonPlayer.js']

function block(src, name) {
  const start = src.indexOf(`function ${name}(`)
  assert.ok(start >= 0, `função ${name} não encontrada`)
  const rest = src.slice(start + 10)
  const next = rest.search(/\n(?:export )?function |\n\/\*\* /)
  return next < 0 ? src.slice(start) : src.slice(start, start + 10 + next)
}

describe('acessibilidade · controles novos', () => {
  const src = read('src/fase1/components/Interactions.js')

  test('o programa lido por leitor de tela identifica a linha que pode ser trocada (não só por cor)', () => {
    const b = block(src, 'ProgramLines')
    assert.match(b, /accessibilityLabel=\{`[^`]*pode ser trocada/)
    assert.match(b, /pode trocar/)
  })
  test('toque em linha (depurar) tem papel de botão, rótulo com o estado e alvo mínimo de 44', () => {
    const b = block(src, 'TapLines')
    assert.match(b, /accessibilityRole="button"/)
    assert.match(b, /accessibilityLabel=/)
    assert.match(b, /minHeight: 44|minHeight: 4[4-9]/)
  })
  test('montar (construir) tem peças com papel de botão, estado de desativado e alvo mínimo de 44', () => {
    const b = block(src, 'BuildView')
    assert.match(b, /accessibilityRole="button"/)
    assert.match(b, /accessibilityState=\{\{ disabled: off \}\}/)
    assert.match(b, /minHeight: 44/)
  })
  test('botão de voltar (depurar) tem rótulo e alvo mínimo de 44', () => {
    const b = block(src, 'DebugView')
    assert.match(b, /accessibilityLabel="Voltar e escolher outra linha"/)
    assert.match(b, /minHeight: 44/)
  })
  test('a escolha de saída (prever) usa o componente com papel de rádio e estado selecionado', () => {
    const rm = read('src/activities/response/ResponseMC.js')
    assert.match(rm, /accessibilityRole="radio"/)
    assert.match(rm, /accessibilityState=\{\{ selected/)
  })
  test('animações de tremor respeitam redução de movimento', () => {
    assert.match(block(src, 'ShakeBox'), /useReduceMotion/)
  })
})

describe('tokens · nenhuma cor literal nos arquivos novos ou alterados', () => {
  const files = [
    ...UI,
    'src/fase1/bank/itemsRemedy.js',
    'src/fase1/bank/itemsOrdem.js',
    'src/fase1/bank/itemsPrimm.js',
    'src/fase1/mechanics/advanced.js',
    'src/fase1/mechanics/levels.js',
    'src/fase1/tutorial/catalog.js',
  ]
  for (const f of files) {
    test(`${f} não tem #hex`, () => {
      const hits = read(f).split('\n').filter((l) => /#[0-9a-fA-F]{3,8}\b/.test(l) && !/^\s*(\/\/|\*)/.test(l))
      assert.deepEqual(hits, [])
    })
  }
})

describe('contraste · pares de cor usados nos textos novos (mínimo 4,5:1)', () => {
  const hex = (h) => [0, 2, 4].map((i) => parseInt(h.replace('#', '').slice(i, i + 2), 16) / 255)
  const lum = (h) => {
    const [r, g, b] = hex(h).map((c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const ratio = (a, b) => {
    const x = lum(a)
    const y = lum(b)
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
  }
  const pairs = [
    ['codeText', 'code'],
    ['codeDim', 'code'],
    ['codeText', 'codeOk'],
    ['synString', 'codeOk'],
    ['synKeyword', 'codeOk'],
    ['synType', 'codeOk'],
    ['synNumber', 'codeOk'],
    ['synString', 'code'],
    ['synType', 'code'],
    ['ink', 'bg'],
    ['muted', 'bg'],
    ['inkSoft', 'bg'],
  ]
  for (const [fg, bg] of pairs) {
    test(`${fg} sobre ${bg}`, () => {
      assert.ok(ratio(C[fg], C[bg]) >= 4.5, `${ratio(C[fg], C[bg]).toFixed(2)}:1`)
    })
  }
})
