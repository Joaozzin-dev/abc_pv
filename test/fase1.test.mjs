
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

import { FASE1_ITEMS, getItem } from '../src/fase1/bank/items.js'
import { validateItem, validateBank, ITEM_TYPES } from '../src/fase1/bank/validateItem.js'
import { evaluateAnswer } from '../src/fase1/evaluate.js'
import { MECHANICS, createStateFor, reduceFor, mechanicFor, labelOf, checkWriteSource } from '../src/fase1/mechanics/index.js'
import { CHARACTERS, getCharacter, expressionFor, pickLine, resetLineCursors, OUTCOMES } from '../src/fase1/characters.js'
import { TUTORIALS } from '../src/fase1/tutorial/catalog.js'
import { createTutorialProgress } from '../src/fase1/tutorial/progress.js'
import { INTRO_SEQUENCE } from '../src/fase1/curriculum.js'

const read = (rel) => fs.readFileSync(new URL('../' + rel, import.meta.url), 'utf8')

function run(item, actions) {
  let state = createStateFor(item)
  const outcomes = []
  for (const a of actions) {
    const r = reduceFor(item, state, a)
    state = r.state
    outcomes.push(r.outcome)
  }
  return { state, outcomes }
}

const LINK_ITEM = getItem('f1-order-vitrine')


describe('banco de itens', () => {
  test('todos os itens passam na validação', () => {
    const report = validateBank(FASE1_ITEMS)
    assert.equal(report.ok, true, JSON.stringify(report.failed, null, 2))
  })

  test('sequência introdutória só aponta para itens existentes', () => {
    for (const id of INTRO_SEQUENCE) assert.ok(getItem(id), `item ausente: ${id}`)
  })

  test('ids são únicos', () => {
    const ids = FASE1_ITEMS.map((i) => i.id)
    assert.equal(new Set(ids).size, ids.length)
  })

  test('a primeira atividade de estrutura é de ligar peças', () => {
    assert.equal(LINK_ITEM.type, 'connect_order')
    assert.deepEqual(LINK_ITEM.correctOrder, ['alg', 'ini', 'esc', 'fim'])
    assert.notDeepEqual(LINK_ITEM.initialOrder, LINK_ITEM.correctOrder)
  })

  test('todo item (exceto teach_match) tem explicação', () => {
    for (const it of FASE1_ITEMS) {
      if (it.type === 'teach_match') continue
      assert.ok(it.explain && it.explain.length > 10, `explain ausente em ${it.id}`)
    }
  })

  test('explicações não trazem a resposta literal de itens mc', () => {
    for (const it of FASE1_ITEMS.filter((i) => i.type === 'mc')) {
      const correct = it.options.find((o) => o.id === it.correctId)
      assert.ok(!it.explain.includes(correct.label), `explain de ${it.id} contém a resposta`)
    }
  })
})

describe('validação de schema', () => {
  const base = { id: 'x', objectiveId: 'o', prompt: 'p', characterId: 'tonho', hints: [{}], evidenceOnSuccess: { claimedLevel: 'recognition' } }

  test('rejeita tipo desconhecido', () => {
    const r = validateItem({ ...base, type: 'drag' })
    assert.equal(r.ok, false)
    assert.match(r.errors.join(' '), /type desconhecido/)
  })

  test('rejeita connect_order com id de correctOrder fora de lines', () => {
    const r = validateItem({ ...base, type: 'connect_order', lines: [{ id: 'a', text: 'a' }, { id: 'b', text: 'b' }], correctOrder: ['a', 'zzz'], initialOrder: ['b', 'a'] })
    assert.equal(r.ok, false)
    assert.match(r.errors.join(' '), /fora de lines/)
  })

  test('rejeita initialOrder com peças diferentes', () => {
    const r = validateItem({ ...base, type: 'connect_order', lines: [{ id: 'a', text: 'a' }, { id: 'b', text: 'b' }], correctOrder: ['a', 'b'], initialOrder: ['a', 'a'] })
    assert.equal(r.ok, false)
    assert.match(r.errors.join(' '), /mesmas peças/)
  })

  test('rejeita teach_match cuja resposta correta não está em options', () => {
    const r = validateItem({ ...base, type: 'teach_match', options: [{ id: 'a', label: 'a' }], matches: [{ id: 'm', prompt: 'm', correct: 'b' }] })
    assert.equal(r.ok, false)
    assert.match(r.errors.join(' '), /correct fora de options/)
  })

  test('ITEM_TYPES cobre os tipos usados no banco', () => {
    assert.deepEqual([...new Set(FASE1_ITEMS.map((i) => i.type))].sort(), [...ITEM_TYPES].sort())
  })
})


