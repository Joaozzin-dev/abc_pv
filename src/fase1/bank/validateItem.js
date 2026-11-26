
import { PRIMM_STAGES } from './primm.js'
import { programCheck, runLines, textOf, kindOf } from '../mechanics/programs.js'

export const ITEM_TYPES = ['mc', 'order', 'connect_order', 'teach_match', 'fill', 'investigate', 'write', 'predict', 'modify', 'debug', 'build']

const TRANSFER_OBJECTIVE = 'obj-m1-structure-transfer'

export function validateItem(item) {
  const errors = []
  if (!item || typeof item !== 'object') return { ok: false, errors: ['item inválido'] }
  if (!item.id) errors.push('id obrigatório')
  if (!item.objectiveId) errors.push('objectiveId obrigatório')
  if (!item.type) errors.push('type obrigatório')
  else if (!ITEM_TYPES.includes(item.type)) errors.push('type desconhecido: ' + item.type)
  if (!item.prompt) errors.push('prompt obrigatório')
  if (!item.characterId) errors.push('characterId obrigatório')
  if (!item.evidenceOnSuccess?.claimedLevel) errors.push('evidenceOnSuccess.claimedLevel obrigatório')
  if (!Array.isArray(item.hints) || item.hints.length < 1) errors.push('hints insuficientes')
  if (item.explain != null && typeof item.explain !== 'string') errors.push('explain deve ser texto')
  if (item.example != null && typeof item.example !== 'string') errors.push('example deve ser texto')
  if (item.scene != null && (typeof item.scene !== 'string' || item.scene.length > 220)) errors.push('scene deve ser texto curto (até 220 caracteres)')
  if (item.primm != null && !PRIMM_STAGES.includes(item.primm)) errors.push('primm desconhecido: ' + item.primm)

  if (item.transferContext) {
    if (item.type !== 'build') errors.push('transferContext só vale para construção (build)')
    if (item.objectiveId !== TRANSFER_OBJECTIVE) errors.push('transferContext exige o objetivo de transferência')
  }

  if (item.type === 'mc') {
    if (!item.correctId) errors.push('mc: correctId')
    if (!Array.isArray(item.options) || item.options.length < 2) errors.push('mc: options')
    else if (!item.options.some((o) => o.id === item.correctId)) errors.push('mc: correctId não está em options')
  }

  if (item.type === 'order' || item.type === 'connect_order') {
    if (!Array.isArray(item.correctOrder) || item.correctOrder.length < 2) {
      errors.push(item.type + ': correctOrder')
    }
    if (!Array.isArray(item.lines)) {
      errors.push(item.type + ': lines')
    } else {
      const ids = new Set(item.lines.map((l) => l.id))
      if ((item.correctOrder || []).some((id) => !ids.has(id))) errors.push(item.type + ': correctOrder tem id fora de lines')
      if (ids.size !== (item.correctOrder || []).length) errors.push(item.type + ': lines e correctOrder com tamanhos diferentes')
    }
    if (item.initialOrder) {
      const same =
        Array.isArray(item.initialOrder) &&
        item.initialOrder.length === item.correctOrder?.length &&
        [...item.initialOrder].sort().join('|') === [...item.correctOrder].sort().join('|')
      if (!same) errors.push(item.type + ': initialOrder deve ter as mesmas peças de correctOrder')
    }
    if (item.expectOutput && Array.isArray(item.lines)) {
      const byId = new Map(item.lines.map((l) => [l.id, l.text]))
      const program = (item.correctOrder || []).map((id) => byId.get(id) || '')
      const check = programCheck(program, item.expectOutput)
      if (!check.ok) errors.push(item.type + ': a ordem correta não produz a saída pedida (' + check.reason + ')')
    }
  }

  if (item.type === 'teach_match') {
    if (!Array.isArray(item.matches) || !item.matches.length) {
      errors.push('teach_match: matches')
    } else {
      const optionIds = new Set((item.options || []).map((o) => o.id))
      if (item.matches.some((m) => !optionIds.has(m.correct))) errors.push('teach_match: correct fora de options')
    }
  }

  if (item.type === 'fill') {
    if (!Array.isArray(item.template) || !item.template.length) {
      errors.push('fill: template')
    } else if (!Array.isArray(item.blanks) || !item.blanks.length) {
      errors.push('fill: blanks')
    } else {
      const inTemplate = item.template.flat().filter((seg) => seg.b).map((seg) => seg.b)
      const blankIds = item.blanks.map((b) => b.id)
      if (inTemplate.length !== blankIds.length || blankIds.some((id) => inTemplate.filter((x) => x === id).length !== 1)) {
        errors.push('fill: cada lacuna precisa aparecer uma vez no template')
      }
      const optionIds = new Set((item.options || []).map((o) => o.id))
      if (item.blanks.some((b) => !optionIds.has(b.answer))) errors.push('fill: answer fora de options')
    }
  }

  if (item.type === 'investigate') {
    if (!Array.isArray(item.lines) || item.lines.length < 2) {
      errors.push('investigate: lines')
    } else {
      const ids = item.lines.map((l) => l.id)
      if (new Set(ids).size !== ids.length) errors.push('investigate: ids de lines repetidos')
      if (!ids.includes(item.culpritId)) errors.push('investigate: culpritId fora de lines')
    }
  }

  if (item.type === 'write') {
    if (!Array.isArray(item.template) || item.template.flat().filter((seg) => seg.w).length !== 1) {
      errors.push('write: template precisa de exatamente uma linha para escrever (w: true)')
    }
    if (typeof item.expectText !== 'string' || !item.expectText) errors.push('write: expectText obrigatório')
  }

  if (item.type === 'predict') errors.push(...predictErrors(item))
  if (item.type === 'modify') errors.push(...modifyErrors(item))
  if (item.type === 'debug') errors.push(...debugErrors(item))
  if (item.type === 'build') errors.push(...buildErrors(item))

  if (item.difficulty != null && (item.difficulty < 1 || item.difficulty > 5)) {
    errors.push('difficulty fora de 1–5')
  }

  return { ok: errors.length === 0, errors }
}


