
export const ACT_ID = 'm1-estrutura-aplicar-01'

export const SLOTS = [
  { id: 's0', label: '1ª linha' },
  { id: 's1', label: '2ª linha' },
  { id: 's2', label: '3ª linha' },
  { id: 's3', label: '4ª linha' },
]

export const PIECES = [
  { id: 'alg', text: 'algoritmo "estoque"' },
  { id: 'ini', text: 'inicio' },
  { id: 'esc', text: 'escreval("Contagem de caixas")' },
  { id: 'fim', text: 'fim' },
]

export const CORRECT = ['alg', 'ini', 'esc', 'fim']

export const HINTS = [
  { level: 1, text: 'A primeira linha nomeia o programa.', kind: 'orientadora', revealsSolution: false },
  { level: 2, text: 'Depois do nome, abra a execução; os comandos ficam no meio; fim encerra.', kind: 'orientadora', revealsSolution: false },
  { level: 3, text: 'Ordem: algoritmo "estoque" → inicio → escreval(...) → fim.', kind: 'quase_reveladora', revealsSolution: true },
]

export function checkBuild(slots) {
  if (!slots || slots.length !== 4 || slots.some((x) => !x)) {
    return { ok: false, code: 'incomplete', message: 'Preencha as quatro linhas do programa.' }
  }
  if (slots[0] !== 'alg') {
    return { ok: false, code: 'alg_first', message: 'A primeira linha deve ser algoritmo "estoque": ela só nomeia o programa, ainda não executa a contagem.' }
  }
  if (slots[1] !== 'ini') {
    return { ok: false, code: 'ini_second', message: 'Após o nome, use inicio para abrir a execução.' }
  }
  if (slots[3] !== 'fim') {
    return { ok: false, code: 'fim_last', message: 'A última linha deve ser fim.' }
  }
  if (slots[2] !== 'esc') {
    return { ok: false, code: 'cmd_middle', message: 'O comando escreval fica entre inicio e fim.' }
  }
  return { ok: true, code: 'ok', message: null }
}

export function evaluateBuild({ ok, maxHintLevelUsed }) {
  const reveal = maxHintLevelUsed >= 3
  return {
    recognition: ok && !reveal,
    comprehension: ok && !reveal,
    application: ok && !reveal,
    autonomousOrder: ok && !reveal,
    orderAfterRevealHint: ok && reveal,
    consistentMasteryM1: false,
  }
}