describe('ligação de peças: máquina de estados', () => {
  test('primeiro toque errado é recusado, não entra no caminho e conta como tentativa', () => {
    const { state, outcomes } = run(LINK_ITEM, [{ type: 'tap', id: 'fim' }])
    assert.deepEqual(outcomes, ['wrong'])
    assert.deepEqual(state.path, [])
    assert.equal(state.wrongs, 1)
    assert.equal(state.lastWrong, 'fim')
  })

  test('ligações na ordem certa: start, link, done', () => {
    const { state, outcomes } = run(LINK_ITEM, [
      { type: 'tap', id: 'alg' },
      { type: 'tap', id: 'ini' },
      { type: 'tap', id: 'esc' },
      { type: 'tap', id: 'fim' },
    ])
    assert.deepEqual(outcomes, ['start', 'link', 'link', 'done'])
    assert.deepEqual(state.path, ['alg', 'ini', 'esc', 'fim'])
    assert.equal(state.wrongs, 0)
    assert.equal(mechanicFor('connect_order').isComplete(state, LINK_ITEM), true)
  })

  test('tocar numa peça já ligada não faz nada (duplicate)', () => {
    const { state, outcomes } = run(LINK_ITEM, [{ type: 'tap', id: 'alg' }, { type: 'tap', id: 'alg' }])
    assert.deepEqual(outcomes, ['start', 'duplicate'])
    assert.deepEqual(state.path, ['alg'])
    assert.equal(state.wrongs, 0)
  })

  test('desfazer remove a última ligação e preserva as tentativas incorretas', () => {
    const { state, outcomes } = run(LINK_ITEM, [
      { type: 'tap', id: 'alg' },
      { type: 'tap', id: 'ini' },
      { type: 'tap', id: 'fim' },
      { type: 'undo' },
    ])
    assert.deepEqual(outcomes, ['start', 'link', 'wrong', 'undo'])
    assert.deepEqual(state.path, ['alg'])
    assert.equal(state.wrongs, 1)
  })

  test('desfazer a primeira peça devolve o caminho vazio (volta ao início)', () => {
    const { state } = run(LINK_ITEM, [{ type: 'tap', id: 'alg' }, { type: 'undo' }])
    assert.deepEqual(state.path, [])
  })

  test('desfazer com caminho vazio não faz nada', () => {
    assert.deepEqual(run(LINK_ITEM, [{ type: 'undo' }]).outcomes, ['noop'])
  })

  test('recomeçar esvazia o caminho', () => {
    const { state } = run(LINK_ITEM, [{ type: 'tap', id: 'alg' }, { type: 'tap', id: 'ini' }, { type: 'reset' }])
    assert.deepEqual(state.path, [])
  })

  test('trocar de modo recomeça a tentativa (zera tentativas e caminho)', () => {
    const { state } = run(LINK_ITEM, [
      { type: 'tap', id: 'fim' },
      { type: 'mode', mode: 'buttons' },
    ])
    assert.equal(state.mode, 'buttons')
    assert.equal(state.wrongs, 0)
    assert.deepEqual(state.path, [])
    assert.deepEqual(state.order, LINK_ITEM.initialOrder)
  })

  test('modo botões: move a ordem e é verificável sempre que houver peças', () => {
    const { state } = run(LINK_ITEM, [
      { type: 'mode', mode: 'buttons' },
      { type: 'move', order: ['alg', 'ini', 'esc', 'fim'] },
    ])
    assert.equal(mechanicFor('connect_order').isComplete(state, LINK_ITEM), true)
    assert.deepEqual(mechanicFor('connect_order').answerOf(state), ['alg', 'ini', 'esc', 'fim'])
  })

  test('todo item de ligação tem um caminho completo alcançável por toques corretos', () => {
    for (const it of FASE1_ITEMS.filter((i) => i.type === 'connect_order')) {
      const { state } = run(it, it.correctOrder.map((id) => ({ type: 'tap', id })))
      assert.equal(mechanicFor('connect_order').isComplete(state, it), true, it.id)
    }
  })
})


describe('correção determinística', () => {
  test('ligação: caminho certo sem tentativas incorretas é autônomo', () => {
    const r = evaluateAnswer(LINK_ITEM, ['alg', 'ini', 'esc', 'fim'], { wrongAttempts: 0 })
    assert.equal(r.ok, true)
    assert.equal(r.claimedLevel, 'recognition')
    assert.equal(r.wrongAttempts, 0)
  })

  test('ligação: caminho certo COM tentativas incorretas não é autônomo', () => {
    const r = evaluateAnswer(LINK_ITEM, ['alg', 'ini', 'esc', 'fim'], { wrongAttempts: 2 })
    assert.equal(r.ok, false)
    assert.equal(r.code, 'wrong_links')
    assert.equal(r.claimedLevel, 'none')
    assert.match(r.message, /2 ligações foram fora de ordem/)
  })

  test('ordem errada aponta a primeira peça fora do lugar, sem revelar o conteúdo', () => {
    const r = evaluateAnswer(LINK_ITEM, ['alg', 'esc', 'ini', 'fim'])
    assert.equal(r.ok, false)
    assert.equal(r.mismatchAt, 2)
    assert.match(r.message, /peça 2/)
    assert.ok(!r.message.includes('inicio'))
  })

  test('acerto após dica reveladora (nível 3) não conta como autônomo', () => {
    const it = getItem('f1-role-inicio')
    const r = evaluateAnswer(it, 'open', { maxHintLevelUsed: 3 })
    assert.equal(r.ok, true)
    assert.equal(r.usedRevealHint, true)
    assert.equal(r.claimedLevel, 'recognition')
  })

  test('mc: erro usa feedback específico da opção', () => {
    const it = getItem('f1-role-inicio')
    const wrong = evaluateAnswer(it, 'print')
    assert.equal(wrong.ok, false)
    assert.equal(wrong.message, it.feedback.errors.print)
  })

  test('teach_match: todas as associações corretas, e erro aponta a primeira errada', () => {
    const it = getItem('f1-teach-structure')
    const answers = Object.fromEntries(it.matches.map((m) => [m.id, m.correct]))
    assert.equal(evaluateAnswer(it, answers).ok, true)
    const r = evaluateAnswer(it, { ...answers, cmd: 'fim' })
    assert.equal(r.ok, false)
    assert.equal(r.message, it.feedback.errors.cmd)
  })

  test('order (botões): ordem certa e errada', () => {
    const it = getItem('f1-apply-estoque')
    assert.equal(evaluateAnswer(it, ['alg', 'ini', 'esc', 'fim']).ok, true)
    assert.equal(evaluateAnswer(it, ['fim', 'esc', 'ini', 'alg']).ok, false)
  })

  test('mecânicas registradas cobrem os quatro tipos', () => {
    assert.deepEqual(Object.keys(MECHANICS).sort(), [...ITEM_TYPES].sort())
  })
})


