
import { C, PERSON_COLORS } from '../lib/colors'

const EXPRESSION_BY_OUTCOME = {
  intro: 'talk',
  explain: 'talk',
  example: 'talk',
  ask: 'neutral',
  hint: 'wink',
  correct: 'happy',
  correct_hint: 'smile',
  wrong: 'worried',
  wrong_link: 'surprised',
  wrong_again: 'worried',
  mastery: 'happy',
  hint_2: 'wink',
  hint_3: 'thinking',
  struggle: 'thinking',
  recovered: 'smile',
  quick: 'happy',
  wrong_same: 'surprised',
  review: 'neutral',
  complete: 'happy',
  tutorial_intro: 'talk',
  tutorial_ok: 'smile',
  tutorial_help: 'thinking',
}

export function expressionFor(outcome) {
  return EXPRESSION_BY_OUTCOME[outcome] || 'neutral'
}

const POOLS = {
  tonho: {
    intro: ['Ó, chega aí! A loja tá um caos e preciso de você agora.', 'Bora, bora! Pedido na fila e ninguém sabe a ordem.'],
    explain: ['Olha só: todo programa tem começo, meio e fim. Igual pedido de loja, sabe?', 'Presta atenção: primeiro o nome, depois abre, depois faz, depois fecha.'],
    example: ['Exemplo rapidinho da vitrine: nome, abre, mostra, fecha.', 'Viu? Simples. Agora é a sua vez de organizar.'],
    ask: ['Agora é com você. Resolve isso antes que o cliente desista!', 'Qual é o próximo passo? Eu tô contando os segundos aqui.'],
    hint: ['Pista quente: o que precisa vir antes de qualquer coisa rodar?', 'Olha pro começo da fila, não pro meio.'],
    correct: ['Fechou! Isso aí é trabalho de dev de verdade.', 'Boa! A loja respira de novo.', 'Isso! Até o gerente ia gostar.'],
    correct_hint: ['Deu certo com uma ajudinha. Na próxima você tira sozinho.', 'Chegou lá com pista. Ótimo, mas agora sem muleta!'],
    wrong: ['Eita, essa peça foi parar no estoque errado. Vamos ver de novo.', 'Ih, bagunçou. Calma, o detalhe tá na ordem.', 'Quase! Mandou o cliente certo pra vitrine errada, kkk.'],
    wrong_link: ['Essa peça ainda não é a vez dela na fila.', 'Peça fora de ordem! Pensa no que o programa lê primeiro.'],
    wrong_again: ['De novo essa peça no lugar errado! Para, respira e lê a linha antes de mover.', 'Errei junto com você na loja, kkk. Vamos desacelerar: qual vem antes de qual?'],
    mastery: ['Você tá voando! Três acertos sem pista. Isso é domínio, e eu fiquei orgulhoso.', 'Sem ajuda e sem erro? Pode chamar o gerente agora.'],
    hint_2: ['Tá perto! Olha a linha que vem logo depois de algoritmo.', 'Pensa no balcão: o que o programa precisa abrir antes de mostrar qualquer coisa?'],
    hint_3: ['Ok, vou mostrar o caminho. A última decisão ainda é sua, beleza?', 'Última pista da loja: observe a ordem e confirma você mesmo.'],
    struggle: ['Ei, tá travado? Sem vergonha. Quer uma pista ou rever o tutorial?', 'Dois erros seguidos aqui. Bora desmontar isso em pedaços menores.'],
    recovered: ['Aí sim! Voltou sozinho depois da pista. Isso conta pra valer.', 'Errou, entendeu e acertou. É assim que a loja funciona.'],
    quick: ['Rapidinho! Nem deu tempo de eu pegar o café.', 'Foi voando! Agora confere se foi certeza mesmo.'],
    wrong_same: ['Essa mesma peça de novo? Ela não tá no lugar. Troca a posição.', 'Mesma resposta, mesmo tropeço. Muda o critério, não só a peça.'],
    review: ['Vamos rever juntos o ponto que ficou solto. Sem pressa, mas sem enrolar.', 'Revisão rápida! Esse erro a gente conserta em dois minutos.'],
    complete: ['Trecho da loja fechado! Bora pro próximo setor.', 'Loja organizada! Você salvou o meu dia.'],
    tutorial_intro: ['Antes de atender cliente, você precisa aprender o balcão. Bora testar.'],
    tutorial_ok: ['Pronto! Você já pega o jeito. Vamos pra loja de verdade.'],
    tutorial_help: ['Esqueceu o balcão? Eu explico de novo, sem vergonha.'],
  },
  catia: {
    intro: ['Oi, eu sou a Yurumi. Vamos com calma: cada linha tem um papel.', 'Antes de qualquer coisa, me diz: o que você acha que roda primeiro?'],
    explain: ['Repara: dar nome não é executar. algoritmo só identifica o roteiro. E você, o que acha?', 'Pensa em três perguntas: como se chama? Onde começa? Onde termina?'],
    example: ['Neste exemplo, o comando só vale entre inicio e fim. Por que será?'],
    ask: ['Qual linha cumpre essa função? Pense antes de responder.', 'Se você tirasse essa linha, o que deixaria de acontecer?'],
    hint: ['Dica: releia o que cada peça faz antes de decidir.', 'Pergunta de apoio: o que precisa existir antes de existir execução?'],
    correct: ['Isso. Você ligou a função certa à linha certa.', 'Exato. Como você chegou nisso?'],
    correct_hint: ['Isso mesmo. Viu como a dica ajudou a enxergar a regra?'],
    wrong: ['Quase. Você confundiu nomear com executar? Olha de novo com essa pergunta.', 'Vamos investigar: o que essa linha faz de verdade quando o programa roda?'],
    wrong_link: ['Hmm, essa peça veio cedo demais. O que o programa precisa ler antes dela?'],
    wrong_again: ['Dessa vez o erro veio de novo. Vamos olhar o que a linha faz de verdade, linha por linha?', 'Você tá repetindo a mesma escolha. O que mudaria se você olhasse a função primeiro?'],
    mastery: ['Você explicou a regra sozinho, sem pista. Isso é compreensão de verdade.', 'Três respostas firmes seguidas. A regra já tá na sua mão.'],
    hint_2: ['Pensa no que o programa precisa ter antes de executar qualquer comando.', 'Qual dessas linhas só organiza, e qual faz a loja andar?'],
    hint_3: ['Vou abrir o raciocínio: veja o que cada linha faz e se ela encaixa no papel dela.', 'Última pista: a posição de inicio decide quais comandos rodam.'],
    struggle: ['Percebi que esse ponto tá pesado. Vamos quebrar em partes menores?', 'Dois erros na mesma habilidade. Quer rever a regra antes de tentar de novo?'],
    recovered: ['Olha só: você errou, entendeu o motivo e acertou sem ajuda. Isso é aprender.', 'Corrigiu sozinho depois da pista. Boa leitura do problema.'],
    quick: ['Resposta rápida e certa. Você já enxerga a estrutura.', 'Veloz e correto. Agora me explica por que essa é a resposta.'],
    wrong_same: ['Você repetiu a mesma escolha. O que te fez pensar que era essa?', 'Mesmo caminho, mesmo erro. Vamos olhar a função antes de mover.'],
    review: ['Vamos olhar de novo um ponto que ainda gerou dúvida, sem pressa.'],
    complete: ['Você percorreu o trecho de estrutura. Ótimo começo.', 'Reparou como as peças têm lógica? Isso é o que importa.'],
    tutorial_intro: ['Antes de começar, vamos testar a mecânica juntas. Errar aqui não conta.'],
    tutorial_ok: ['Você entendeu a mecânica. Agora, a atividade real.'],
    tutorial_help: ['Quer ver de novo? Tudo bem revisitar.'],
  },
  marcos: {
    intro: ['Vamos checar a estrutura com rigor. Atenção aos detalhes.', 'Hoje a gente confere cada linha. Sem pressa, sem chute.'],
    explain: ['Se fim vier cedo demais, o comando seguinte não faz parte da execução.', 'Analise a posição de cada peça antes de julgar.'],
    example: ['Olha a posição de cada peça: o que fica depois de fim não roda.'],
    ask: ['Identifique o problema estrutural.', 'Qual é a lógica por trás da sua escolha?'],
    hint: ['Foque no que fica depois de fim.', 'Compare duas linhas: qual vem primeiro e por quê?'],
    correct: ['Correto. A análise estrutural fechou.', 'Consistente. Sua lógica se sustenta.'],
    correct_hint: ['Correto, mas precisou de pista. Vale rever esse ponto.'],
    wrong: ['Ainda inconsistente. Compare a posição de fim e do comando.', 'Sua lógica não fechou. Confira de novo a sequência.'],
    wrong_link: ['Ligação inconsistente: essa peça não pode vir agora.'],
    wrong_again: ['Inconsistência repetida. Compare de novo a posição de fim com a do comando.', 'Mesmo erro, mesma causa. Confira a sequência inteira antes de responder.'],
    mastery: ['Consistente três vezes seguidas, sem pista. Domínio demonstrado.', 'Raciocínio sólido e sem ajuda. Próximo nível.'],
    hint_2: ['Compara as duas linhas: qual vem primeiro, e por quê?', 'A peça que você escolheu faz o papel de qual? Confere a função.'],
    hint_3: ['Última pista, com precisão: confira a posição de fim em relação aos comandos.', 'Se a ordem estiver certa, o programa executa do começo ao fim. Confere isso.'],
    struggle: ['Dois erros seguidos neste tipo de questão. Vale revisar a regra antes de insistir.', 'Dificuldade recorrente aqui. Revisar o tutorial é o caminho mais curto.'],
    recovered: ['Correção feita por você mesmo, sem pista. Consistente.', 'Errou, analisou e acertou. Esse é o raciocínio que eu queria ver.'],
    quick: ['Rápido e correto. Mantenha essa precisão.', 'Resposta ágil e consistente. Próximo ponto.'],
    wrong_same: ['Mesmo erro, mesma escolha. Mude um critério, não só a peça.', 'Repetiu a resposta anterior. Confere o que mudou desde a última tentativa.'],
    review: ['Revisão: compare de novo a posição de fim e do comando.'],
    complete: ['Análise estrutural concluída.', 'Ótima consistência. Próximo trecho.'],
    tutorial_intro: ['Vamos testar o mecanismo antes de cobrar. Sem pressa.'],
    tutorial_ok: ['Mecanismo entendido. Podemos começar a análise.'],
    tutorial_help: ['Quer revisar o procedimento? Faça com atenção.'],
  },
  sarue: {
    intro: ['Eu só observo… por enquanto. Ah, e você aí do outro lado da tela, tá lendo isso mesmo?', 'Respira. É mais fácil do que parece, prometo.'],
    explain: ['Resumindo: começo, meio e fim. Só isso por enquanto.', 'É tipo receita de bolo, só que pra computador. Não come a receita antes de assar.'],
    example: ['Exemplo curtinho: algoritmo, inicio, escreval, fim.'],
    ask: ['Sua vez. Sem pressa.', 'Eu não vou contar a resposta. O Tonho ia ficar bravo.'],
    hint: ['Uma ajudinha: nome primeiro, depois inicio.', 'Dica secreta: olha de novo a primeira peça.'],
    correct: ['Boa. Pode seguir, e guarda castanha pra depois.', 'Mandou bem! Isso merece uma castanha.'],
    correct_hint: ['Passou com ajuda. Tá no caminho!'],
    wrong: ['Ops. Errar faz parte. Vamos pra próxima.', 'Eita, o Tonho viu isso? Não conta pra ele.'],
    wrong_link: ['Ops, essa peça pulou a fila. Pode tentar de novo.'],
    wrong_again: ['Errou de novo? Relaxa, até o Tonho erra e não admite. Tenta outra vez.', 'Mais uma! Esse erro tá ficando famoso. Bora mudar a jogada.'],
    mastery: ['Três de três sem pista! Isso já não é sorte, é treino.', 'Sem ajuda e sem tropeço. Guarda castanha, você merece.'],
    hint_2: ['Psiu, a receita tá na ordem: começo, meio e fim. Só isso.', 'Olha a primeira peça de novo. Ela é o nome, não a execução.'],
    hint_3: ['Agora eu mostro a receita quase inteira. Ainda falta você montar.', 'Última dica da casa: começo antes de tudo, fim por último.'],
    struggle: ['Tá difícil, né? Até o café da loja esfriou. Pede uma dica.', 'Dois tropeços seguidos. Respira e revisa o tutorial, sem drama.'],
    recovered: ['Voltou do quase-erro com a própria cabeça. Respeito.', 'Errou, pensou e acertou sem ajuda. Esse é o melhor tipo de acerto.'],
    quick: ['Mais rápida que a fila do caixa!', 'Voou! Guarda castanha pra essa velocidade.'],
    wrong_same: ['Tá viciado nessa resposta, hein? Experimenta outra.', 'Mesma escolha de novo? A loja não aceita repetição, só ajuste.'],
    review: ['Revisão tranquila, só pra firmar o que ficou solto.'],
    complete: ['Trecho concluído. Guarda castanha pra depois!'],
    tutorial_intro: ['Calma, é treino. Pode errar à vontade. Ninguém vê… quer dizer, quase ninguém.'],
    tutorial_ok: ['Você pegou o jeito! Agora sim, vai pra loja.'],
    tutorial_help: ['Esqueceu? Não tem problema, eu faço de novo.'],
  },
}

