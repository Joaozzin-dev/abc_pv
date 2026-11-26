
import { runProgram } from '../../engine/abc.js'

export const textOf = (x) => (typeof x === 'string' ? x : x && x.text) || ''

export function kindOf(text) {
  const t = String(text ?? '').trim()
  if (/^algoritmo\s+"[^"]*"$/i.test(t)) return 'alg'
  if (/^inicio$/i.test(t)) return 'ini'
  if (/^fim$/i.test(t)) return 'fim'
  if (/^escreval\s*\(\s*".*"\s*\)$/i.test(t)) return 'esc'
  return null
}

export function kindSequence(lines) {
  return lines.map((l) => kindOf(textOf(l)) || '?').join(',')
}


export function advance(stage, text) {
  const k = kindOf(text)
  if (!k) return { stage, error: 'Essa linha não é um comando desta fase. Use algoritmo, inicio, escreval(" ") ou fim.' }
  if (k === 'alg') {
    if (stage === 'before') return { stage: 'named' }
    return { stage, error: 'algoritmo aparece uma vez só, no topo do programa.' }
  }
  if (k === 'ini') {
    if (stage === 'named') return { stage: 'open' }
    if (stage === 'before') return { stage, error: 'Dê o nome do programa com algoritmo antes de inicio.' }
    return { stage, error: 'inicio aparece uma vez só.' }
  }
  if (k === 'esc') {
    if (stage === 'open') return { stage }
    if (stage === 'closed') return { stage, error: 'Depois de fim nada é executado.' }
    return { stage, error: 'Comando antes de inicio não roda. Abra a execução primeiro.' }
  }
  if (stage === 'open') return { stage: 'closed' }
  if (stage === 'closed') return { stage, error: 'O programa já foi encerrado.' }
  return { stage, error: 'fim só encerra depois de inicio.' }
}

export function stageAfter(lines) {
  let stage = 'before'
  for (const l of lines) stage = advance(stage, textOf(l)).stage
  return stage
}

export function structureErrors(lines) {
  const errors = []
  let stage = 'before'
  lines.forEach((l, i) => {
    const r = advance(stage, textOf(l))
    if (r.error) errors.push({ line: i, message: r.error })
    stage = r.stage
  })
  if (stage !== 'closed') {
    errors.push({ line: null, message: stage === 'before' ? 'Falta o nome do programa (algoritmo).' : stage === 'named' ? 'Falta inicio.' : 'Falta fim.' })
  }
  return errors
}

export function runLines(lines) {
  const source = lines.map(textOf).join('\n')
  try {
    const res = runProgram(source)
    return { output: res.output || [], errors: res.errors || [] }
  } catch (e) {
    return { output: [], errors: [{ line: null, message: String((e && e.message) || e) }] }
  }
}


export function programCheck(lines, expectOutput) {
  const structure = structureErrors(lines)
  const run = runLines(lines)
  if (structure.length) return { ok: false, reason: structure[0].message, structure, output: run.output, runErrors: run.errors }
  if (run.errors.length) return { ok: false, reason: run.errors[0].message, structure, output: run.output, runErrors: run.errors }
  const expected = expectOutput || []
  const same = run.output.length === expected.length && run.output.every((l, i) => l === expected[i])
  return { ok: same, reason: same ? null : 'A tela não mostra exatamente a saída pedida.', structure, output: run.output, runErrors: [] }
}


export function orderMisconception(submitted) {
  const kinds = submitted.map((t) => kindOf(t))
  if (kinds[0] !== 'alg') return 'alg_not_first'
  const iIni = kinds.indexOf('ini')
  if (iIni !== 1) return 'ini_second'
  const iFim = kinds.lastIndexOf('fim')
  if (iFim !== kinds.length - 1) return 'fim_last'
  const outside = kinds.some((k, i) => k === 'esc' && (i < iIni || i > iFim))
  if (outside) return 'cmd_outside'
  return 'cmd_middle'
}