describe('tutoriais', () => {
  test('todo tipo de item tem tutorial (ou é conhecido por padrão)', () => {
    for (const type of ITEM_TYPES) {
      const m = MECHANICS[type]
      assert.ok(m.defaultKnown || TUTORIALS[type], `sem tutorial para ${type}`)
    }
  })

  test('todo tutorial tem passos e cada treino (practice) tem sandbox completável', () => {
    for (const tut of Object.values(TUTORIALS)) {
      assert.ok(tut.steps.length >= 1, tut.id)
      for (const step of tut.steps) {
        if (step.kind === 'practice' || step.kind === 'demo') {
          assert.ok(step.sandbox, `${tut.id}: passo sem sandbox`)
          assert.ok(MECHANICS[step.sandbox.type], `${tut.id}: tipo de sandbox desconhecido`)
        }
        if (step.kind === 'say') assert.ok(step.characterId && CHARACTERS[step.characterId], `${tut.id}: personagem inválido`)
      }
    }
  })

  test('demonstrações terminam com a mecânica completa (a demo ensina de verdade)', () => {
    for (const tut of Object.values(TUTORIALS)) {
      for (const step of tut.steps.filter((s) => s.kind === 'demo')) {
        const { state } = run(step.sandbox, step.script.map((s) => s.action))
        assert.equal(mechanicFor(step.sandbox.type).isComplete(state, step.sandbox), true, tut.id)
      }
    }
  })

  test('treinos são completáveis pela resposta correta', () => {
    for (const tut of Object.values(TUTORIALS)) {
      for (const step of tut.steps.filter((s) => s.kind === 'practice')) {
        const box = step.sandbox
        let actions
        if (box.type === 'connect_order') actions = box.correctOrder.map((id) => ({ type: 'tap', id }))
        else if (box.type === 'order') actions = [{ type: 'move', order: box.correctOrder }]
        else if (box.type === 'teach_match') actions = box.matches.map((m) => ({ type: 'match', matchId: m.id, optionId: m.correct }))
        else if (box.type === 'fill') actions = box.blanks.flatMap((b) => [{ type: 'select_blank', blank: b.id }, { type: 'pick', id: b.answer }])
        else if (box.type === 'investigate') actions = [{ type: 'tap', id: box.culpritId }]
        else if (box.type === 'write') actions = [{ type: 'type', text: `escreval("${box.expectText}")` }]
        else if (box.type === 'debug') actions = [{ type: 'tap', id: box.bugLineId }, { type: 'pick', id: box.correctFixId }]
        else if (box.type === 'build') actions = box.solution.map((id) => ({ type: 'tap', id }))
        else actions = [{ type: 'select', id: box.correctId }]
        const { state } = run(box, actions)
        assert.equal(mechanicFor(box.type).isComplete(state, box), true, `${tut.id}/${box.id}`)
      }
    }
  })

  test('isolamento: tutoriais e mecânicas NÃO importam o motor adaptativo nem gravam sessão', () => {
    const files = [
      'src/fase1/tutorial/catalog.js',
      'src/fase1/tutorial/progress.js',
      'src/fase1/mechanics/index.js',
      'src/fase1/components/TutorialRunner.js',
      'src/fase1/components/LinkBoard.js',
      'src/fase1/components/Interactions.js',
    ]
    for (const f of files) {
      const src = read(f)
      assert.ok(!/from\s+['"][^'"]*session(\.js)?['"]/.test(src), `${f} importa session`)
      assert.ok(!/adaptive/.test(src), `${f} referencia o motor adaptativo`)
      assert.ok(!/recordItemAttempt|recordAttempt/.test(src), `${f} grava tentativa`)
    }
  })

  test('a aula é a única que grava tentativas (recordItemAttempt)', () => {
    assert.match(read('src/fase1/LessonPlayer.js'), /recordItemAttempt/)
    assert.doesNotMatch(read('src/fase1/components/TutorialRunner.js'), /recordItemAttempt/)
  })
})

describe('progresso de tutoriais', () => {
  function memory() {
    const mem = {}
    return { getItem: async (k) => (k in mem ? mem[k] : null), setItem: async (k, v) => (mem[k] = v) }
  }

  test('marca como feito e lembra entre instâncias', async () => {
    const store = memory()
    const a = createTutorialProgress(store)
    assert.equal(await a.isDone('connect_order'), false)
    await a.markDone('connect_order')
    assert.equal(await a.isDone('connect_order'), true)
    const b = createTutorialProgress(store)
    assert.equal(await b.isDone('connect_order'), true)
    assert.equal(await b.isDone('teach_match'), false)
  })

  test('armazenamento corrompido não quebra: trata como nada feito', async () => {
    const store = { getItem: async () => '{não é json', setItem: async () => {} }
    const p = createTutorialProgress(store)
    assert.equal(await p.isDone('intro'), false)
  })

  test('falha ao gravar não lança erro (a sessão continua)', async () => {
    const store = { getItem: async () => null, setItem: async () => { throw new Error('disco cheio') } }
    const p = createTutorialProgress(store)
    await p.markDone('intro')
    assert.equal(await p.isDone('intro'), true)
  })
})


describe('personagens', () => {
  test('cada personagem tem falas para todos os resultados', () => {
    for (const c of Object.values(CHARACTERS)) {
      for (const o of OUTCOMES) {
        assert.ok(Array.isArray(c.pools[o]) && c.pools[o].length >= 1, `${c.id} sem fala para ${o}`)
      }
    }
  })

  test('acerto, erro e dica têm falas diferentes entre si em cada personagem', () => {
    for (const c of Object.values(CHARACTERS)) {
      const sets = ['correct', 'wrong', 'hint'].map((o) => c.pools[o].join('|'))
      assert.equal(new Set(sets).size, 3, c.id)
    }
  })

  test('personagens têm voz própria: as falas de erro não são idênticas entre eles', () => {
    const firsts = Object.values(CHARACTERS).map((c) => c.pools.wrong[0])
    assert.equal(new Set(firsts).size, firsts.length)
  })

  test('pickLine não repete a mesma fala em sequência', () => {
    resetLineCursors()
    const seq = [0, 1, 2, 3, 4, 5].map(() => pickLine('tonho', 'correct'))
    for (let i = 1; i < seq.length; i++) assert.notEqual(seq[i], seq[i - 1])
  })

  test('pickLine percorre o pool inteiro antes de repetir', () => {
    resetLineCursors()
    const pool = CHARACTERS.tonho.pools.correct
    const seq = pool.map(() => pickLine('tonho', 'correct'))
    assert.deepEqual([...new Set(seq)].sort(), [...pool].sort())
  })

  test('personagem desconhecido cai no Tonho', () => {
    assert.equal(getCharacter('nao-existe').id, 'tonho')
  })

  test('expressionFor cobre todos os resultados e tem fallback', () => {
    for (const o of OUTCOMES) assert.ok(expressionFor(o))
    assert.equal(expressionFor('evento-novo'), 'neutral')
    assert.equal(expressionFor('wrong'), 'worried')
    assert.equal(expressionFor('correct'), 'happy')
    assert.equal(expressionFor('wrong_link'), 'surprised')
  })

  test('nenhuma fala de erro elogia (não há "Parabéns"/"Muito bem" no erro)', () => {
    for (const c of Object.values(CHARACTERS)) {
      for (const line of c.pools.wrong) assert.doesNotMatch(line, /parabéns|muito bem|boa!/i, c.id)
    }
  })
})


