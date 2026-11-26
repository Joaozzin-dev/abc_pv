


const LINK_DEMO = {
  id: 'tut-link-demo',
  type: 'connect_order',
  lines: [
    { id: 'ini', text: 'inicio' },
    { id: 'fim', text: 'fim' },
  ],
  correctOrder: ['ini', 'fim'],
  initialOrder: ['fim', 'ini'],
}

const LINK_PRACTICE = {
  id: 'tut-link-practice',
  type: 'connect_order',
  lines: [
    { id: 'alg', text: 'algoritmo "treino"' },
    { id: 'ini', text: 'inicio' },
    { id: 'fim', text: 'fim' },
  ],
  correctOrder: ['alg', 'ini', 'fim'],
  initialOrder: ['fim', 'alg', 'ini'],
}

const MATCH_PRACTICE = {
  id: 'tut-match',
  type: 'teach_match',
  options: [
    { id: 'alg', label: 'algoritmo "treino"' },
    { id: 'ini', label: 'inicio' },
  ],
  matches: [
    { id: 'name', prompt: 'Nomeia o programa', correct: 'alg' },
    { id: 'start', prompt: 'Abre a execução', correct: 'ini' },
  ],
}

const ORDER_PRACTICE = {
  id: 'tut-order',
  type: 'order',
  lines: [
    { id: 'alg', text: 'algoritmo "treino"' },
    { id: 'ini', text: 'inicio' },
    { id: 'fim', text: 'fim' },
  ],
  correctOrder: ['alg', 'ini', 'fim'],
  initialOrder: ['fim', 'ini', 'alg'],
}

const PREDICT_DEMO = {
  id: 'tut-predict-demo',
  type: 'predict',
  program: [
    { id: 'alg', text: 'algoritmo "demo"' },
    { id: 'ini', text: 'inicio' },
    { id: 'esc', text: 'escreval("oi")' },
    { id: 'fim', text: 'fim' },
  ],
  options: [
    { id: 'a', label: 'A tela mostra: oi', output: ['oi'] },
    { id: 'b', label: 'A tela fica vazia', output: [] },
  ],
  correctId: 'a',
}

const PREDICT_PRACTICE = {
  id: 'tut-predict-practice',
  type: 'predict',
  program: [
    { id: 'alg', text: 'algoritmo "treino"' },
    { id: 'ini', text: 'inicio' },
    { id: 'esc1', text: 'escreval("A")' },
    { id: 'esc2', text: 'escreval("B")' },
    { id: 'fim', text: 'fim' },
  ],
  options: [
    { id: 'a', label: 'A, depois B', output: ['A', 'B'] },
    { id: 'b', label: 'B, depois A', output: ['B', 'A'] },
  ],
  correctId: 'a',
}

const MODIFY_PRACTICE = {
  id: 'tut-modify-practice',
  type: 'modify',
  program: [
    { id: 'alg', text: 'algoritmo "treino"' },
    { id: 'ini', text: 'inicio' },
    { id: 'l3', text: 'escreval("oi")' },
    { id: 'fim', text: 'fim' },
  ],
  expectOutput: ['tchau'],
  slotId: 'l3',
  options: [
    { id: 'm1', label: 'escreval("tchau")', text: 'escreval("tchau")' },
    { id: 'm2', label: 'escreval("oi")', text: 'escreval("oi")' },
  ],
  correctId: 'm1',
}

const DEBUG_PRACTICE = {
  id: 'tut-debug-practice',
  type: 'debug',
  program: [
    { id: 'alg', text: 'algoritmo "treino"' },
    { id: 'ini', text: 'inicio' },
    { id: 'l2', text: 'escreval("Ola")' },
    { id: 'fim', text: 'fim' },
  ],
  expectOutput: ['Olá'],
  bugLineId: 'l2',
  options: [
    { id: 'a', label: 'escreval("Olá")', text: 'escreval("Olá")' },
    { id: 'b', label: 'escreval("Oi")', text: 'escreval("Oi")' },
  ],
  correctFixId: 'a',
}

const BUILD_PRACTICE = {
  id: 'tut-build-practice',
  type: 'build',
  pool: [
    { id: 'p1', text: 'inicio' },
    { id: 'p2', text: 'algoritmo "treino"' },
    { id: 'p3', text: 'escreval("Pronto")' },
    { id: 'p4', text: 'fim' },
    { id: 'p5', text: 'escreval(Pronto)' },
  ],
  solution: ['p2', 'p1', 'p3', 'p4'],
  expectOutput: ['Pronto'],
}

