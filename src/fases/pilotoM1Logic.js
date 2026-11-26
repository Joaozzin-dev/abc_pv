

export const PILOTO_ID = 'piloto-m1-estrutura-01'

export const LINES = {
  alg: { id: 'alg', text: 'algoritmo "vitrine"', label: 'algoritmo "vitrine"' },
  ini: { id: 'ini', text: 'inicio', label: 'inicio' },
  esc: { id: 'esc', text: 'escreval("Bem-vindo à loja")', label: 'escreval("Bem-vindo à loja")' },
  fim: { id: 'fim', text: 'fim', label: 'fim' },
}

export const CORRECT_ORDER = ['alg', 'ini', 'esc', 'fim']

export const INITIAL_ORDER = ['esc', 'fim', 'ini', 'alg']

export const PART_B = {
  variant: 'B1',
  prompt: 'Qual é a função da linha inicio neste programa?',
  options: [
    { id: 'name', label: 'Nomeia o programa' },
    { id: 'start', label: 'Marca onde a execução começa' },
    { id: 'end', label: 'Encerra o programa' },
    { id: 'print', label: 'Mostra a mensagem na tela' },
  ],
  correctId: 'start',
}

export const HINTS = [
  {
    level: 1,
    text: 'Qual linha nomeia o programa, em vez de executá-lo?',
    kind: 'orientadora',
    revealsSolution: false,
  },
  {
    level: 2,
    text: 'O que marca o começo e o fim da execução?',
    kind: 'orientadora',
    revealsSolution: false,
  },
  {
    level: 3,
    text: 'Os comandos que fazem algo (como mostrar mensagem) ficam entre o começo e o fim da execução.',
    kind: 'quase_reveladora',
    revealsSolution: true,
  },
]

export function feedbackPartA(order) {
  if (!Array.isArray(order) || order.length !== 4) {
    return { ok: false, code: 'invalid', message: 'Organize as quatro linhas na ordem do programa.' }
  }
  if (arraysEqual(order, CORRECT_ORDER)) {
    return { ok: true, code: 'ok', message: null }
  }
  if (order[0] !== 'alg') {
    return {
      ok: false,
      code: 'alg_first',
      message: 'O nome do programa vem antes de abrir a execução. A linha algoritmo deve ser a primeira.',
    }
  }
  if (order[1] !== 'ini') {
    return {
      ok: false,
      code: 'ini_second',
      message: 'Depois do nome, o programa avisa onde começa: a linha inicio.',
    }
  }
  const fimIdx = order.indexOf('fim')
  const escIdx = order.indexOf('esc')
  if (fimIdx >= 0 && escIdx >= 0 && fimIdx < escIdx) {
    return {
      ok: false,
      code: 'fim_before_esc',
      message: 'fim encerra o programa. Os comandos, como escreval, ficam antes do fim.',
    }
  }
  if (order[0] === 'esc') {
    return {
      ok: false,
      code: 'esc_first',
      message: 'escreval já é um comando de ação. Antes dele, nomeie e abra o programa.',
    }
  }
  if (order[order.length - 1] !== 'fim') {
    return {
      ok: false,
      code: 'fim_last',
      message: 'A última linha fecha o programa com fim.',
    }
  }
  return {
    ok: false,
    code: 'order',
    message: 'A ordem segue o papel de cada linha na execução, não a ordem das palavras na tela.',
  }
}

export function feedbackPartB(optionId) {
  if (optionId === PART_B.correctId) {
    return { ok: true, code: 'ok', message: null }
  }
  const messages = {
    name: 'inicio não nomeia o programa — isso é papel da linha algoritmo.',
    end: 'inicio não encerra o programa — quem encerra é a linha fim.',
    print: 'inicio não mostra mensagem na tela — isso é papel de escreval.',
  }
  return {
    ok: false,
    code: optionId || 'unknown',
    message:
      messages[optionId] ||
      'inicio não nomeia, não imprime e não encerra: marca onde a execução começa.',
  }
}


export function evaluateEvidence({ orderOk, partBOk, maxHintLevelUsed = 0 }) {
  const hint3 = maxHintLevelUsed >= 3
  const autonomousOrder = orderOk && !hint3
  const recognition = autonomousOrder
  const comprehension = partBOk === true
  return {
    recognition,
    comprehension,
    autonomousOrder,
    orderAfterRevealHint: orderOk && hint3,
    consistentMasteryM1: false,
    notes: [
      !orderOk && !partBOk ? 'Sem acerto em A nem B.' : null,
      orderOk && !partBOk ? 'Ordem ok; compreensão do papel de inicio não evidenciada na Parte B.' : null,
      !orderOk && partBOk ? 'Parte B ok; ordenação da estrutura completa não evidenciada.' : null,
      autonomousOrder && partBOk ? 'Reconhecimento + compreensão neste item (sem dica 3 em A).' : null,
      orderOk && hint3 ? 'Ordem após dica quase reveladora: não contar como ordenação autônoma.' : null,
    ].filter(Boolean),
  }
}

export function moveLine(order, id, direction) {
  const next = order.slice()
  const i = next.indexOf(id)
  if (i < 0) return order
  const j = i + direction
  if (j < 0 || j >= next.length) return order
  ;[next[i], next[j]] = [next[j], next[i]]
  return next
}

export function setOrderFromSequence(ids) {
  return ids.slice()
}

function arraysEqual(a, b) {
  return a.length === b.length && a.every((x, i) => x === b[i])
}