describe('sequência e ativos', () => {
  test('arte real (art.js) cobre cada personagem da Fase 1', () => {
    const src = read('src/fase1/art.js')
    for (const id of Object.keys(CHARACTERS)) assert.match(src, new RegExp(`\\b${id}:`), `sem arte para ${id}`)
    assert.ok(!/CHARACTER_ART\s*=\s*\{\s*\}/.test(src))
  })

  test('sfx.js não carrega efeitos sonoros: o jogo é sem som', () => {
    const src = read('src/fase1/sfx.js')
    assert.doesNotMatch(src, /require\(|assets\/sfx/)
    assert.match(src, /export async function playSfx\(\) \{\}/)
  })

  test('componentes de interação expõem rótulos de acessibilidade', () => {
    const src = read('src/fase1/components/LinkBoard.js')
    assert.match(src, /accessibilityRole="button"/)
    assert.match(src, /accessibilityLabel=\{`\$\{label\(id\)\}\. \$\{status\(id\)\}`\}/)
  })
})


describe('completar lacunas (fill)', () => {
  const FILL = getItem('f1-fill-estrutura')

  test('peça errada não entra na lacuna, conta como tentativa e mostra o motivo', () => {
    const { state, outcomes } = run(FILL, [{ type: 'select_blank', blank: 'b1' }, { type: 'pick', id: 'fim' }])
    assert.deepEqual(outcomes, ['select', 'wrong'])
    assert.equal(state.filled.b1, null)
    assert.equal(state.wrongs, 1)
    assert.deepEqual(state.lastWrong, { blank: 'b1', option: 'fim' })
    assert.ok(FILL.feedback.picks.b1.fim)
  })

  test('peça certa encaixa e passa à próxima lacuna vazia', () => {
    const { state, outcomes } = run(FILL, [{ type: 'select_blank', blank: 'b1' }, { type: 'pick', id: 'ini' }])
    assert.deepEqual(outcomes, ['select', 'correct_blank'])
    assert.equal(state.filled.b1, 'ini')
    assert.equal(state.sel, 'b2')
  })

  test('preencher tudo sinaliza all_filled e completa a mecânica', () => {
    const { state, outcomes } = run(FILL, [
      { type: 'pick', id: 'ini' },
      { type: 'pick', id: 'fim' },
    ])
    assert.deepEqual(outcomes, ['correct_blank', 'all_filled'])
    assert.equal(mechanicFor('fill').isComplete(state, FILL), true)
  })

  test('acerto depois de erro não conta como autônomo', () => {
    const { state } = run(FILL, [{ type: 'pick', id: 'esc' }, { type: 'pick', id: 'ini' }, { type: 'pick', id: 'fim' }])
    const ev = evaluateAnswer(FILL, mechanicFor('fill').answerOf(state), { wrongAttempts: state.wrongs })
    assert.equal(ev.ok, true)
    assert.equal(ev.claimedLevel, 'recognition')
  })

  test('acerto limpo conta com o nível de evidência do item', () => {
    const ev = evaluateAnswer(FILL, { b1: 'ini', b2: 'fim' }, { wrongAttempts: 0 })
    assert.equal(ev.ok, true)
    assert.equal(ev.claimedLevel, FILL.evidenceOnSuccess.claimedLevel)
  })

  test('lacuna já preenchida não aceita nova peça', () => {
    const { outcomes } = run(FILL, [{ type: 'pick', id: 'ini' }, { type: 'select_blank', blank: 'b1' }])
    assert.deepEqual(outcomes, ['correct_blank', 'noop'])
  })
})

describe('investigar uma linha (investigate)', () => {
  const INV = getItem('f1-investigate-antes')

  test('linha errada conta como tentativa e aponta o motivo daquela linha', () => {
    const { state, outcomes } = run(INV, [{ type: 'tap', id: 'l1' }])
    assert.deepEqual(outcomes, ['wrong'])
    assert.equal(state.wrongs, 1)
    assert.equal(state.lastWrong, 'l1')
    assert.ok(INV.feedback.lines.l1)
  })

  test('linha causadora marca found e completa a mecânica', () => {
    const { state, outcomes } = run(INV, [{ type: 'tap', id: 'l2' }])
    assert.deepEqual(outcomes, ['found'])
    assert.equal(mechanicFor('investigate').isComplete(state, INV), true)
  })

  test('depois de encontrar, novos toques são ignorados', () => {
    const { outcomes } = run(INV, [{ type: 'tap', id: 'l2' }, { type: 'tap', id: 'l4' }])
    assert.deepEqual(outcomes, ['found', 'noop'])
  })

  test('avaliação: linha certa é ok; linha errada é reprovada com motivo', () => {
    assert.equal(evaluateAnswer(INV, 'l2', { wrongAttempts: 0 }).ok, true)
    const bad = evaluateAnswer(INV, 'l4', { wrongAttempts: 0 })
    assert.equal(bad.ok, false)
    assert.equal(bad.message, INV.feedback.lines.l4)
  })
})

describe('rótulos para leitor de tela', () => {
  test('labelOf devolve o texto da linha, da opção ou da lacuna', () => {
    assert.equal(labelOf(getItem('f1-investigate-antes'), { type: 'tap', id: 'l3' }), 'inicio')
    assert.equal(labelOf(getItem('f1-fill-estrutura'), { type: 'pick', id: 'fim' }), 'fim')
    assert.equal(labelOf(getItem('f1-fill-estrutura'), { type: 'select_blank', blank: 'b2' }), 'lacuna b2')
  })
})

describe('novos itens e mecânicas no banco', () => {
  test('os dois novos itens estão no currículo e nas mecânicas', () => {
    assert.ok(INTRO_SEQUENCE.includes('f1-fill-estrutura'))
    assert.ok(INTRO_SEQUENCE.includes('f1-investigate-antes'))
    assert.ok(MECHANICS.fill && MECHANICS.investigate)
  })

  test('todo tipo com tutorial tem treino completável (incluindo lacunas e investigação)', () => {
    for (const key of ['fill', 'investigate']) {
      assert.ok(TUTORIALS[key], key)
      assert.ok(TUTORIALS[key].steps.some((st) => st.kind === 'practice'), key)
    }
  })

  test('interação de lacunas e de investigação expõe papéis e rótulos de acessibilidade', () => {
    const src = read('src/fase1/components/Interactions.js')
    assert.ok(src.includes('`Lacuna ${n}: preenchida com'), 'rótulo de lacuna')
    assert.ok(src.includes('`Linha ${i + 1}: '), 'rótulo de linha')
    assert.ok(src.includes('`Peça ${o.label}`'), 'rótulo de peça')
    assert.ok(src.includes('accessibilityState={{ selected: isSel'), 'estado selecionado da lacuna')
  })

  test('nenhum hex literal em src/fase1 (cores só por tokens C.*)', () => {
    const dir = new URL('../src/fase1/', import.meta.url)
    const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(new URL(e.name + '/', d)) : [new URL(e.name, d)]))
    const offenders = walk(dir)
      .filter((u) => u.pathname.endsWith('.js'))
      .filter((u) => /#[0-9A-Fa-f]{3,6}['"]/.test(fs.readFileSync(u, 'utf8')))
      .map((u) => u.pathname)
    assert.deepEqual(offenders, [])
  })
})