const MC_PRACTICE = {
  id: 'tut-mc',
  type: 'mc',
  options: [
    { id: 'a', label: 'Marca o começo da execução' },
    { id: 'b', label: 'Dá nome ao programa' },
  ],
  correctId: 'a',
}

const WRITE_PRACTICE = {
  id: 'tut-write-practice',
  type: 'write',
  template: [[{ t: 'algoritmo "treino"' }], [{ t: 'inicio' }], [{ w: true }], [{ t: 'fim' }]],
  expectText: 'Treino concluído',
}

const FILL_DEMO = {
  id: 'tut-fill-demo',
  type: 'fill',
  template: [[{ t: 'algoritmo "demo"' }], [{ b: 'b1' }]],
  blanks: [{ id: 'b1', answer: 'ini' }],
  options: [
    { id: 'ini', label: 'inicio' },
    { id: 'fim', label: 'fim' },
  ],
}

const FILL_PRACTICE = {
  id: 'tut-fill-practice',
  type: 'fill',
  template: [[{ t: 'algoritmo "treino"' }], [{ b: 'b1' }], [{ t: '   escreval("oi")' }], [{ b: 'b2' }]],
  blanks: [
    { id: 'b1', answer: 'ini' },
    { id: 'b2', answer: 'fim' },
  ],
  options: [
    { id: 'ini', label: 'inicio' },
    { id: 'fim', label: 'fim' },
  ],
  feedback: {
    picks: {
      b1: { fim: 'fim vem no final, não no começo.' },
      b2: { ini: 'inicio abre a execução, não a encerra.' },
    },
  },
}

const INVESTIGATE_DEMO = {
  id: 'tut-investigate-demo',
  type: 'investigate',
  lines: [
    { id: 'a', text: 'algoritmo "demo"' },
    { id: 'b', text: '   escreval("oi")' },
    { id: 'c', text: 'inicio' },
  ],
  culpritId: 'b',
  feedback: { lines: { a: 'algoritmo só dá nome. Não é a causa.' } },
}

const INVESTIGATE_PRACTICE = {
  id: 'tut-investigate-practice',
  type: 'investigate',
  lines: [
    { id: 'a', text: 'algoritmo "treino"' },
    { id: 'b', text: 'inicio' },
    { id: 'c', text: 'fim' },
    { id: 'd', text: '   escreval("depois")' },
  ],
  culpritId: 'd',
  feedback: { lines: { c: 'fim está certo: ele encerra o programa.' } },
}


