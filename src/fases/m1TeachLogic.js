
export const ACT_ID = 'm1-estrutura-ensinar-01'

export const TEACH_BLOCKS = [
  {
    id: 'alg',
    title: 'algoritmo "nome"',
    body: 'Dá um nome ao programa. Não executa ação na loja; só identifica o roteiro.',
  },
  {
    id: 'ini',
    title: 'inicio',
    body: 'Marca onde a execução começa. Os comandos só “acontecem” depois desta linha.',
  },
  {
    id: 'cmd',
    title: 'escreval("...")',
    body: 'Comando: mostra uma mensagem. Só roda se estiver entre inicio e fim.',
  },
  {
    id: 'fim',
    title: 'fim',
    body: 'Encerra a execução. O que fica depois de fim não faz parte do que o programa roda.',
  },
]

export const LAB_PIECES = [
  { id: 'alg', text: 'algoritmo "vitrine"' },
  { id: 'ini', text: 'inicio' },
  { id: 'esc', text: 'escreval("Bem-vindo")' },
  { id: 'fim', text: 'fim' },
]


export function simulateStructure(order) {
  const label = Object.fromEntries(LAB_PIECES.map((p) => [p.id, p.text]))
  const issues = []
  if (!order || order.length !== 4 || order.some((x) => !x)) {
    return {
      okStructure: false,
      runs: [],
      outside: [],
      issues: [{ code: 'incomplete', message: 'Complete as quatro linhas para ver o que o programa faria.' }],
    }
  }

  const idxAlg = order.indexOf('alg')
  const idxIni = order.indexOf('ini')
  const idxFim = order.indexOf('fim')
  const idxEsc = order.indexOf('esc')

  if (idxAlg !== 0) {
    issues.push({
      code: 'alg_not_first',
      message: 'O nome do programa (algoritmo) deveria ser a primeira linha — ele identifica o roteiro antes de qualquer execução.',
    })
  }
  if (idxIni < 0 || idxFim < 0) {
    issues.push({ code: 'missing_delimiters', message: 'Faltam inicio ou fim — sem delimitadores a execução não fica clara.' })
  }
  if (idxIni >= 0 && idxFim >= 0 && idxFim < idxIni) {
    issues.push({
      code: 'fim_before_inicio',
      message: 'fim aparece antes de inicio: o programa encerra antes de abrir a execução.',
    })
  }
  if (idxIni >= 0 && idxFim >= 0 && idxEsc >= 0) {
    if (idxEsc < idxIni || idxEsc > idxFim) {
      issues.push({
        code: 'cmd_outside',
        message:
          'escreval está fora do trecho entre inicio e fim — essa mensagem não faria parte da execução do programa.',
      })
    }
  }

  const runs = []
  const outside = []
  if (idxIni >= 0 && idxFim >= 0 && idxFim > idxIni) {
    for (let i = idxIni + 1; i < idxFim; i++) {
      runs.push(label[order[i]] || order[i])
    }
    for (let i = 0; i < order.length; i++) {
      if (i <= idxIni || i >= idxFim) {
        if (order[i] === 'esc') outside.push(label.esc)
      }
    }
  } else {
    if (idxEsc >= 0) outside.push(label.esc)
  }

  const okStructure =
    order[0] === 'alg' &&
    order[1] === 'ini' &&
    order[2] === 'esc' &&
    order[3] === 'fim' &&
    issues.length === 0

  if (okStructure) {
    return {
      okStructure: true,
      runs: [label.esc],
      outside: [],
      issues: [],
    }
  }

  return { okStructure: false, runs, outside, issues }
}

export const MATCH_ITEMS = [
  { id: 'name', prompt: 'Nomeia o programa', correctLine: 'alg' },
  { id: 'start', prompt: 'Abre a execução', correctLine: 'ini' },
  { id: 'action', prompt: 'Mostra mensagem na tela (comando)', correctLine: 'esc' },
  { id: 'end', prompt: 'Encerra o programa', correctLine: 'fim' },
]

export const LINE_OPTIONS = [
  { id: 'alg', label: 'algoritmo "vitrine"' },
  { id: 'ini', label: 'inicio' },
  { id: 'esc', label: 'escreval("Bem-vindo")' },
  { id: 'fim', label: 'fim' },
]

export const HINTS = [
  {
    level: 1,
    text: 'No laboratório: o que fica entre inicio e fim é o que “roda”. Mexa na ordem e observe o painel.',
    kind: 'orientadora',
    revealsSolution: false,
  },
  {
    level: 2,
    text: 'algoritmo só nomeia; inicio abre; comandos no meio; fim fecha.',
    kind: 'orientadora',
    revealsSolution: false,
  },
  {
    level: 3,
    text: 'Associação: nomeia→algoritmo; abre→inicio; mensagem→escreval; encerra→fim.',
    kind: 'quase_reveladora',
    revealsSolution: true,
  },
]

export function checkMatches(answers) {
  const wrong = []
  for (const item of MATCH_ITEMS) {
    if (answers[item.id] !== item.correctLine) wrong.push(item.id)
  }
  if (wrong.length === 0) return { ok: true, code: 'ok', message: null, wrong: [] }
  const map = {
    name: 'Nomear o programa é papel de algoritmo — não de inicio (que só abre a execução).',
    start: 'Abrir a execução é inicio. algoritmo apenas nomeia o roteiro.',
    action: 'Mostrar mensagem é o comando escreval, e ele precisa ficar entre inicio e fim.',
    end: 'Encerrar a execução é papel de fim.',
  }
  return {
    ok: false,
    code: wrong[0],
    wrong,
    message:
      wrong.length === 1
        ? map[wrong[0]]
        : 'Ainda há associações incorretas. Use o laboratório: veja o que fica “dentro” da execução.',
  }
}

export function evaluateTeach({ matchOk, maxHintLevelUsed }) {
  const reveal = maxHintLevelUsed >= 3
  return {
    recognition: matchOk && !reveal,
    comprehension: matchOk && !reveal,
    application: false,
    transfer: false,
    autonomousPartA: matchOk && !reveal,
    partAAfterRevealHint: matchOk && reveal,
    consistentMasteryM1: false,
  }
}