function programOf(item) {
  return (item.program || []).map((l) => ({ id: l.id, text: textOf(l) }))
}

function predictErrors(item) {
  const errs = []
  if (!Array.isArray(item.program) || item.program.length < 2) return ['predict: program']
  if (!Array.isArray(item.options) || item.options.length < 2) return ['predict: options']
  const outputs = item.options.map((o) => JSON.stringify(o.output || null))
  if (new Set(outputs).size !== outputs.length) errs.push('predict: duas opções com a mesma saída')
  if (item.options.some((o) => !Array.isArray(o.output))) errs.push('predict: cada opção precisa de output (lista de linhas)')
  if (item.options.some((o) => !o.label)) errs.push('predict: cada opção precisa de label (leitor de tela)')
  const correct = item.options.find((o) => o.id === item.correctId)
  if (!correct) return [...errs, 'predict: correctId fora de options']
  const real = runLines(programOf(item))
  if (real.errors.length) errs.push('predict: o programa não roda no ABC (' + real.errors[0].message + ')')
  const same = real.output.length === correct.output.length && real.output.every((l, i) => l === correct.output[i])
  if (!same) errs.push('predict: a opção correta não é a saída real do ABC')
  return errs
}

function modifyErrors(item) {
  const errs = []
  const program = programOf(item)
  if (program.length < 2) return ['modify: program']
  if (!program.some((l) => l.id === item.slotId)) return [...errs, 'modify: slotId fora de program']
  if (!Array.isArray(item.expectOutput) || !item.expectOutput.length) errs.push('modify: expectOutput obrigatório')
  if (!Array.isArray(item.options) || item.options.length < 2) return [...errs, 'modify: options']
  if (!item.options.some((o) => o.id === item.correctId)) errs.push('modify: correctId fora de options')
  const base = programCheck(program, item.expectOutput)
  if (base.ok) errs.push('modify: o programa original já produz a saída pedida (não há o que modificar)')
  const passing = item.options.filter((o) => {
    const lines = program.map((l) => (l.id === item.slotId ? { ...l, text: o.text } : l))
    return programCheck(lines, item.expectOutput).ok
  })
  if (passing.length !== 1) errs.push(`modify: deve haver exatamente uma opção correta (há ${passing.length})`)
  else if (passing[0].id !== item.correctId) errs.push('modify: a opção que funciona não é a correctId')
  return errs
}

function debugErrors(item) {
  const errs = []
  const program = programOf(item)
  if (program.length < 2) return ['debug: program']
  if (!program.some((l) => l.id === item.bugLineId)) return [...errs, 'debug: bugLineId fora de program']
  if (!Array.isArray(item.expectOutput) || !item.expectOutput.length) errs.push('debug: expectOutput obrigatório')
  if (programCheck(program, item.expectOutput).ok) errs.push('debug: o programa com erro já produz a saída pedida')
  if (!Array.isArray(item.options) || item.options.length < 2) return [...errs, 'debug: options']
  const passing = item.options.filter((o) => {
    const lines = program.map((l) => (l.id === item.bugLineId ? { ...l, text: o.text } : l))
    return programCheck(lines, item.expectOutput).ok
  })
  if (passing.length !== 1) errs.push(`debug: deve haver exatamente uma correção (há ${passing.length})`)
  else if (passing[0].id !== item.correctFixId) errs.push('debug: a correção que funciona não é a correctFixId')
  return errs
}

function buildErrors(item) {
  const errs = []
  if (!Array.isArray(item.pool) || item.pool.length < 3) return ['build: pool']
  const ids = item.pool.map((p) => p.id)
  if (new Set(ids).size !== ids.length) errs.push('build: ids do pool repetidos')
  if (!Array.isArray(item.solution) || item.solution.length < 2) return [...errs, 'build: solution']
  if (item.solution.some((id) => !ids.includes(id))) errs.push('build: solution tem id fora do pool')
  if (item.pool.length <= item.solution.length) errs.push('build: o pool precisa ter distratores (peças a mais)')
  if (!Array.isArray(item.expectOutput) || !item.expectOutput.length) errs.push('build: expectOutput obrigatório')
  const byId = new Map(item.pool.map((p) => [p.id, textOf(p)]))
  const lines = item.solution.map((id) => byId.get(id) || '')
  const check = programCheck(lines, item.expectOutput)
  if (!check.ok) errs.push('build: a solução não produz a saída pedida (' + check.reason + ')')
  if (lines.some((t) => !kindOf(t))) errs.push('build: a solução tem linha fora dos comandos da fase')
  return errs
}

export function validateBank(items) {
  const results = items.map((it) => ({ id: it.id, ...validateItem(it) }))
  const failed = results.filter((r) => !r.ok)
  return { ok: failed.length === 0, results, failed }
}
