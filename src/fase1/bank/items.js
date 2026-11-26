import { PRIMM_ITEMS } from './itemsPrimm.js'
import { REMEDY_ITEMS } from './itemsRemedy.js'
import { ORDER_ITEMS } from './itemsOrdem.js'


const BASE_ITEMS = [
  {
    id: 'f1-teach-structure',
    objectiveId: 'obj-m1-structure-roles',
    conceptIds: ['concept-program-structure', 'concept-inicio-role', 'concept-fim-role'],
    difficulty: 1,
    type: 'teach_match',
    characterId: 'catia',
    scene: 'Cada função tem seu lugar. Antes de montar qualquer programa, separe quem nomeia, quem abre e quem mostra.',
    title: 'As peças de um programa',
    prompt: 'Na loja, todo programa em Portugol tem casca e miolo. Associe cada função à linha certa.',
    teachCards: [
      { title: 'algoritmo "nome"', body: 'Só nomeia o roteiro. Não executa a mensagem da vitrine.' },
      { title: 'inicio', body: 'Abre a execução. Comandos só fazem sentido depois desta linha.' },
      { title: 'escreval("...")', body: 'Comando: mostra texto. Fica entre inicio e fim.' },
      { title: 'fim', body: 'Encerra a execução. O que vem depois não roda.' },
    ],
    matches: [
      { id: 'name', prompt: 'Nomeia o programa', correct: 'alg' },
      { id: 'start', prompt: 'Abre a execução', correct: 'ini' },
      { id: 'cmd', prompt: 'Mostra mensagem', correct: 'esc' },
      { id: 'end', prompt: 'Encerra o programa', correct: 'fim' },
    ],
    options: [
      { id: 'alg', label: 'algoritmo "vitrine"' },
      { id: 'ini', label: 'inicio' },
      { id: 'esc', label: 'escreval("Bem-vindo")' },
      { id: 'fim', label: 'fim' },
    ],
    hints: [
      { level: 1, text: 'Nomear não é executar.', reveals: false },
      { level: 2, text: 'Comandos ficam no miolo, entre inicio e fim.', reveals: false },
      { level: 3, text: 'nome→algoritmo; abre→inicio; mensagem→escreval; fecha→fim.', reveals: true },
    ],
    feedback: {
      ok: 'Você ligou cada função à linha certa. Isso é a base da estrutura.',
      errors: {
        name: 'Nomear é papel de algoritmo, não de inicio.',
        start: 'Abrir a execução é inicio.',
        cmd: 'Mostrar mensagem é escreval, no miolo.',
        end: 'Encerrar é fim.',
      },
    },
    evidenceOnSuccess: { claimedLevel: 'comprehension' },
  },
  {
    id: 'f1-order-vitrine',
    objectiveId: 'obj-m1-structure-order',
    conceptIds: ['concept-program-structure'],
    difficulty: 1,
    type: 'connect_order',
    characterId: 'tonho',
    scene: 'A vitrine da loja tá embaralhada e o cliente já tá na porta! Põe as linhas em ordem de leitura, do nome até o fim.',
    title: 'A vitrine bagunçada',
    prompt:
      'As peças do programa da vitrine estão soltas. Ligue cada uma na ordem em que o programa é lido, de cima para baixo.',
    explain:
      'Todo programa é lido de cima para baixo. Primeiro vem o nome do roteiro, depois a abertura da execução, os comandos e, por último, o fechamento.',
    example: 'algoritmo "exemplo"\ninicio\nfim',
    lines: [
      { id: 'alg', text: 'algoritmo "vitrine"' },
      { id: 'ini', text: 'inicio' },
      { id: 'esc', text: 'escreval("Bem-vindo à loja")' },
      { id: 'fim', text: 'fim' },
    ],
    correctOrder: ['alg', 'ini', 'esc', 'fim'],
    initialOrder: ['esc', 'fim', 'alg', 'ini'],
    hints: [
      { level: 1, text: 'Comece pelo nome do programa.', reveals: false },
      { level: 2, text: 'Depois abra a execução; comandos no meio; fim por último.', reveals: false },
      { level: 3, text: 'algoritmo → inicio → escreval → fim.', reveals: true },
    ],
    feedback: {
      ok: 'Ordem certa: nome, abertura, comando, fechamento.',
      wrong: 'Ainda não. Nem toda peça está no lugar.',
      why: 'Nada executa antes de inicio, e o que vem depois de fim não conta.',
    },
    evidenceOnSuccess: { claimedLevel: 'recognition' },
  },
  {
    id: 'f1-role-inicio',
    objectiveId: 'obj-m1-structure-roles',
    conceptIds: ['concept-inicio-role'],
    difficulty: 2,
    type: 'mc',
    characterId: 'catia',
    scene: 'Pensa como a vitrine acende: alguma linha precisa avisar o computador onde tudo começa. Qual é ela?',
    title: 'Para que serve inicio?',
    prompt: 'No programa da vitrine, qual é a função da linha inicio?',
    explain:
      'Cada linha responde a uma pergunta: como o programa se chama? Onde a execução começa? Onde ela termina? Pense em qual pergunta cada linha responde.',
    example: 'algoritmo "exemplo"\ninicio\nfim',
    options: [
      { id: 'open', label: 'Marca onde a execução começa' },
      { id: 'name', label: 'Dá nome ao programa' },
      { id: 'print', label: 'Mostra a mensagem na tela' },
      { id: 'end', label: 'Encerra o programa' },
    ],
    correctId: 'open',
    hints: [
      { level: 1, text: 'Nomear e executar são papéis diferentes.', reveals: false },
      { level: 2, text: 'algoritmo nomeia; inicio abre a execução.', reveals: false },
      { level: 3, text: 'Resposta: marca onde a execução começa.', reveals: true },
    ],
    feedback: {
      ok: 'inicio abre a execução — não nomeia nem imprime.',
      errors: {
        name: 'Quem nomeia é algoritmo.',
        print: 'Quem mostra mensagem é escreval.',
        end: 'Quem encerra é fim.',
      },
    },
    evidenceOnSuccess: { claimedLevel: 'comprehension' },
  },
  {
    id: 'f1-diagnose-fim',
    objectiveId: 'obj-m1-structure-diagnose',
    conceptIds: ['concept-fim-role', 'concept-commands-between'],
    difficulty: 2,
    type: 'mc',
    characterId: 'marcos',
    scene: 'Olha esse programa: a loja fecha antes do último comando e o resto nunca roda. Onde está o problema?',
    title: 'Comando depois de fim',
    prompt:
      'O programa ficou assim:\n\nalgoritmo "vitrine"\ninicio\nfim\nescreval("Bem-vindo")\n\nQual é o problema estrutural?',
    explain:
      'Comandos só rodam entre inicio e fim. Ao olhar um programa, confira a posição de cada linha, não só se as palavras aparecem.',
    example: 'algoritmo "exemplo"\ninicio\nescreval("oi")\nfim',
    options: [
      { id: 'cmd_after', label: 'escreval ficou depois de fim e fica fora da execução' },
      { id: 'ok', label: 'Nenhum: a ordem é livre' },
      { id: 'no_alg', label: 'Falta a linha algoritmo' },
    ],
    correctId: 'cmd_after',
    hints: [
      { level: 1, text: 'O que acontece com linhas após fim?', reveals: false },
      { level: 2, text: 'Comandos só contam entre inicio e fim.', reveals: false },
      { level: 3, text: 'escreval após fim fica fora da execução.', reveals: true },
    ],
    feedback: {
      ok: 'Correto: depois de fim o comando não faz parte da execução.',
      errors: {
        ok: 'A ordem estrutural não é livre.',
        no_alg: 'algoritmo está presente; o problema é a posição de escreval.',
      },
      why: 'Quando fim vem cedo demais, a mensagem seguinte nunca é mostrada.',
    },
    evidenceOnSuccess: { claimedLevel: 'comprehension' },
  },
  {
    id: 'f1-build-placar',
    objectiveId: 'obj-m1-structure-apply',
    conceptIds: ['concept-fim-role', 'concept-program-structure'],
    difficulty: 3,
    type: 'mc',
    characterId: 'tonho',
    scene: 'Vamos montar o placar da loja. Ele abre, mostra o total e... esqueceram de encerrar. Completa.',
    title: 'Completar o placar',
    prompt:
      'O programa do placar está incompleto. O que falta no final?\n\nalgoritmo "placar"\ninicio\nescreval("Loja aberta")\n???',
    explain: 'Uma execução que é aberta também precisa ser encerrada. Sem o encerramento no final, a estrutura fica incompleta. Olhe o que falta na última linha.',
    example: 'algoritmo "exemplo"\ninicio\nfim',
    options: [
      { id: 'fim', label: 'fim' },
      { id: 'ini', label: 'inicio' },
      { id: 'alg', label: 'algoritmo "outro"' },
    ],
    correctId: 'fim',
    hints: [
      { level: 1, text: 'Toda execução aberta precisa fechar.', reveals: false },
      { level: 2, text: 'inicio já está lá; falta o encerramento.', reveals: false },
      { level: 3, text: 'Complete com fim.', reveals: true },
    ],
    feedback: {
      ok: 'Sem fim a estrutura não fecha.',
      errors: {
        ini: 'inicio já existe.',
        alg: 'Já há um algoritmo no topo.',
      },
    },
    evidenceOnSuccess: { claimedLevel: 'application' },
  },
  {
    id: 'f1-apply-estoque',
    objectiveId: 'obj-m1-structure-apply',
    conceptIds: ['concept-program-structure', 'concept-commands-between'],
    difficulty: 3,
    type: 'order',
    characterId: 'tonho',
    scene: 'O estoque precisa avisar quantas caixas tem. Monta o programa com a ordem certa.',
    title: 'Montar o estoque',
    prompt: 'Monte o programa que avisa a contagem de caixas no estoque.',
    explain: 'É o mesmo padrão da vitrine, com outro nome e outra mensagem. Confira a ordem: nome, abertura, comando, fechamento.',
    example: null,
    lines: [
      { id: 'alg', text: 'algoritmo "estoque"' },
      { id: 'ini', text: 'inicio' },
      { id: 'esc', text: 'escreval("Contagem de caixas")' },
      { id: 'fim', text: 'fim' },
    ],
    correctOrder: ['alg', 'ini', 'esc', 'fim'],
    initialOrder: ['fim', 'esc', 'ini', 'alg'],
    hints: [
      { level: 1, text: 'Mesma estrutura da vitrine, outro nome de programa.', reveals: false },
      { level: 2, text: 'nome → inicio → comando → fim.', reveals: false },
      { level: 3, text: 'algoritmo "estoque" → inicio → escreval → fim.', reveals: true },
    ],
    feedback: {
      ok: 'Estrutura montada. Você aplicou o padrão em outro pedido da loja.',
      wrong: 'Revise a ordem: o comando precisa ficar entre inicio e fim.',
    },
    evidenceOnSuccess: { claimedLevel: 'application' },
  },
  {
    id: 'f1-transfer-caixa',
    objectiveId: 'obj-m1-structure-transfer',
    conceptIds: ['concept-program-structure', 'concept-inicio-role'],
    difficulty: 3,
    type: 'mc',
    characterId: 'marcos',
    scene: 'Outro caixa, outro problema, mas o mesmo padrão com a venda do dia. Aplica o que você já sabe.',
    title: 'Fila do caixa',
    prompt:
      'No caixa, o programa ficou:\n\ninicio\nalgoritmo "fila_caixa"\nescreval("Aguarde a senha")\nfim\n\nQual é o principal problema?',
    explain:
      'O padrão vale em qualquer setor da loja: nome primeiro, depois a abertura, os comandos e o fechamento.',
    example: 'algoritmo "caixa"\ninicio\nfim',
    options: [
      { id: 'name_not_first', label: 'O nome (algoritmo) não está na primeira linha' },
      { id: 'ok', label: 'Nenhum: no caixa a ordem pode começar por inicio' },
      { id: 'no_fim', label: 'Falta fim' },
    ],
    correctId: 'name_not_first',
    hints: [
      { level: 1, text: 'A regra de estrutura vale em qualquer setor da loja.', reveals: false },
      { level: 2, text: 'algoritmo deve vir antes de abrir a execução.', reveals: false },
      { level: 3, text: 'inicio veio antes de algoritmo — nome não está primeiro.', reveals: true },
    ],
    feedback: {
      ok: 'Transferência ok: mesmo princípio, contexto do caixa.',
      errors: {
        ok: 'inicio não nomeia o programa em lugar nenhum da loja.',
        no_fim: 'fim está presente; o problema é a posição de algoritmo.',
      },
    },
    evidenceOnSuccess: { claimedLevel: 'transfer' },
  },
  {
    id: 'f1-fill-estrutura',
    objectiveId: 'obj-m1-structure-apply',
    conceptIds: ['concept-program-structure', 'concept-inicio-role', 'concept-fim-role'],
    difficulty: 2,
    type: 'fill',
    characterId: 'marcos',
    scene: 'Esse programa tá com buracos. Cada espaço pede uma peça diferente, então pensa antes de encaixar.',
    title: 'vitrine.abc',
    prompt: 'Complete o programa. Toque numa lacuna e depois na peça que encaixa nela.',
    explain:
      'Todo programa tem uma linha que abre a execução e outra que a encerra. Os comandos ficam entre elas, nessa ordem.',
    example: 'algoritmo "exemplo"\ninicio\nescreval("oi")\nfim',
    template: [
      [{ t: 'algoritmo "vitrine"' }],
      [{ b: 'b1' }],
      [{ t: '   escreval("Bem-vindo à loja!")' }],
      [{ b: 'b2' }],
    ],
    blanks: [
      { id: 'b1', answer: 'ini' },
      { id: 'b2', answer: 'fim' },
    ],
    options: [
      { id: 'ini', label: 'inicio' },
      { id: 'fim', label: 'fim' },
      { id: 'esc', label: 'escreval("Oi")' },
    ],
    hints: [
      { level: 1, text: 'Qual linha precisa vir antes dos comandos?', reveals: false },
      { level: 2, text: 'A primeira lacuna abre; a última encerra.', reveals: false },
      { level: 3, text: 'Primeira lacuna: inicio. Segunda: fim.', reveals: true },
    ],
    feedback: {
      ok: 'Isso. inicio abre a execução e fim encerra. Os comandos ficam no meio.',
      wrong: 'Alguma lacuna ainda não fecha. Tente outra peça.',
      errors: {
        b1: 'Esta lacuna vem antes dos comandos: é ela que abre a execução.',
        b2: 'Esta lacuna é a última linha: é ela que encerra o programa.',
      },
      picks: {
        b1: {
          fim: 'fim encerra o programa. Ele vem no final, não no começo.',
          esc: 'escreval mostra mensagem, mas só roda depois de inicio.',
        },
        b2: {
          ini: 'inicio abre a execução. No final, a linha que encerra é outra.',
          esc: 'escreval é um comando do meio. A última linha encerra.',
        },
      },
    },
    evidenceOnSuccess: { claimedLevel: 'application' },
  },
  {
    id: 'f1-investigate-antes',
    objectiveId: 'obj-m1-structure-diagnose',
    conceptIds: ['concept-commands-between', 'concept-inicio-role'],
    difficulty: 2,
    type: 'investigate',
    characterId: 'catia',
    scene: 'A cliente disse que a mensagem de boas-vindas nunca aparece. Alguém escreveu algo fora do lugar. Acha a linha.',
    title: 'pedido.abc',
    prompt: 'A cliente disse que a mensagem de boas-vindas nunca aparece. Toque na linha que está fora do lugar.',
    explain:
      'Um comando só roda depois da linha que abre a execução. Ao investigar, pergunte em que parte do programa cada linha está.',
    example: 'algoritmo "exemplo"\ninicio\nescreval("oi")\nfim',
    lines: [
      { id: 'l1', text: 'algoritmo "pedido"' },
      { id: 'l2', text: '   escreval("Bem-vindo!")' },
      { id: 'l3', text: 'inicio' },
      { id: 'l4', text: '   escreval("Pedido recebido!")' },
      { id: 'l5', text: 'fim' },
    ],
    culpritId: 'l2',
    hints: [
      { level: 1, text: 'Olhe o que vem antes de inicio.', reveals: false },
      { level: 2, text: 'Um comando só roda depois de inicio.', reveals: false },
      { level: 3, text: 'A linha 2: o comando está antes de inicio, então nunca roda.', reveals: true },
    ],
    feedback: {
      ok: 'Achou. O comando está antes de inicio, por isso nunca roda.',
      wrong: 'Essa linha está no lugar certo. Continue procurando.',
      lines: {
        l1: 'algoritmo só dá nome ao programa. Não executa nada.',
        l3: 'inicio está certo: ele abre a execução.',
        l4: 'Esse comando está entre inicio e fim, então roda.',
        l5: 'fim está certo: ele encerra o programa.',
      },
    },
    evidenceOnSuccess: { claimedLevel: 'comprehension' },
  },
  {
    id: 'f1-write-mensagem',
    objectiveId: 'obj-m1-structure-apply',
    conceptIds: ['concept-commands-between', 'concept-inicio-role', 'concept-fim-role'],
    difficulty: 2,
    type: 'write',
    characterId: 'sarue',
    scene: 'Hora de falar com a cliente! Escreve a linha que mostra a boas-vindas, lá no meio do programa.',
    title: 'vitrine.abc',
    prompt: 'Escreva a linha que mostra a mensagem "Bem-vindo à loja!" entre inicio e fim.',
    explain:
      'escreval("...") mostra um texto na tela. Ele fica entre inicio e fim, e a mensagem vai entre aspas.',
    example: 'algoritmo "exemplo"\ninicio\nescreval("oi")\nfim',
    template: [
      [{ t: 'algoritmo "vitrine"' }],
      [{ t: 'inicio' }],
      [{ w: true }],
      [{ t: 'fim' }],
    ],
    expectText: 'Bem-vindo à loja!',
    hints: [
      { level: 1, text: 'Qual comando mostra texto na tela?', reveals: false },
      { level: 2, text: 'A mensagem vai entre aspas, dentro dos parênteses.', reveals: false },
      { level: 3, text: 'escreval("Bem-vindo à loja!")', reveals: true },
    ],
    feedback: {
      ok: 'Isso. escreval mostra a mensagem, e a linha fica no meio do programa.',
      wrong: 'Ainda não. Confira o comando e a mensagem.',
      run: 'O programa não mostrou a mensagem pedida. Confira o comando.',
    },
    evidenceOnSuccess: { claimedLevel: 'application' },
  },
]

export const FASE1_ITEMS = [...BASE_ITEMS, ...PRIMM_ITEMS, ...ORDER_ITEMS, ...REMEDY_ITEMS]

export function getItem(id) {
  return FASE1_ITEMS.find((i) => i.id === id) || null
}

export function itemsForObjective(objectiveId) {
  return FASE1_ITEMS.filter((i) => i.objectiveId === objectiveId)
}

export function allItemIds() {
  return FASE1_ITEMS.map((i) => i.id)
}