export const TUTORIALS = {
  intro: {
    id: 'intro',
    title: 'Como jogar a Fase 1',
    steps: [
      { kind: 'say', characterId: 'tonho', outcome: 'intro', title: 'Seu objetivo', body: 'Montar a estrutura mínima de um programa: nome, abertura, comandos e fechamento.' },
      { kind: 'say', characterId: 'catia', outcome: 'explain', title: 'Como responder', body: 'Cada atividade tem explicação, exemplo e a sua vez. Você sempre pode rever um tutorial pelo botão Ajuda.' },
      { kind: 'say', characterId: 'marcos', outcome: 'hint', title: 'Dicas', body: 'As dicas vêm em etapas. A primeira orienta; a última pode quase revelar. Acerto depois da última não conta como domínio.' },
      { kind: 'say', characterId: 'sarue', outcome: 'ask', title: 'Estrelas não são domínio', body: 'As estrelas medem o seu esforço nesta sessão. Domínio aparece aos poucos, com acertos sem ajuda ao longo do tempo.' },
    ],
  },

  connect_order: {
    id: 'connect_order',
    title: 'Ligar as peças',
    steps: [
      { kind: 'say', characterId: 'tonho', outcome: 'tutorial_intro', title: 'Como ligar', body: 'Vamos aprender a ligar as peças. Você toca numa peça e depois na próxima, na ordem em que o programa é lido.' },
      {
        kind: 'demo',
        sandbox: LINK_DEMO,
        caption: 'Veja: a primeira peça liga-se ao começo, e a linha aparece entre elas.',
        script: [
          { delay: 700, action: { type: 'tap', id: 'ini' } },
          { delay: 1100, action: { type: 'tap', id: 'fim' } },
        ],
      },
      {
        kind: 'practice',
        sandbox: LINK_PRACTICE,
        caption: 'Agora é com você. Ligue as três peças na ordem de leitura. Errar aqui é só treino.',
        failHint: 'Dica: o que o programa lê primeiro?',
      },
      { kind: 'say', characterId: 'catia', outcome: 'tutorial_ok', title: 'Pronto', body: 'Você entendeu a mecânica. Na atividade real, cada ligação errada aparece na hora, e você pode desfazer.' },
    ],
  },

  teach_match: {
    id: 'teach_match',
    title: 'Associar',
    steps: [
      { kind: 'say', characterId: 'catia', outcome: 'tutorial_intro', title: 'Associar', body: 'Para cada frase, escolha o elemento certo. Toque numa opção, depois a próxima frase.' },
      {
        kind: 'practice',
        sandbox: MATCH_PRACTICE,
        caption: 'Associe as duas frases ao elemento certo.',
        failHint: 'Pense no que cada peça faz.',
      },
      { kind: 'say', characterId: 'catia', outcome: 'tutorial_ok', title: 'Pronto', body: 'Ótimo. Nas associações, cada escolha vale para uma frase só.' },
    ],
  },

  order: {
    id: 'order',
    title: 'Ordenar com botões',
    steps: [
      { kind: 'say', characterId: 'marcos', outcome: 'tutorial_intro', title: 'Ordenar', body: 'Use ↑ e ↓ para mover cada peça até a posição certa. A ordem é da primeira à última linha.' },
      {
        kind: 'practice',
        sandbox: ORDER_PRACTICE,
        caption: 'Monte a ordem do programa e toque em Verificar.',
        failHint: 'Comece pelo nome do programa.',
      },
      { kind: 'say', characterId: 'marcos', outcome: 'tutorial_ok', title: 'Pronto', body: 'Mecanismo entendido.' },
    ],
  },

  fill: {
    id: 'fill',
    title: 'Completar lacunas',
    steps: [
      { kind: 'say', characterId: 'marcos', outcome: 'tutorial_intro', title: 'Lacunas', body: 'Toque numa lacuna vazia e depois numa peça. Se a peça não encaixa, ela não entra e você tenta outra.' },
      {
        kind: 'demo',
        sandbox: FILL_DEMO,
        caption: 'Veja: a primeira peça testada não encaixa. A segunda encaixa, porque abre a execução.',
        script: [
          { delay: 700, action: { type: 'select_blank', blank: 'b1' } },
          { delay: 1100, action: { type: 'pick', id: 'fim' } },
          { delay: 1100, action: { type: 'pick', id: 'ini' } },
        ],
      },
      {
        kind: 'practice',
        sandbox: FILL_PRACTICE,
        caption: 'Agora é com você. Preencha as duas lacunas. Errar aqui é só treino.',
        failHint: 'Dica: qual linha abre a execução? E qual encerra?',
      },
      { kind: 'say', characterId: 'marcos', outcome: 'tutorial_ok', title: 'Pronto', body: 'Mecanismo entendido. Na atividade, o motivo do erro aparece junto da peça.' },
    ],
  },

  investigate: {
    id: 'investigate',
    title: 'Investigar uma linha',
    steps: [
      { kind: 'say', characterId: 'catia', outcome: 'tutorial_intro', title: 'Investigar', body: 'Toque na linha que causa o problema. Tocar numa linha certa só mostra por que ela está certa.' },
      {
        kind: 'demo',
        sandbox: INVESTIGATE_DEMO,
        caption: 'Veja: a primeira linha não causa o problema. A segunda está antes de inicio, então nunca roda.',
        script: [
          { delay: 700, action: { type: 'tap', id: 'a' } },
          { delay: 1100, action: { type: 'tap', id: 'b' } },
        ],
      },
      {
        kind: 'practice',
        sandbox: INVESTIGATE_PRACTICE,
        caption: 'Agora é com você. Qual linha está fora do lugar?',
        failHint: 'Pergunte: esta linha roda? Ela está entre inicio e fim?',
      },
      { kind: 'say', characterId: 'catia', outcome: 'tutorial_ok', title: 'Pronto', body: 'Você sabe onde procurar. Na atividade, cada linha tocada recebe um motivo.' },
    ],
  },

  write: {
    id: 'write',
    title: 'Escrever o comando',
    steps: [
      { kind: 'say', characterId: 'sarue', outcome: 'tutorial_intro', title: 'Escrever', body: 'Digite a linha no espaço marcado. A mensagem vai entre aspas, dentro de escreval( ).' },
      {
        kind: 'practice',
        sandbox: WRITE_PRACTICE,
        caption: 'Escreva uma linha que mostre a mensagem "Treino concluído" entre inicio e fim.',
        failHint: 'Use escreval("...") e confira o texto da mensagem.',
      },
      { kind: 'say', characterId: 'sarue', outcome: 'tutorial_ok', title: 'Pronto', body: 'Pode ir. Na atividade, o motivo do erro aparece logo abaixo do campo.' },
    ],
  },

  predict: {
    id: 'predict',
    title: 'Prever a saída',
    steps: [
      { kind: 'say', characterId: 'catia', outcome: 'tutorial_intro', title: 'Prever', body: 'Antes de rodar, pense: o que aparece na tela? Escolha a saída e depois a aula roda o programa de verdade.' },
      {
        kind: 'demo',
        sandbox: PREDICT_DEMO,
        caption: 'Escolhi a saída. A execução real confirma: o escreval mostra oi.',
        script: [{ delay: 800, action: { type: 'select', id: 'a' } }],
      },
      {
        kind: 'practice',
        sandbox: PREDICT_PRACTICE,
        caption: 'Agora é com você. Qual é a saída, na ordem em que aparece?',
        failHint: 'Leia as linhas de cima para baixo: qual mensagem sai primeiro?',
      },
      { kind: 'say', characterId: 'marcos', outcome: 'tutorial_ok', title: 'Pronto', body: 'Na atividade, a execução real aparece depois da sua escolha, para comparar.' },
    ],
  },

  modify: {
    id: 'modify',
    title: 'Modificar uma linha',
    steps: [
      { kind: 'say', characterId: 'tonho', outcome: 'tutorial_intro', title: 'Modificar', body: 'O programa já roda. Você só troca a linha destacada para obter a saída pedida.' },
      {
        kind: 'practice',
        sandbox: MODIFY_PRACTICE,
        caption: 'Troque a linha destacada para que a tela mostre "tchau".',
        failHint: 'A linha destacada é a única que pode mudar. Qual texto a tela precisa mostrar?',
      },
      { kind: 'say', characterId: 'tonho', outcome: 'tutorial_ok', title: 'Pronto', body: 'Na atividade, a saída do programa modificado é conferida pelo interpretador.' },
    ],
  },

  debug: {
    id: 'debug',
    title: 'Depurar um programa',
    steps: [
      { kind: 'say', characterId: 'catia', outcome: 'tutorial_intro', title: 'Depurar', body: 'Um programa pode rodar sem erro e ainda mostrar a coisa errada. Ache a linha que causa o problema e depois escolha a correção.' },
      {
        kind: 'practice',
        sandbox: DEBUG_PRACTICE,
        caption: 'A saída está errada. Toque na linha que escreve o texto errado, depois escolha a correção.',
        failHint: 'Compare a saída atual com a esperada. Qual linha escreve o texto diferente?',
      },
      { kind: 'say', characterId: 'catia', outcome: 'tutorial_ok', title: 'Pronto', body: 'Na atividade, cada linha tocada recebe um motivo, e a correção é conferida pela saída.' },
    ],
  },

  build: {
    id: 'build',
    title: 'Montar o programa',
    steps: [
      { kind: 'say', characterId: 'marcos', outcome: 'tutorial_intro', title: 'Montar', body: 'Toque nas peças na ordem em que o computador lê. Peça que não cabe no ponto atual é recusada, com o motivo.' },
      {
        kind: 'practice',
        sandbox: BUILD_PRACTICE,
        caption: 'Monte um programa que mostre "Pronto". Nem todas as peças são usadas.',
        failHint: 'Comece pelo nome do programa, depois abra com inicio. Feche com fim.',
      },
      { kind: 'say', characterId: 'marcos', outcome: 'tutorial_ok', title: 'Pronto', body: 'Pode ir. Na atividade, o programa montado roda no interpretador antes de contar como acerto.' },
    ],
  },

  mc: {
    id: 'mc',
    title: 'Escolher uma opção',
    steps: [
      { kind: 'say', characterId: 'sarue', outcome: 'tutorial_intro', title: 'Escolher', body: 'Toque na opção que você acha certa e depois em Verificar.' },
      { kind: 'practice', sandbox: MC_PRACTICE, caption: 'Experimente escolher uma opção.' },
      { kind: 'say', characterId: 'sarue', outcome: 'tutorial_ok', title: 'Pronto', body: 'Pode ir.' },
    ],
  },
}

export function tutorialIdForType(type) {
  return TUTORIALS[type] ? type : null
}
