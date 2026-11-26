
export const ACT_ID = 'm1-estrutura-construir-01'

export const PART_A = {
  prompt:
    'O programa do placar da loja está incompleto. Falta uma linha para a estrutura ficar válida. Qual peça completa o programa?\n\n' +
    'algoritmo "placar"\n' +
    'inicio\n' +
    'escreval("Loja aberta")\n' +
    '???',
  options: [
    { id: 'fim', label: 'fim' },
    { id: 'alg', label: 'algoritmo "outro"' },
    { id: 'ini', label: 'inicio' },
    { id: 'esc', label: 'escreval("outra mensagem")' },
  ],
  correctId: 'fim',
}

export const PART_B = {
  prompt:
    'Agora o placar ficou assim:\n\n' +
    'algoritmo "placar"\n' +
    'inicio\n' +
    'fim\n' +
    'escreval("Loja aberta")\n\n' +
    'O que está estruturalmente errado e como corrigir?',
  options: [
    {
      id: 'cmd_after_fim',
      label: 'escreval ficou depois de fim — mover o comando para entre inicio e fim.',
    },
    {
      id: 'need_second_ini',
      label: 'Falta outro inicio depois de fim.',
    },
    {
      id: 'alg_wrong',
      label: 'O nome algoritmo "placar" está no lugar errado.',
    },
  ],
  correctId: 'cmd_after_fim',
}

export const HINTS = [
  {
    level: 1,
    text: 'Todo programa precisa abrir e fechar a execução. O que falta no final da Parte A?',
    kind: 'orientadora',
    revealsSolution: false,
  },
  {
    level: 2,
    text: 'Comandos só “contam” entre inicio e fim. Depois de fim, a mensagem fica de fora.',
    kind: 'orientadora',
    revealsSolution: false,
  },
  {
    level: 3,
    text: 'Parte A: complete com fim. Parte B: escreval deve subir para entre inicio e fim.',
    kind: 'quase_reveladora',
    revealsSolution: true,
  },
]

export function feedbackA(id) {
  if (id === PART_A.correctId) {
    return {
      ok: true,
      code: 'ok',
      message: 'Sim: fim encerra a execução. Sem ele, o programa não tem fechamento estrutural.',
    }
  }
  const map = {
    alg: 'Já existe algoritmo "placar" no topo. Outro algoritmo não fecha a execução.',
    ini: 'inicio já está presente. Falta o encerramento.',
    esc: 'Outro escreval seria mais um comando — ainda faltaria fechar com fim.',
  }
  return {
    ok: false,
    code: id || 'unknown',
    message: map[id] || 'Pense no que fecha o bloco iniciado por inicio.',
  }
}

export function feedbackB(id) {
  if (id === PART_B.correctId) {
    return {
      ok: true,
      code: 'ok',
      message:
        'Correto: depois de fim o escreval fica fora da execução. A correção é reposicionar o comando entre inicio e fim.',
    }
  }
  const map = {
    need_second_ini: 'Não se resolve com outro inicio. O problema é o comando após o encerramento.',
    alg_wrong: 'O nome do programa está no lugar certo; o problema é a posição de escreval em relação a fim.',
  }
  return {
    ok: false,
    code: id || 'unknown',
    message: map[id] || 'Compare a posição de escreval com a de fim.',
  }
}

export function evaluateBuild({ aOk, bOk, maxHintLevelUsed }) {
  const reveal = maxHintLevelUsed >= 3
  return {
    recognition: aOk && !reveal,
    comprehension: bOk && !reveal,
    application: aOk && bOk && !reveal,
    transfer: false,
    autonomousPartA: aOk && !reveal,
    partAAfterRevealHint: aOk && reveal,
    consistentMasteryM1: false,
  }
}