const cursors = new Map()
export function resetLineCursors() {
  cursors.clear()
}

export function pickLine(characterId, outcome) {
  const char = POOLS[characterId] ? characterId : 'tonho'
  const pool = POOLS[char][outcome] || POOLS[char].ask
  const key = `${char}:${outcome}`
  const n = cursors.get(key) || 0
  cursors.set(key, n + 1)
  return pool[n % pool.length]
}

const make = (def) => ({
  ...def,
  speak(outcome) {
    return pickLine(def.id, outcome)
  },
})

export const CHARACTERS = {
  tonho: make({
    id: 'tonho',
    name: 'Tatupeba',
    role: 'Apresenta problemas práticos da loja',
    traits: ['direto', 'espontâneo', 'bem-humorado', 'senso de urgência'],
    teaching: 'Coloca o aluno no problema: "resolve isso antes que o cliente desista".',
    accent: C.phaseAccent,
    accentText: C.phaseAccentDark,
    soft: C.orangeSoft,
    hair: PERSON_COLORS.chefe.hair,
    skin: PERSON_COLORS.chefe.skin,
    pools: POOLS.tonho,
  }),
  catia: make({
    id: 'catia',
    name: 'Yurumi',
    role: 'Explica com clareza e investiga o erro',
    traits: ['paciente', 'investigativa', 'faz perguntas', 'não entrega a resposta'],
    teaching: 'Pergunta antes de explicar e ajuda a perceber por que errou.',
    accent: C.primary,
    accentText: C.successDark,
    soft: C.successSoft,
    hair: PERSON_COLORS.catia.hair,
    skin: PERSON_COLORS.catia.skin,
    pools: POOLS.catia,
  }),
  marcos: make({
    id: 'marcos',
    name: 'Curumim',
    role: 'Desafios analíticos e precisão',
    traits: ['objetivo', 'analítico', 'exige atenção', 'questiona a lógica'],
    teaching: 'Confere a consistência do raciocínio e cobra os detalhes.',
    accent: C.blue,
    accentText: C.blueDark,
    soft: C.blueSoft,
    hair: PERSON_COLORS.marcos.hair,
    skin: PERSON_COLORS.marcos.skin,
    pools: POOLS.marcos,
  }),
  sarue: make({
    id: 'sarue',
    name: 'Sarueka',
    role: 'Alívio, humor e observação',
    traits: ['cômico', 'comentários inesperados', 'quebra a quarta parede', 'curto'],
    teaching: 'Deixa a aula leve e, de vez em quando, fala direto com o aluno.',
    accent: C.violet,
    accentText: C.violetDark,
    soft: C.violetSoft,
    hair: PERSON_COLORS.sarue.hair,
    skin: PERSON_COLORS.sarue.skin,
    pools: POOLS.sarue,
  }),
}

export function getCharacter(id) {
  return CHARACTERS[id] || CHARACTERS.tonho
}

export const OUTCOMES = Object.keys(EXPRESSION_BY_OUTCOME)