describe('escrever o comando (write)', () => {
  const W = getItem('f1-write-mensagem')

  test('verificação estrutural: vazio, comando errado, sem aspas, mensagem diferente e certo', () => {
    assert.ok(checkWriteSource('', W).error)
    assert.match(checkWriteSource('escreva("x")', W).error, /escreval/)
    assert.match(checkWriteSource('escreval(Bem)', W).error, /aspas/)
    assert.match(checkWriteSource('escreval("Oi")', W).error, /igual/)
    assert.equal(checkWriteSource('escreval("Bem-vindo à loja!")', W).ok, true)
  })

  test('mecânica: digitar, inserir atalho e apagar', () => {
    const { state, outcomes } = run(W, [
      { type: 'type', text: 'escreval(' },
      { type: 'insert', text: '"Bem-vindo à loja!"' },
      { type: 'insert', text: ')' },
    ])
    assert.deepEqual(outcomes, ['type', 'type', 'type'])
    assert.equal(state.text, 'escreval("Bem-vindo à loja!")')
    assert.equal(mechanicFor('write').isComplete(state, W), true)
    assert.equal(run(W, [{ type: 'type', text: 'x' }, { type: 'clear' }]).state.text, '')
  })

  test('sem interpretador: avaliação é a verificação estrutural', () => {
    assert.equal(evaluateAnswer(W, 'escreval("Bem-vindo à loja!")', { wrongAttempts: 0 }).ok, true)
    assert.equal(evaluateAnswer(W, 'escreval("Oi")', { wrongAttempts: 0 }).ok, false)
  })

  test('com interpretador: a saída real precisa bater com o esperado', () => {
    const good = evaluateAnswer(W, 'escreval("Bem-vindo à loja!")', {
      wrongAttempts: 0,
      runProgram: () => ({ output: ['Bem-vindo à loja!'] }),
    })
    assert.equal(good.ok, true)
    const crashed = evaluateAnswer(W, 'escreval("Bem-vindo à loja!")', {
      wrongAttempts: 0,
      runProgram: () => ({ error: 'erro de execução' }),
    })
    assert.equal(crashed.ok, false)
    assert.equal(crashed.code, 'run')
  })
})


import { reactionFor, REPEAT_ERROR_STREAK, MASTERY_STREAK } from '../src/fase1/coach.js'

