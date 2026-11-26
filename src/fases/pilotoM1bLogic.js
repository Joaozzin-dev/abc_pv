

export const PILOTO_ID = 'piloto-m1-estrutura-02'

export const PROGRAM_LINES = {
  alg: 'algoritmo "vitrine"',
  ini: 'inicio',
  esc: 'escreval("Bem-vindo à loja")',
  fim: 'fim',
}

export const BROKEN_ORDER = ['alg', 'ini', 'fim', 'esc']

export const CORRECT_ORDER = ['alg', 'ini', 'esc', 'fim']

export const PART_A = {
  prompt:
    'Tonho montou o programa assim:\n\n' +
    '1. algoritmo "vitrine"\n' +
    '2. inicio\n' +
    '3. fim\n' +
    '4. escreval("Bem-vindo à loja")\n\n' +
    'O que deixa de fazer sentido nesta estrutura?',
  options: [
    {
      id: 'order_irrelevant',
      label: 'Nada: a ordem das linhas não importa neste programa.',
    },
    {
      id: 'fim_before_cmd',
      label: 'O comando que mostra a mensagem ficou depois do fim, fora da execução.',
    },
    {
      id: 'no_name',
      label: 'O programa ficou sem nome porque inicio veio depois de algoritmo.',
    },
    {
      id: 'ini_useless',
      label: 'A linha inicio se tornou desnecessária.',
    },
  ],
  correctId: 'fim_before_cmd',
}

export const PART_B = {
  prompt: 'Qual destas ordens coloca o comando de mensagem entre o início e o fim da execução?',
  options: [
    {
      id: 'ok',
      order: ['alg', 'ini', 'esc', 'fim'],
      label: 'algoritmo → inicio → escreval(...) → fim',
    },
    {
      id: 'fim_mid',
      order: ['alg', 'ini', 'fim', 'esc'],
      label: 'algoritmo → inicio → fim → escreval(...)',
    },
    {
      id: 'esc_first',
      order: ['esc', 'alg', 'ini', 'fim'],
      label: 'escreval(...) → algoritmo → inicio → fim',
    },
  ],
  correctId: 'ok',
}

export const HINTS = [
  {
    level: 1,
    text: 'Pense no que a linha fim significa: ela encerra a execução do programa.',
    kind: 'orientadora',
    revealsSolution: false,
  },
  {
    level: 2,
    text: 'Os comandos que fazem algo (mostrar mensagem, ler dados) precisam aparecer depois de inicio e antes de fim.',
    kind: 'orientadora',
    revealsSolution: false,
  },
  {
    level: 3,
    text: 'Na montagem do Tonho, escreval ficou na linha 4 e fim na linha 3 — o comando ficou depois do encerramento.',
    kind: 'quase_reveladora',
    revealsSolution: true,
  },
]

export function feedbackPartA(optionId) {
  if (optionId === PART_A.correctId) {
    return { ok: true, code: 'ok', message: null }
  }
  const messages = {
    order_irrelevant:
      'A ordem importa: fim encerra a execução. O que vem depois dele não faz parte do bloco entre inicio e fim.',
    no_name:
      'O nome do programa continua na linha algoritmo. O problema aqui não é a falta de nome.',
    ini_useless:
      'inicio continua necessário: marca onde a execução começa. O problema é a posição de fim em relação a escreval.',
  }
  return {
    ok: false,
    code: optionId || 'unknown',
    message:
      messages[optionId] ||
      'Revise o papel de fim: os comandos devem ficar entre inicio e fim.',
  }
}

export function feedbackPartB(optionId) {
  if (optionId === PART_B.correctId) {
    return { ok: true, code: 'ok', message: null }
  }
  const messages = {
    fim_mid:
      'Nesta ordem, fim ainda vem antes de escreval — o comando continua depois do encerramento.',
    esc_first:
      'Começar com escreval coloca um comando antes de nomear e abrir o programa. A estrutura completa precisa de algoritmo e inicio antes dos comandos.',
  }
  return {
    ok: false,
    code: optionId || 'unknown',
    message:
      messages[optionId] ||
      'A sequência correta mantém os comandos entre inicio e fim.',
  }
}


export function evaluateEvidence({ partAOk, partBOk, maxHintLevelUsed = 0 }) {
  const hint3 = maxHintLevelUsed >= 3
  const autonomousComprehensionA = partAOk && !hint3
  return {
    recognition: partBOk === true,
    comprehension: autonomousComprehensionA || (partAOk && partBOk),
    autonomousPartA: autonomousComprehensionA,
    partAAfterRevealHint: partAOk && hint3,
    consistentMasteryM1: false,
    notes: [
      partAOk && partBOk && !hint3
        ? 'Compreensão do papel de fim + reconhecimento da ordem correta neste item.'
        : null,
      partAOk && hint3
        ? 'Parte A após dica quase reveladora: não contar como compreensão autônoma da Parte A.'
        : null,
      partAOk && !partBOk
        ? 'Identificou o problema; ainda não evidenciou a ordem corrigida.'
        : null,
      !partAOk && partBOk
        ? 'Escolheu ordem correta; diagnóstico do erro do Tonho não evidenciado na Parte A.'
        : null,
    ].filter(Boolean),
  }
}
