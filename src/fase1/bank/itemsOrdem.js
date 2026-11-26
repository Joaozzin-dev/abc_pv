
export const ORDER_ITEMS = [
  {
    id: 'f1-order-saida',
    objectiveId: 'obj-m1-structure-order',
    conceptIds: ['concept-program-structure', 'concept-commands-between'],
    difficulty: 2,
    type: 'order',
    characterId: 'tonho',
    scene: 'No portão do ônibus, o monitor lê o aviso de chegada e depois o de descida. A ordem das linhas é a ordem do aviso.',
    title: 'Aviso do portão',
    prompt: 'Ordene as linhas para que a tela mostre primeiro "Cheguei" e depois "Pode sentar".',
    explain: 'Um programa roda de cima para baixo. Dois comandos de mostrar aparecem na tela na mesma ordem em que estão entre inicio e fim.',
    example: 'algoritmo "portao"\ninicio\nescreval("Olá")\nescreval("Tchau")\nfim',
    lines: [
      { id: 'alg', text: 'algoritmo "saida"' },
      { id: 'ini', text: 'inicio' },
      { id: 'e1', text: 'escreval("Cheguei")' },
      { id: 'e2', text: 'escreval("Pode sentar")' },
      { id: 'fim', text: 'fim' },
    ],
    correctOrder: ['alg', 'ini', 'e1', 'e2', 'fim'],
    initialOrder: ['e2', 'fim', 'e1', 'alg', 'ini'],
    hints: [
      { level: 1, text: 'Qual mensagem deve sair primeiro? Ela vem antes na lista.', reveals: false },
      { level: 2, text: 'Os comandos de mostrar ficam entre inicio e fim.', reveals: false },
      { level: 3, text: 'Ordem: algoritmo, inicio, "Cheguei", "Pode sentar", fim.', reveals: true },
    ],
    feedback: {
      ok: 'Isso. A tela mostra as mensagens na ordem em que os comandos são lidos.',
      wrong: 'Confira o que aparece primeiro na tela e qual linha roda antes.',
      why: 'Cada comando roda na sua vez, de cima para baixo.',
      errors: {},
      lines: {},
    },
    evidenceOnSuccess: { claimedLevel: 'comprehension' },
  },
]