describe('reações do personagem', () => {
  test('erro inicial, erro recorrente, acerto, acerto com dica e domínio', () => {
    assert.equal(reactionFor({ ok: false, wrongStreak: 1 }), 'wrong')
    assert.equal(reactionFor({ ok: false, wrongStreak: REPEAT_ERROR_STREAK }), 'wrong_again')
    assert.equal(reactionFor({ ok: true, cleanStreak: 1 }), 'correct')
    assert.equal(reactionFor({ ok: true, hintUsed: true, cleanStreak: 0 }), 'correct_hint')
    assert.equal(reactionFor({ ok: true, cleanStreak: MASTERY_STREAK }), 'mastery')
  })

  test('domínio não é dado com dica, nem com sequência incompleta', () => {
    assert.equal(reactionFor({ ok: true, hintUsed: true, cleanStreak: 10 }), 'correct_hint')
    assert.equal(reactionFor({ ok: true, cleanStreak: MASTERY_STREAK - 1 }), 'correct')
  })

  test('todo resultado de reação tem falas e expressão (inclui erro recorrente e domínio)', () => {
    for (const o of ['wrong_again', 'mastery']) {
      assert.ok(OUTCOMES.includes(o), o)
      for (const c of Object.values(CHARACTERS)) assert.ok(c.pools[o].length >= 2, `${c.id}/${o}`)
    }
    assert.equal(expressionFor('mastery'), 'happy')
    assert.equal(expressionFor('wrong_again'), 'worried')
  })

  test('a aula usa attemptReaction para a reação e mantém as sequências em ref (sem evidência)', () => {
    const src = read('src/fase1/LessonPlayer.js')
    assert.match(src, /attemptReaction\(\{/)
    assert.match(src, /streaks = useRef\(/)
  })
})

describe('regras de design', () => {
  test('nenhum hex literal em src/fase1 (cores só por tokens de src/lib/colors.js)', () => {
    const files = fs.readdirSync(new URL('../src/fase1/', import.meta.url), { recursive: true })
      .filter((f) => String(f).endsWith('.js') && !String(f).includes('art'))
    for (const f of files) {
      const src = read('src/fase1/' + f)
      assert.doesNotMatch(src, /['"]#[0-9A-Fa-f]{3,8}['"]/, `hex em ${f}`)
    }
  })
})


import {
  attemptReaction, nextStreaks, hintOutcome, objectiveFailStreak, hadFailureOn, isFast, motionFor, FAST_MS,
} from '../src/fase1/coach.js'

const att = (activityId, objectiveId, success) => ({ activityId, objectiveIds: [objectiveId], success })
const OBJ = 'obj-m1-structure-roles'

describe('coach: reação a partir dos fatos', () => {
  test('erro igual ao anterior no mesmo item vira "mesmo erro de novo"', () => {
    const r = attemptReaction({ objectiveId: OBJ, activityId: 'x', ok: false, answerKey: '"print"', lastWrongKey: '"print"' })
    assert.equal(r, 'wrong_same')
  })

  test('primeiro erro é "wrong"; segundo erro seguido (outro) vira "wrong_again"', () => {
    const first = attemptReaction({ objectiveId: OBJ, activityId: 'x', ok: false, answerKey: '"a"', wrongStreak: 0 })
    assert.equal(first, 'wrong')
    const second = attemptReaction({ objectiveId: OBJ, activityId: 'x', ok: false, answerKey: '"b"', lastWrongKey: '"a"', wrongStreak: 1 })
    assert.equal(second, 'wrong_again')
  })

  test('dois erros seguidos numa habilidade, com novo erro, viram dificuldade', () => {
    const prior = [att('a1', OBJ, false), att('a2', OBJ, false)]
    assert.equal(attemptReaction({ objectiveId: OBJ, activityId: 'a3', prior, ok: false, answerKey: '"z"' }), 'struggle')
  })

  test('acerto depois de falha na mesma atividade é recuperação, não acerto comum', () => {
    const prior = [att('a1', OBJ, false)]
    assert.equal(attemptReaction({ objectiveId: OBJ, activityId: 'a1', prior, ok: true, elapsedMs: 20000 }), 'recovered')
  })

  test('acerto depois de reabrir o tutorial deste item também é recuperação', () => {
    assert.equal(attemptReaction({ objectiveId: OBJ, activityId: 'a1', prior: [], ok: true, helpedBefore: true, elapsedMs: 20000 }), 'recovered')
  })

  test('acerto com dica nunca vira recuperação nem domínio', () => {
    const prior = [att('a1', OBJ, false)]
    assert.equal(attemptReaction({ objectiveId: OBJ, activityId: 'a1', prior, ok: true, hintUsed: true, cleanStreak: 9 }), 'correct_hint')
  })

  test('resposta rápida e correta é "quick"; lenta é "correct"', () => {
    assert.equal(attemptReaction({ objectiveId: OBJ, activityId: 'b', ok: true, elapsedMs: 3000 }), 'quick')
    assert.equal(attemptReaction({ objectiveId: OBJ, activityId: 'b', ok: true, elapsedMs: FAST_MS + 1 }), 'correct')
  })

  test('domínio: três acertos seguidos sem dica (incluindo este)', () => {
    let st = { wrong: 0, clean: 0 }
    const seq = []
    for (let i = 0; i < 3; i += 1) {
      seq.push(attemptReaction({ objectiveId: OBJ, activityId: 'c', ok: true, elapsedMs: 20000, wrongStreak: st.wrong, cleanStreak: st.clean }))
      st = nextStreaks(st, true, false)
    }
    assert.deepEqual(seq, ['correct', 'correct', 'mastery'])
  })

  test('um erro zera a sequência de acertos; uma dica também', () => {
    assert.deepEqual(nextStreaks({ wrong: 0, clean: 2 }, false), { wrong: 1, clean: 0 })
    assert.deepEqual(nextStreaks({ wrong: 1, clean: 2 }, true, true), { wrong: 0, clean: 0 })
    assert.deepEqual(nextStreaks({ wrong: 1, clean: 0 }, true, false), { wrong: 0, clean: 1 })
  })

  test('cenário completo de um aluno com dificuldade que depois se recupera', () => {
    const log = []
    const attempts = []
    let st = { wrong: 0, clean: 0 }
    let lastKey
    const run = (activityId, ok, answerKey, hintUsed = false, helpedBefore = false) => {
      const r = attemptReaction({
        objectiveId: OBJ, activityId, prior: attempts, ok, hintUsed, answerKey,
        lastWrongKey: lastKey, helpedBefore, elapsedMs: 20000, wrongStreak: st.wrong, cleanStreak: st.clean,
      })
      log.push(r)
      if (!ok) lastKey = answerKey
      attempts.push(att(activityId, OBJ, ok))
      st = nextStreaks(st, ok, hintUsed)
    }
    run('q1', false, '"a"')
    run('q1', false, '"a"')
    run('q2', false, '"b"')
    run('q2', true, '"c"', true)
    run('q1', true, '"d"')
    assert.deepEqual(log, ['wrong', 'wrong_same', 'struggle', 'correct_hint', 'recovered'])
  })

  test('helpers de histórico', () => {
    const prior = [att('a', 'o1', true), att('b', 'o1', false), att('c', 'o2', false), att('d', 'o1', false)]
    assert.equal(objectiveFailStreak(prior, 'o1'), 2, 'falhas de o1 seguidas (b e d), ignorando a atividade de o2; o acerto de a encerra')
    assert.equal(objectiveFailStreak(prior, 'o2'), 1)
    assert.equal(hadFailureOn(prior, 'b'), true)
    assert.equal(hadFailureOn(prior, 'a'), false)
    assert.equal(isFast(undefined), false)
    assert.equal(isFast(FAST_MS - 1), true)
    assert.equal(isFast(FAST_MS), false)
  })

  test('hintOutcome: a segunda dica é mais direta e a terceira é a última', () => {
    assert.equal(hintOutcome(1), 'hint')
    assert.equal(hintOutcome(2), 'hint_2')
    assert.equal(hintOutcome(3), 'hint_3')
  })
})

describe('coach: movimento e rótulo por resultado', () => {
  test('todo resultado tem movimento válido e rótulo quando tem ícone', () => {
    const motions = new Set(['bounce', 'shake', 'pulse', 'lean', 'none'])
    for (const o of OUTCOMES) {
      const m = motionFor(o)
      assert.ok(motions.has(m.motion), o)
      if (m.icon) assert.ok(m.label && m.label.length > 2, `rótulo ausente em ${o}`)
    }
  })

  test('erros tremem e têm ícone; acertos quicam; domínio pulsa', () => {
    assert.equal(motionFor('wrong').motion, 'shake')
    assert.equal(motionFor('wrong_same').motion, 'shake')
    assert.equal(motionFor('correct').motion, 'bounce')
    assert.equal(motionFor('mastery').motion, 'pulse')
    assert.ok(motionFor('wrong').icon)
  })

  test('a orientação não tem personagem nem animação decorativa, e lê o estado junto com o texto', () => {
    const src = read('src/fase1/components/CharacterStage.js')
    assert.doesNotMatch(src, /Animated|PixelFrame|CHARACTER_ART|expressionFor|getCharacter/)
    assert.match(src, /const label = meta\.label \? meta\.label : 'Orientação'/)
    assert.match(src, /accessibilityLabel=\{`\$\{label\}\. \$\{text\}`\}/)
  })
})

describe('falas dos novos resultados', () => {
  test('cada personagem tem falas próprias e sem repetição dentro dele', () => {
    for (const c of Object.values(CHARACTERS)) {
      const all = OUTCOMES.flatMap((o) => c.pools[o] || [])
      assert.equal(new Set(all).size, all.length, `${c.id} repete alguma fala`)
    }
  })

  test('erro e dificuldade não elogiam', () => {
    for (const c of Object.values(CHARACTERS)) {
      for (const o of ['wrong_same', 'struggle', 'wrong_again']) {
        for (const line of c.pools[o]) assert.doesNotMatch(line, /parabéns|muito bem|boa!|perfeito/i, `${c.id}/${o}`)
      }
    }
  })

  test('a fala lida é a mesma exibida no balão (sorteada uma vez no feedback)', () => {
    const src = read('src/fase1/LessonPlayer.js')
    assert.match(src, /const line = pickLine\(item\.characterId, reaction\)/)
    assert.match(src, /text: feedback\.line/)
    assert.match(src, /speakCharacter\(companionLine\(profile\.label, line \+ ' '/)
  })

  test('a aula usa attemptReaction e não grava nada a partir do coach', () => {
    const src = read('src/fase1/LessonPlayer.js')
    assert.match(src, /attemptReaction\(\{/)
    assert.doesNotMatch(read('src/fase1/coach.js'), /recordItemAttempt|session\.js|adaptive/)
  })
})


import { dotStates, progressSummary } from '../src/fase1/progressStates.js'

describe('indicadores de progresso', () => {
  const ids = ['a', 'b', 'c', 'd']

  test('estado por atividade: concluída, com ajuda, para rever, atual, a fazer', () => {
    const attempts = [
      { activityId: 'a', success: true, usedRevealHint: false },
      { activityId: 'b', success: true, usedRevealHint: true },
      { activityId: 'c', success: false, usedRevealHint: false },
    ]
    const st = dotStates(ids, attempts, 'd').map((x) => x.state)
    assert.deepEqual(st, ['done', 'help', 'missed', 'current'])
  })

  test('a última tentativa vale: errou e depois acertou sozinho = concluída', () => {
    const attempts = [
      { activityId: 'a', success: false, usedRevealHint: false },
      { activityId: 'a', success: true, usedRevealHint: false },
    ]
    assert.equal(dotStates(['a'], attempts, null)[0].state, 'done')
  })

  test('sem tentativas e sem atual: todas a fazer', () => {
    assert.deepEqual(dotStates(ids, [], null).map((x) => x.state), ['todo', 'todo', 'todo', 'todo'])
  })

  test('resumo em texto para leitor de tela', () => {
    const states = dotStates(ids, [
      { activityId: 'a', success: true, usedRevealHint: false },
      { activityId: 'b', success: true, usedRevealHint: true },
      { activityId: 'c', success: false, usedRevealHint: false },
    ], 'd')
    assert.equal(progressSummary(states), '2 de 4 concluídas, 1 com ajuda, 1 para rever')
  })

  test('cada estado tem ícone ou forma distinta (não depende só de cor)', () => {
    const src = read('src/fase1/components/ProgressDots.js')
    for (const k of ['done', 'help', 'missed', 'current', 'todo']) assert.match(src, new RegExp(`\\b${k}: \\{`))
    assert.match(src, /accessibilityRole="progressbar"/)
    assert.match(src, /accessibilityLabel=\{`Progresso da trilha: \$\{progressSummary\(states\)\}`\}/)
  })

  test('transição entre etapas respeita redução de movimento', () => {
    const src = read('src/fase1/components/StageFade.js')
    assert.match(src, /useReduceMotion\(\)/)
    assert.match(src, /if \(reduce\) return children/)
  })

  test('a aula mostra os indicadores e a transição nas etapas de pergunta e explicação', () => {
    const src = read('src/fase1/LessonPlayer.js')
    assert.match(src, /<ProgressDots states=\{dots\} \/>/)
    assert.match(src, /<StageFade stageKey=/)
    assert.equal((src.match(/\{dotsRow\}/g) || []).length, 2)
  })
})

describe('desafios contextualizados', () => {
  test('cada atividade da sequência tem cena curta do personagem que apresenta', () => {
    for (const id of INTRO_SEQUENCE) {
      const it = getItem(id)
      assert.ok(it.scene && it.scene.length >= 30 && it.scene.length <= 220, `cena inválida em ${id}`)
    }
  })

  test('cena não repete a resposta do item (sem as linhas literais do gabarito)', () => {
    for (const id of INTRO_SEQUENCE) {
      const it = getItem(id)
      if (it.type === 'order' || it.type === 'connect_order') {
        const lines = (it.lines || []).map((l) => l.text.trim())
        for (const l of lines) if (l.length > 6) assert.ok(!it.scene.includes(l), `cena de ${id} revela a linha "${l}"`)
      }
    }
  })

  test('validação aceita scene e recusa cena longa demais', () => {
    const base = { id: 'x', objectiveId: 'o', prompt: 'p', characterId: 'tonho', hints: [{}], evidenceOnSuccess: { claimedLevel: 'recognition' }, type: 'mc', options: [{ id: 'a', label: 'a' }, { id: 'b', label: 'b' }], correctId: 'a' }
    assert.equal(validateItem({ ...base, scene: 'Cena curta.' }).ok, true)
    assert.equal(validateItem({ ...base, scene: 'x'.repeat(221) }).ok, false)
  })

  test('a pergunta usa a cena do item sem dica, e a fala de dica quando há dica', () => {
    const src = read('src/fase1/LessonPlayer.js')
    assert.match(src, /text: item\.scene \|\| pickLine\(item\.characterId, 'ask'\)/)
    assert.match(src, /if \(hintLevel > 0\) \{\n\s+const outcome = hintOutcome\(hintLevel\)/)
  })
})

describe('regressão: treino do tutorial nunca recebe estado nulo', () => {
  test('todo passo com treino ou demonstração gera um estado válido para a mecânica', () => {
    for (const tut of Object.values(TUTORIALS)) {
      for (const step of tut.steps.filter((s) => s.sandbox)) {
        const st = createStateFor(step.sandbox)
        assert.ok(st && typeof st === 'object', `${tut.id}: estado nulo`)
        if (step.sandbox.type === 'connect_order') assert.ok('mode' in st, `${tut.id}: connect_order sem mode`)
      }
    }
  })

  test('o executor usa o estado do passo atual (live), não o do passo anterior', () => {
    const src = read('src/fase1/components/TutorialRunner.js')
    assert.match(src, /const live = sandbox \? \(sbState && sbState\.step === i \? sbState\.state : createStateFor\(sandbox\)\) : null/)
    assert.match(src, /<Interaction item=\{step\.sandbox\} state=\{live\}/)
    assert.doesNotMatch(src, /state=\{sbState\}/)
  })

  test('a interação não renderiza sem estado', () => {
    assert.match(read('src/fase1/components/Interactions.js'), /if \(!item \|\| !state\) return null/)
  })
})


import { claimedLevelFor, CLAIMED_LEVEL_BY_TYPE } from '../src/fase1/mechanics/index.js'
import { isAutonomous } from '../src/fase1/coach.js'

describe('P0 · nível de evidência derivado do tipo', () => {
  test('o item não pode se declarar acima do teto do tipo', () => {
    const order = { type: 'order', evidenceOnSuccess: { claimedLevel: 'transfer' } }
    assert.equal(claimedLevelFor(order, { clean: true }), CLAIMED_LEVEL_BY_TYPE.order)
    assert.notEqual(claimedLevelFor(order, { clean: true }), 'transfer')
  })
  test('item pode declarar nível MENOR que o teto do tipo', () => {
    const mc = { type: 'mc', evidenceOnSuccess: { claimedLevel: 'recognition' } }
    assert.equal(claimedLevelFor(mc, { clean: true }), 'recognition')
  })
  test('acerto não limpo (dica ou erro antes) sustenta no máximo reconhecimento', () => {
    const fill = { type: 'fill', evidenceOnSuccess: { claimedLevel: 'application' } }
    assert.equal(claimedLevelFor(fill, { clean: false }), 'recognition')
  })
  test('nenhuma mecânica da Fase 1 sustenta transferência', () => {
    for (const v of Object.values(CLAIMED_LEVEL_BY_TYPE)) assert.notEqual(v, 'transfer')
  })
  test('acerto com dica nível 1 não sustenta aplicação (avaliador de ordenação)', () => {
    const item = { id: 'x', type: 'order', correctOrder: ['a', 'b'], evidenceOnSuccess: { claimedLevel: 'application' }, feedback: {} }
    const r = evaluateAnswer(item, ['a', 'b'], { maxHintLevelUsed: 1, wrongAttempts: 0 })
    assert.equal(r.ok, true)
    assert.notEqual(r.claimedLevel, 'application')
    assert.equal(r.usedRevealHint, false)
  })
  test('acerto limpo sem dica sustenta o teto do tipo', () => {
    const item = { id: 'x', type: 'order', correctOrder: ['a', 'b'], evidenceOnSuccess: { claimedLevel: 'application' }, feedback: {} }
    const r = evaluateAnswer(item, ['a', 'b'], { maxHintLevelUsed: 0, wrongAttempts: 0 })
    assert.equal(r.claimedLevel, CLAIMED_LEVEL_BY_TYPE.order)
  })
})

describe('P0 · acerto autônomo', () => {
  test('só acerto sem dica e sem erro prévio é autônomo', () => {
    assert.equal(isAutonomous({ success: true, usedRevealHint: false, maxHintLevelUsed: 0, wrongAttempts: 0 }), true)
    assert.equal(isAutonomous({ success: true, usedRevealHint: false, maxHintLevelUsed: 1, wrongAttempts: 0 }), false)
    assert.equal(isAutonomous({ success: true, usedRevealHint: false, maxHintLevelUsed: 0, wrongAttempts: 2 }), false)
    assert.equal(isAutonomous({ success: true, usedRevealHint: true, maxHintLevelUsed: 3, wrongAttempts: 0 }), false)
    assert.equal(isAutonomous({ success: false, usedRevealHint: false, maxHintLevelUsed: 0, wrongAttempts: 1 }), false)
    assert.equal(isAutonomous(undefined), false)
  })
})
