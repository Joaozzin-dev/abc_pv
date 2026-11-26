
export const ACT_ID = 'm1-estrutura-transferir-01'

export const PART_A = {
  prompt:
    'No caixa da loja, o programa da senha ficou assim:\n\n' +
    '1. inicio\n' +
    '2. algoritmo "fila_caixa"\n' +
    '3. escreval("Aguarde a senha")\n' +
    '4. fim\n\n' +
    'Qual é o principal problema de estrutura?',
  options: [
    { id: 'ok', label: 'Nenhum: a ordem está correta para qualquer programa.' },
    { id: 'name_not_first', label: 'O nome do programa (algoritmo) não está na primeira linha.' },
    { id: 'no_fim', label: 'Falta a linha fim.' },
    { id: 'no_cmd', label: 'Não há nenhum comando entre inicio e fim.' },
  ],
  correctId: 'name_not_first',
}

export const PART_B = {
  prompt:
    'Se o caixa rodar o programa com inicio antes de algoritmo, o que falha na estrutura (mesmo que a mensagem pareça “no meio”)?',
  options: [
    { id: 'ok', label: 'O programa não começa pelo nome: algoritmo deveria vir antes de abrir a execução.' },
    { id: 'ini_first', label: 'Nada: inicio pode nomear o programa no caixa.' },
    { id: 'fim_early', label: 'Só falha se faltar escreval; a ordem de algoritmo e inicio é livre.' },
  ],
  correctId: 'ok',
}

export const HINTS = [
  { level: 1, text: 'O que deve vir antes de abrir a execução?', kind: 'orientadora', revealsSolution: false },
  { level: 2, text: 'algoritmo nomeia; inicio abre; comandos no meio; fim fecha — em qualquer contexto da loja.', kind: 'orientadora', revealsSolution: false },
  { level: 3, text: 'Na montagem do caixa, inicio veio antes de algoritmo — o nome não está primeiro.', kind: 'quase_reveladora', revealsSolution: true },
]

export function feedbackA(id) {
  if (id === PART_A.correctId) return { ok: true, code: 'ok', message: null }
  const map = {
    ok: 'A ordem importa em qualquer contexto: o nome do programa vem antes de inicio.',
    no_fim: 'A linha fim está presente; o problema é a posição de algoritmo.',
    no_cmd: 'Há escreval entre inicio e fim; o problema é outra linha fora de lugar.',
  }
  return { ok: false, code: id || 'unknown', message: map[id] || 'Revise qual linha deveria ser a primeira.' }
}

export function feedbackB(id) {
  if (id === PART_B.correctId) return { ok: true, code: 'ok', message: null }
  const map = {
    ini_first: 'inicio não nomeia o programa — isso é papel de algoritmo, em qualquer setor da loja.',
    fim_early: 'A ordem entre algoritmo e inicio não é livre: sem nomear antes, a estrutura fica inválida.',
  }
  return { ok: false, code: id || 'unknown', message: map[id] || 'Pense no que deve vir antes de abrir a execução.' }
}

export function evaluateTransfer({ aOk, bOk, maxHintLevelUsed }) {
  const reveal = maxHintLevelUsed >= 3
  return {
    recognition: bOk && !reveal,
    comprehension: aOk && !reveal,
    transfer: aOk && bOk && !reveal,
    autonomousPartA: aOk && !reveal,
    partAAfterRevealHint: aOk && reveal,
    consistentMasteryM1: false,
  }
}
