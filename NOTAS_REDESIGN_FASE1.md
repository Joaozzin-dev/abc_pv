# Notas — Redesign da Fase 1 (AB.c)

Implementa o `PROMPT_DESIGN_FASE1_CLAUDE.md` e a reformulação de experiência e arquitetura de atividades sobre os arquivos deste pacote. Não altera Fases 2–4, Speed Run nem Sem rede. Sem TypeScript. Uma só paleta (`C.*` de `src/lib/colors.js`).

## Arquitetura

### Mecânicas puras (`src/fase1/mechanics/index.js`)
Cada tipo de item tem uma mecânica sem React:
- `createState(item)`, `reduce(state, action, item) → { state, outcome }`, `isComplete(state, item)`, `answerOf(state)`.
- Tipos: `mc`, `teach_match`, `order`, `connect_order`.
- `connect_order` aceita ações `tap`, `undo`, `reset`, `mode`, `move`. Toque em peça já ligada não faz nada (`duplicate`). Toque errado não entra no caminho, conta uma tentativa incorreta e guarda `lastWrong`.
- `evaluateOrderLike` decide acerto, erro de ligação (`wrong_links`) ou erro de ordem (`order`), e informa a primeira posição fora do lugar sem revelar o conteúdo.
- `MECHANICS[type].defaultKnown` marca mecânicas que não precisam de tutorial (`mc`).

### Correção (`src/fase1/evaluate.js`)
Fachada `evaluateAnswer(item, answer, opts)` que delega à mecânica. `opts` recebe `maxHintLevelUsed` e `wrongAttempts`. Um acerto só conta como autônomo se não houve dica reveladora nem tentativa incorreta de ligação.

### Tutoriais (`src/fase1/tutorial/catalog.js`, `components/TutorialRunner.js`)
Um único executor para todos os tutoriais. Cada tutorial é uma lista de passos:
- `say`: personagem fala (fala sorteada uma vez por passo, ou texto fixo).
- `demo`: a mecânica se demonstra sozinha, com os toques que o aluno daria.
- `practice`: o aluno experimenta num item de treino; só avança com a mecânica completa. Depois de 2 erros, oferece "Ver a demonstração de novo".

Catálogo: `intro`, `connect_order`, `teach_match`, `order`, `mc`.

**Isolamento:** tutoriais e treinos rodam em itens sandbox, nunca em `session.js`. Nenhum treino grava tentativa. Um teste estático garante que `tutorial/*`, `mechanics/`, `TutorialRunner`, `LinkBoard` e `Interactions` não importam o motor adaptativo nem chamam gravação. Só `LessonPlayer` grava.

**Progresso:** `tutorial/progress.js` guarda quais tutoriais já foram feitos (chave `abc.fase1.tutorial.v2`). Usa AsyncStorage se instalado (carregado com `require` protegido) e memória se não estiver. Falha ao ler ou gravar não quebra a tela.

### Componentes
- `components/LinkBoard.js`: ligação em lista vertical. Cada peça é um nó com ponto de ligação; o segmento entre peças consecutivas anima ao crescer (desligado com reduzir movimento). Rótulo de acessibilidade com estado ("Ligada, peça N", "Ponto ativo", "Solta. Toque para ligar"). Botões "Desfazer" e "Recomeçar".
- `components/Interactions.js`: componente único de interação, usado pela aula e pelos tutoriais. Recebe estado e `dispatch`; não avalia nada. `announceFor(outcome, text)` monta o texto para leitor de tela.
- `components/TutorialRunner.js`: executor dos passos descritos acima.
- `components/CharacterStage.js`: rosto pixelado com expressão por resultado (`talk`, `neutral`, `wink`, `happy`, `smile`, `worried`, `thinking`, `surprised`). Usa `CHARACTER_ART` quando houver arte real. Entrada suave, desligada com reduzir movimento. Botão "Ouvir" com 44 px.
- `components/FeedbackCard.js`: rótulo visível "Correto" / "Ainda não", motivo, nota de dica, região de alerta.
- `components/ProgressHeader.js`, `components/CharacterSpeech.js`: reescritos com `C.*`.
- `a11y.js`: `useReduceMotion()` (lê `AccessibilityInfo.isReduceMotionEnabled`).

### Personagens (`src/fase1/characters.js`)
- `OUTCOMES`: `intro`, `explain`, `example`, `ask`, `hint`, `correct`, `correct_hint`, `wrong`, `wrong_link`, `review`, `complete`, `tutorial_intro`, `tutorial_ok`, `tutorial_help`.
- `POOLS` por personagem: 2–3 falas por resultado, com voz própria. Tonho é urgente e cômico, Cátia faz perguntas, Marcos é analítico, Saruê é cômico e quebra a quarta parede.
- `pickLine(id, outcome)` faz rodízio: não repete em sequência e percorre o pool inteiro antes de repetir. `resetLineCursors()` existe para testes.
- `expressionFor(outcome)` com fallback `neutral`.
- `CHARACTER_ART = {}`: vazio até o mapeamento de imagens.
- `COMPANION_ROLE` em `profileBridge.js`: o companheiro do perfil tem papel próprio.

### Aula (`src/fase1/LessonPlayer.js`)
Estágios: `loading` → `tutorial` → `teach` → `ask` → `feedback` → `complete`.
- Tutorial inicial (`intro`) e o de cada mecânica ainda não feita aparecem antes do primeiro item daquele tipo. `tutorialFor(item, known)` decide qual.
- A fala do personagem é calculada com `useMemo`, só ao trocar de estágio ou item, para o rodízio não avançar a cada render.
- `dispatch(action)` usa `reduceFor`, toca som de toque e de erro, e fala a ligação errada.
- `verify()` chama `evaluateAnswer` com `maxHintLevelUsed` e `wrongAttempts`, e grava com `recordItemAttempt` (inclui `wrongAttempts` no evento).
- "Ajuda" reabre o tutorial correspondente sem perder o estado da atividade.

### Conteúdo (`src/fase1/bank/`)
- Cada item tem `explain` e `example` (`null` quando não cabe).
- `f1-order-vitrine` é `connect_order`: alg, ini, esc, fim; ordem inicial embaralhada.
- `validateItem.js` verifica tipos, `correctOrder` ⊂ `lines`, `initialOrder` com as mesmas peças, `correct` de `teach_match` dentro de `options`, e textos obrigatórios.

## O que mudou (por item do prompt de design)

| Prompt | Entrega |
|---|---|
| Sistema de cores | Fase 1 usa só `C.*`. Acento institucional `#B53604` virou token `phaseAccent` (+ `phaseAccentSoft`, `phaseAccentDark`, `phaseAccentInk`) nas três paletas e nas listas de remapeamento. Sem hex fixo nas telas. |
| Visual | `LessonPlayer` usa `ActivityShell`. Hierarquia progresso → personagem → enunciado → resposta → ação. Feedback com rótulo em texto, não só cor. |
| Ligar pontos | Tipo `connect_order` com linha desenhada, indicação de início e de próximo ponto, desfazer, tentativa errada sem contar como ligação, e alternativa sequencial acessível ("Ordenar com botões ↑↓"). |
| Personagens | Falas com voz própria e rodízio. Expressões por resultado. Presença visual no palco. |
| Tutorial | Sistema centralizado: um executor, passos `say` / `demo` / `practice`, catálogo por mecânica, progresso persistido, pulável e reabrível. |
| Acessibilidade | Botões ≥ 44 px, `accessibilityRole` e `State`, alerta de feedback, alternativa sem gesto, anúncios de ligação, reduzir movimento respeitado nas animações. |
| Evidência adaptativa | Tutoriais e treinos não gravam nada. Teste estático garante o isolamento. |

## Correções de bugs encontrados
- **Modo escuro / alto contraste:** hex fixo na paleta `F1`. Agora tudo é `C.*`.
- **Efeito colateral em updater:** `goNext` chamava `advanceFromSession` dentro de `setSession`. Agora `planNext(session)`.
- **Pulo sem resposta:** "Verificar" agora fica desabilitado sem resposta, com orientação visível.
- **Voz sobre tutorial:** a fala da questão só toca depois do tutorial.
- **Render avançando rodízio:** falas sorteadas no render. Movidas para `useMemo`.
- **Spoiler:** explicação de `f1-build-placar` dizia a resposta. Reescrita.
- **Anúncio duplicado:** undo/reset eram anunciados pelo `LinkBoard` e pelo `announceFor`. Removido do segundo.
- **Plural:** "ligaçãoões" na mensagem de ligação fora de ordem. Corrigido.
- **Desfazer:** teste apontou que a expectativa estava errada; desfazer a primeira peça devolve o caminho vazio, comportamento pretendido.

## Decisões
- **Primeira atividade de estrutura = `f1-order-vitrine`.** `f1-teach-structure` vem antes, mas é de associação.
- **`f1-apply-estoque` continua `order` (botões).** O prompt pede a troca só na primeira atividade.
- **Erro com posição, sem conteúdo:** em ordenação, "A peça N ainda não está no lugar certo".
- **Estrelas:** ganha quem acerta sem dica reveladora (nível 3) e sem tentativa errada de ligação. Dicas orientadoras não tiram a estrela.
- **`theme.js` virou alias** de `C.*` (`F1`, `CHARACTER_COLORS` marcados `@deprecated`).

## Como testar

### 1. Testes da lógica (Node 22+, sem Expo)
```bash
node --experimental-default-type=module --import ./test/register.mjs --test test/fase1.test.mjs
```
Resultado na última execução: **48 testes, 48 passando, 0 falhas.**
Cobre: banco e validação de schema; máquina de estados da ligação (ordem, duplicata, desfazer, recomeçar, modo, botões); correção e mensagens; cada tutorial com treino completável e demonstração que termina completa; isolamento estático dos tutoriais e da gravação; persistência do progresso (inclusive dado corrompido e falha de gravação); falas, rodízio e expressões dos personagens; existência dos arquivos de som e rótulos de acessibilidade.

`test/register.mjs` registra um resolver que aceita imports sem `.js`, como o Metro.

Verificações adicionais feitas: esbuild (JSX) em todos os arquivos de `src/fase1`, sem erro de sintaxe; `check_tokens` confirma que todo `C.*` usado existe; imports dentro do pacote conferidos (só restam os módulos que não estão no pacote, listados abaixo).

### 2. No app (Expo) — ainda não executado
1. Abra a Jornada e entre na Fase 1.
2. **Primeira vez:** o tutorial `intro` aparece antes da primeira questão. "Pular" leva direto à aula. Feche e reabra o app: o tutorial não deve voltar. (Depende do AsyncStorage; veja pendências.)
3. **Ligar peças:** no treino e na questão `f1-order-vitrine`, toque nas peças. Confirme a linha entre peças, "Desfazer", tocar numa peça do caminho, e que "Verificar" só habilita com as quatro ligadas.
4. **Botões ↑↓:** troque o modo e confirme que a ordem chega igual.
5. **Erro:** erre uma questão. O feedback mostra "Ainda não", o motivo e a expressão preocupada. Em ligação, o erro de ligação não é contado como acerto autônomo.
6. **Dica:** peça dica até o nível 3. Acerto depois não dá estrela, e o feedback diz isso.
7. **Temas:** repita 2–6 nos temas claro, escuro e alto contraste.
8. **Leitor de tela (TalkBack/VoiceOver):** balão, alerta de feedback, estado dos chips, rótulos das peças.
9. **Fonte grande:** com a fonte do Perfil no máximo, confira cortes. `LinkBoard` usa altura fixa por linha (`ROW_H = 64`), que é o ponto mais provável de corte.
10. **Reduzir movimento:** ative nas configurações do sistema e confirme que as animações param.

## O que está operacional (verificado por teste ou leitura)
- Mecânicas, correção, catálogo de tutoriais, progresso, falas e expressões: testados em Node.
- Isolamento dos tutoriais do motor adaptativo: teste estático.
- Sons de toque, erro, acerto (com e sem dica) e conclusão: ligados no código; tocam só com `expo-av` instalado.

## O que NÃO está verificado
- **Nada foi executado no simulador ou no aparelho.** Os testes cobrem a lógica pura, não a interface.
- Geometria de `LinkBoard` e `FeedbackCard` com fonte grande.
- Rodízio e animação em aparelho real.
- AsyncStorage: se não estiver instalado, o tutorial reaparece em cada abertura. Confirme a dependência.
- `expo-av`: se não estiver instalado, a Fase 1 fica em silêncio.
- Leitura por TalkBack e VoiceOver.

## Pendências (fora do pacote ou não feitas)
- **`session.js` e `profileBridge.js` não puderam ser testados por inteiro.** `session.js` importa `activities/adaptive/*`, que não está no pacote. `profileBridge.js` importa assets que não estão no pacote. Só o campo `wrongAttempts` foi acrescentado a `session.js`.
- **Continuar de onde parou:** não implementado. Exige persistir a sessão no `useStore`, que não está no pacote.
- **Nomes e arte dos personagens:** a aula usa os nomes do perfil: Tatupeba (tonho), Yurumi (catia), Curumim (marcos), Sarueka (sarue). Antes eram Tonho, Cátia, Marcos e Saruê. "O Tonho" nas falas é o dono da loja. A arte vem de `art.js`: perfil1, perfil2, perfil3 e perfil5. Os `perfil*.jpeg` não estão no pacote; existem no repositório, como já são importados por `profileBridge.js`. A arte é uma pose só, então as expressões do rosto pixelado não se aplicam quando ela existe.
- **Voz (julia / catia):** `assets/voz/gerar_audios.py` e `assets/voz/index.js` estão copiados, sem uso. Falta dizer em qual tela cada fala toca. O script precisa ser rodado localmente (`pip install edge-tts` e `python gerar_audios.py`).
- **Mapeamento do companheiro:** o `tone` de cada avatar em `profileBridge.js` (Tatupeba → tonho, Yurumi e Pitanga → catia, Curumim → marcos, Sarueka e Sarueka Prime → sarue) já estava no código original; não foi criado nesta reformulação.
- **Visual:** a mudança foi de tokens, hierarquia e componentes novos. Não houve redesenho amplo do layout da aula, nem novo componente de progresso em pontos.
- **Conteúdo:** explicações e exemplos são novos e precisam de revisão pedagógica antes de ir para alunos.
- **Música (`music.wav`):** não ligada. Exige decisão de volume e de liga/desliga.

## Áudio e imagens: estado atual

### Efeitos sonoros — ligados (`src/fase1/sfx.js`)
| Evento | Arquivo | Onde toca |
|---|---|---|
| Tocar peça ou opção | `assets/sfx/tap.wav` | `LessonPlayer.dispatch`, `TutorialRunner.applyTo` |
| Erro | `assets/sfx/fail.wav` | erro em aula e tutorial |
| Acerto autônomo | `assets/sfx/good.wav` | `verify()` |
| Acerto após dica | `assets/sfx/success.wav` | `verify()` |
| Trecho concluído | `assets/sfx/win.wav` | etapa `complete` |

Não ligados: `bad.wav`, `deploy.wav`, `ticket.wav` (sem ação correspondente na Fase 1), `music.wav`.
`setSfxEnabled(false)` desliga tudo.

### Imagens
- Personagens da Fase 1: arte das figuras de perfil (`art.js`, ligada). Não verificada no aparelho.
- `assets/personagens/` (gambá, raposa, dragão, cobra, logo): copiadas, não ligadas.

## Rodada do complemento do brief (3 de novembro, noite)

### Investigação (seção 1)
- **Rota real:** `routes.js` → `fase1` aponta para `src/fase1/LessonPlayer.js`. É a implementação conectada ao aluno.
- **Legado:** `fase1_legacy` aponta para `./fases/fase1`. É o arquivo `6b722c7b-fase1.js` enviado. Não está no pacote; é a referência visual.
- Dependências do legado que não estão no pacote: `lib/sounds`, `lib/bgm`, `lib/haptics`, `lib/ListenButton`, `screens/ProfileScreen`, `components/CoachMarks`, `components/GuidePanel`, `fase1/learningMemory`. Não há conta GitHub vinculada, então o repositório completo não foi consultado.

### Auditoria: o que estava ou não nos dois lados
| Problema (auditoria) | Legado (`fases/fase1`) | Conectado (`src/fase1`) |
|---|---|---|
| Ordenação valida só 3 posições | Corrigido nesta rodada (valida também as duas mensagens do meio) | Já valida a sequência inteira (`evaluateOrderLike`, `mismatchAt`) |
| Feedback sem distinguir acerto com dica | Não corrigido (sempre "Muito bem!") | Já distingue (`correct` / `correct_hint`); reação de domínio adicionada nesta rodada |
| Avaliação de código só textual | Texto (`evalWrite`) | `write` confere texto; a execução pelo interpretador ABC existe como gancho (`runProgram`), mas a `LessonPlayer` não passa o interpretador |
| Cor fora do sistema | `'#FFF'` corrigido para `C.white` | Sem hex em `src/fase1` (teste) |
| Inconsistência de nomes | "CLÁUDIA" no cenário de investigação, com o rosto da Cátia. Não confirmado; não foi alterado | Nomes do perfil (Tatupeba, Yurumi, Curumim, Sarueka) |

### Arquitetura e mecânicas (seções 4 e 5)
- Tipos no banco: `mc`, `order`, `connect_order`, `teach_match`, `fill`, `investigate`, `write`. Cada um tem mecânica pura (`createState`, `reduce`, `isComplete`, `answerOf`, `evaluate`), renderizador em `Interactions.js` e tutorial em `tutorial/catalog.js`.
- Por ora, a identificação de erros é `investigate`, a construção por blocos ainda não existe, e a previsão de resultado ainda não existe. Ficam para a próxima rodada, junto com o restante do brief.

### Personagens e reações (seções 2 e 8)
- Arte real dos avatares em `art.js` (perfil1, perfil2, perfil3, perfil5), com falas por personagem.
- Reações: `correct`, `correct_hint`, `wrong`, `wrong_link`, `wrong_again` (erro recorrente: dois erros seguidos) e `mastery` (domínio: três acertos seguidos sem dica). A função `reactionFor` é pura e testada. As sequências ficam em `ref` na aula e não entram na evidência.
- Não há arte com expressões diferentes: cada avatar é uma pose só. As expressões são indicadas por falas e pela escolha de reação, não por rostos diferentes.

### Visual (seção 3)
- O `CodeFrame` do legado (cartão escuro com linha de título) já aparece em `fill`, `investigate` e `write`.
- O cabeçalho e a barra de progresso seguem o `ActivityShell`, que é diferente do banner do legado. Essa diferença não foi revertida nesta rodada.

### Testes (rodada)
- `test/fase1.test.mjs`: 73 testes, todos passando. Inclui reações, falas dos dois resultados novos, ausência de hex em `src/fase1` e isolamento dos tutoriais.
- Sintaxe (esbuild, JSX) confirmada para `LessonPlayer.js`, `characters.js` e o legado corrigido.

### Pendências reais
- Brief truncado: as seções 6 a 11 da versão anterior não vieram completas nos anexos. O complemento de 3 de novembro cobre as seções principais, mas sem o trecho final do critério de aceite.
- Repositório completo não acessível (sem conta GitHub). Módulos do legado ausentes no pacote.
- Interpretador ABC não está ligado à aula; `write` confere texto.
- Não foi executado no simulador ou no aparelho. Geometria, TalkBack e fonte grande continuam sem verificação.
- "CLÁUDIA" depende de confirmação: é outro personagem ou a Cátia?

## Evolução: personagens, reações e apresentação (rodada seguinte)

### O que mudou em relação à rodada anterior
- **Decisão de reação em um lugar só** (`src/fase1/coach.js`, novo, puro). `attemptReaction` recebe os fatos (dica, erro igual ao anterior, dificuldade na habilidade, recuperação depois de intervenção, tempo de resposta, sequências) e devolve o resultado. Antes, a `verify()` decidia isso sozinha e só considerava acerto/erro e sequências.
- **Prioridade explícita:** erro igual > dificuldade na habilidade > erro recorrente > erro comum. Acerto: recuperado > com dica > domínio > rápido > comum. Dica nunca conta como domínio nem como recuperação de forma autônoma.
- **Bug corrigido nas sequências:** a regra usa a sequência incluindo a resposta atual (antes ela recebia a anterior e o domínio só aparecia no quarto acerto).
- **Bug corrigido na fala:** o balão mostrava uma fala e o áudio lia outra, porque o feedback sorteava duas vezes. Agora a fala é sorteada uma vez (`feedback.line`) e é a mesma exibida e lida.
- **Novos resultados com falas de cada personagem:** `hint_2`, `hint_3` (dicas progressivas, sem entregar a resposta), `struggle` (dificuldade percebida), `recovered` (acertou sozinho depois de intervenção), `quick` (resposta rápida), `wrong_same` (repetiu o mesmo erro). Cada um tem expressão própria.
- **Movimento e ícone no personagem** (`CharacterStage`): quicar no acerto, tremer no erro, pulsar no domínio e na rapidez, inclinar na dica e na dificuldade. O ícone de estado (ex.: lâmpada, X, troféu) e o rótulo textual aparecem junto. Com "reduzir movimento", só ícone e rótulo ficam. O rótulo entra no texto que o leitor de tela lê.
- **Ajuda destacada na dificuldade:** quando o personagem percebe dificuldade, o botão "Ajuda: rever o tutorial" aparece no feedback, antes do "Próxima".
- **Desafios contextualizados:** cada atividade da sequência tem `scene`, uma cena curta na voz do personagem que a apresenta. Aparece na pergunta quando não há dica. Não repete as linhas do gabarito (teste). `validateItem` aceita o campo e recusa cena acima de 220 caracteres.
- **Indicador de progresso da trilha** (`ProgressDots`): um quadrado por atividade, com forma e ícone por estado (concluída, com ajuda, para rever, atual, a fazer). O resumo em texto é lido pelo leitor de tela.
- **Transição entre etapas** (`StageFade`): entrada suave ao trocar explicação, pergunta e feedback. Com "reduzir movimento", a troca é direta.

### Arquivos
- Novos: `src/fase1/coach.js`, `src/fase1/progressStates.js`, `src/fase1/components/ProgressDots.js`, `src/fase1/components/StageFade.js`.
- Alterados: `src/fase1/characters.js` (reação saiu daqui; novas expressões e falas), `src/fase1/LessonPlayer.js` (fatos e reação, fala única, dica por nível, cena, indicadores, transição, ajuda na dificuldade), `src/fase1/components/CharacterStage.js` (movimento, ícone, rótulo), `src/fase1/bank/items.js` (campo `scene` nas dez atividades), `src/fase1/bank/validateItem.js` (valida `scene`), `test/fase1.test.mjs`.

### Testes
- 103 testes passando (eram 48). Cobrem: precedência das reações, sequências com a resposta atual, cenário completo de um aluno que erra, recai e se recupera, helpers de histórico, movimento e rótulo de cada resultado, falas sem repetição e sem elogio no erro, sincronia entre balão e voz, cenas contextualizadas, estados dos indicadores e redução de movimento.
- Sintaxe (esbuild, JSX) em todos os arquivos de `src/fase1`; tokens `C.*` conferidos; nenhum hex em `src/fase1` (exceto o `art.js`, que só importa imagens).

### O que o aluno já vê (com a rota `fase1` e o app rodando)
- Na pergunta sem dica, o personagem apresenta o desafio com uma cena da loja.
- A dica muda de voz conforme o nível (a segunda é mais direta, a última avisa que mostra o caminho).
- Ao errar de novo a mesma coisa, o personagem reage ao erro repetido, não ao erro genérico.
- Depois de duas falhas na mesma habilidade, o personagem percebe e destaca a revisão do tutorial.
- Ao acertar depois de uma falha, o personagem reconhece a recuperação.
- Três acertos seguidos sem dica disparam a reação de domínio.
- Um quadrado por atividade mostra o que já foi feito, o que foi com ajuda e o que precisa rever.

### Não verificado / pendente
- Nada foi visto no aparelho. Animações, ícones e a geometria dos indicadores com fonte grande continuam por verificar.
- Estados de seleção, acerto e erro dos componentes compartilhados (`ResponseMC`, `ResponseOrder`) não foram alterados; as mudanças estão no palco, nos indicadores e no feedback.
- A avaliação de código (`write`) ainda confere texto; o interpretador ABC não é passado pela aula.
- O legado (`fases/fase1.js`) não recebeu esta rodada; continua com a correção da rodada anterior.
- Os imports que faltam (`store/useStore`, `activities/adaptive`, assets de perfil) estão no repositório real e não no snapshot. Não foi possível confirmá-los.

### Correção: "Cannot read property 'mode' of null" no tutorial
- Causa: o treino do tutorial (`TutorialRunner`) criava o estado no `useEffect`. Na primeira renderização de um passo, a `Interaction` recebia `null` e lia `state.mode`. Ao trocar de passo, a renderização também podia usar o estado do passo anterior.
- Correção: o estado guarda o número do passo (`{ step, state }`) e é derivado na renderização (`live`). A `Interaction` não renderiza sem estado.
- Testes de regressão: todo treino gera estado válido; o executor usa `live`; a interação tem a guarda.

## Rodada P0 — evidência honesta e planejador (ponto de situação)

### Feito e testado
- `src/fase1/mechanics/index.js`: `CLAIMED_LEVEL_BY_TYPE` + `claimedLevelFor()`. O tipo define o teto; acerto com dica ou após erro vale no máximo `recognition`. Nenhum tipo sustenta `transfer`.
- `src/fase1/coach.js`: `isAutonomous()` (acerto sem dica, sem erro prévio, sem revelação).
- `src/fase1/evidence.js` (novo): `buildRecord()` e `createEvidenceStore()`.
  - Id estável `sessão:atividade:tentativa`, sem duplicar ao regravar.
  - Leitura falhando bloqueia escrita. Dado corrompido vai para `abc.fase1.evidence.v1.corrupt` antes de sobrescrever.
  - Falha de gravação mantém pendências em memória e tenta de novo no `flush()`.
  - Sem AsyncStorage, status `memory` (nunca "salvo").
  - Falha de interação (`empty`, `incomplete`, `not_submitted`) é separada de erro de aprendizagem.
- `src/fase1/planner.js` (novo): `summarize`, `report`, `nextMove`, `hasConsistentMastery`.
  - Erro recorrente → variante da mesma habilidade, nunca a mesma questão.
  - Dica recorrente sem autonomia → intervenção com o tipo mais simples disponível.
  - Falha de interação → repetir a mesma atividade uma vez.
  - Domínio consistente exige transferência autônoma em dois dias. Hoje é sempre `false`.
- `src/fase1/LessonPlayer.js`: cada tentativa é gravada via `evidenceStore.append` (uma linha por tentativa, idempotente).
- `test/fase1.evidence.test.mjs` (novo): 20 testes com percursos simulados de quatro alunos e persistência com falhas de leitura, escrita e corrupção.

### Pendente (bloqueado por arquivos ausentes no snapshot)
- `session.js` importa `src/activities/adaptive/*`, que não está no ambiente. Por isso `pickNextItem` ainda usa `INTRO_SEQUENCE` como caminho principal. O planejador ainda não é chamado pela rota.
- Restauração da sessão ao reabrir o app: depende de `session.js` e do motor adaptativo.
- Desbloqueio no `TrailHub` e `useStore`: não estão no ambiente.
- Execução, previsão, investigação e modificação com o interpretador ABC: o interpretador não está no ambiente. O gancho `runProgram` existe em `evaluate.js`.
- `session.js` mapeia `empty` para `interpretation` e as demais falhas para `conceptual`. `evidence.js` usa `interaction` e `learning`. Os dois precisam ser unificados.
- Feedback que revela a resposta contar como dica nível 3.
- Acessibilidade (TalkBack, alternativas a arrastar e conectar), contraste e escala de texto: não verificados em dispositivo.

## Integração ao projeto completo (rodada atual)

Base: projeto completo recebido (`b5ebe224-AB_c_completo.zip`). Comparado com o snapshot da rodada
anterior antes de qualquer mudança: as versões mais novas do snapshot foram preservadas
(LessonPlayer, coach, mechanics, Interactions, TutorialRunner, evidence, planner).

### Feito e integrado ao código real
- **Persistência**: `learnerAdaptive` agora é gravado pela store (`useStore.partialize`). Antes não era.
  Armazenamento protegido em `src/lib/guardedStorage.js`: JSON corrompido vai para `.corrupt` antes de qualquer
  escrita; leitura falhando bloqueia escrita; gravação falhando é repetida com espera crescente.
- **Restauração**: `LessonPlayer` inicia a sessão com o estado persistido; `createFase1Session(restored)`.
  Ao reabrir, o estado é reconstruído a partir das tentativas (`normalizeLearnerState`).
- **Rota controlada pelo motor**: `LessonPlayer` → `session.pickNextItem` → `planner.nextMove` → `selectNext` (motor).
  A sequência fixa (`INTRO_SEQUENCE`) e a revisão antiga (mesma questão) saíram do caminho principal.
- **Planejador** (`src/fase1/planner.js`): camada fina sobre o motor. Converte a decisão em item, impede repetir
  uma atividade já respondida, trata falha de interação (repete uma vez), e ensina antes de cobrar.
- **Correções no motor** (`src/activities/adaptive`):
  - ordenação, papel e diagnóstico exigem compreensão (reconhecimento sozinho não satisfaz);
  - domínio consistente exige aplicação, dois dias diferentes e span ≥ 24 h (antes: 1 ms);
  - acerto com dica não conta para domínio;
  - catálogo do seletor inclui as atividades `f1-*` (papel derivado do tipo e do objetivo).
- **Desbloqueio**: `TrailHubScreen` e `LessonPlayer` só liberam o trecho com objetivos comprovados pelo motor,
  com estrelas e erros reais (`realTotals`). Os valores fixos `{stars:1, mistakes:0}` foram removidos.
- **Níveis**: nomes alinhados ao motor (`comprehension`, `consistent_mastery`). Antes, `understanding` seria
  ignorado em silêncio pelo `maxLevel` do motor.
- **Progresso**: barra mede habilidades comprovadas, não telas. Tela de conclusão lista o que foi comprovado.
- **Interpretador ABC**: atividades de escrita são executadas por `src/engine/abc.js`. `evaluateProgramWithAbc`
  lia `res.error`, mas o interpretador devolve `errors: [{line, message}]`; corrigido.

### Testes (o que cada um prova e o que não prova)
- `test/fase1.test.mjs` (113), `fase1.engine.test.mjs` (14), `fase1.evidence.test.mjs` (12),
  `fase1.interpreter.test.mjs` (4): regras e percursos com o banco real. São testes de módulo, sem UI.
- `test/fase1.persistence.test.mjs` (9): zustand real com `persist` e armazenamento em arquivo. "Fechar e reabrir" é
  outro processo Node lendo o mesmo arquivo. **Não é teste em aparelho**: não exercita o AsyncStorage nativo nem o
  ciclo de vida do Expo.
- Suítes do projeto que já passavam (`adaptiveEngine`, `adaptiveIntegration`, `j1Audit`, `observability`,
  `fase1Unified`) continuam passando após as mudanças de regra.
- Já falhavam antes desta rodada e não foram alteradas: `src/tests/pilotoM1Logic.test.js` (`require` em ESM),
  `src/tests/aiProxyValidate.test.mjs` (caminho `.js.js`), `src/tests/engine.test.js` (falta `jsep`).

### Bloqueio de conteúdo (decisão pendente do autor do conteúdo)
Com os tetos por tipo (regra de evidência), o banco atual não consegue completar a Fase 1 pelo motor:
- **ordenação**: 1 item (`f1-order-vitrine`, tipo `connect_order`), declara `recognition`. Não sustenta compreensão.
- **papel de início/fim**: `teach_match` e `mc`, teto `recognition`. Não sustentam compreensão.
- **transferência**: 1 item (`f1-transfer-caixa`, tipo `mc`), teto `recognition`. Nenhum item chega a transferência.
Resultado: a liberação fica bloqueada e a tela mostra o que falta. Opções: (a) itens de produção com compreensão
para ordenação e papel; (b) política de que `mc` com distratores de equívoco sustenta compreensão; (c) item de
transferência de produção em contexto novo. Não relaxei os tetos para liberar o caminho.

### Não feito
- P1 mecânicas: separação associação × ordenação, previsão de saída, execução, investigação, modificação,
  depuração. Só existem os tipos atuais.
- Acessibilidade (TalkBack, alternativas a gesto, contraste, escala, alvos de toque): não verificada em aparelho.
- Dica que revela a resposta contar como dica nível 3: não tratado.
- Teste de fechar e reabrir no aplicativo real (Expo/aparelho).
- Acoplamento: `src/activities/adaptive/activityMeta.js` importa `src/fase1/bank/items.js`. Revisar a direção da dependência.
- Dependências: só `zustand@5.0.15` instalado (`--no-save`) para os testes. O restante do projeto (Expo etc.) não foi instalado.

## Rodada: banco completo, PRIMM e percursos (5 de novembro)

Esta rodada substitui as seções "Bloqueio de conteúdo" e "Não feito" da rodada anterior: o banco foi
completado pelo autor do código, sem relaxar tetos, e as mecânicas PRIMM estão ligadas à rota.

### Banco de atividades (22 itens; todos passam em `validateBank`)
- **Ordenação com compreensão**: `f1-order-fila`, `f1-order-contagem`, `f1-order-saida` (teto `comprehension`).
  Cada uma tem UMA ordem estrutural que produz a saída correta (verificado pelo ABC em `fase1.bank.test.mjs`).
- **Início e fim**: `f1-predict-inicio`, `f1-predict-fim` (previsão de saída; compreensão da função).
- **Previsão, modificação e depuração**: `f1-debug-troco`, `f1-debug-letreiro`, `f1-modify-saudacao`
  (teto `application`).
- **Transferência em contexto novo**: `f1-transfer-padaria` e `f1-transfer-livraria` (construção com
  `transferContext: true`). Não reaproveitam estrutura de tipos nem saída de outro item (testado). Só este
  teto alcança `transfer`.
- **Apoio** (`src/fase1/bank/itemsRemedy.js`): `f1-remedy-order` e `f1-remedy-teach`, dificuldade 1, declaram
  `recognition`, com o papel `remediation`. Entram SÓ quando o motor diagnostica equívoco recorrente (erros
  repetidos do mesmo tipo). Não entram no início nem como atividade comum. Acertar um apoio sozinho NÃO satisfaz objetivo.
- Mecânicas existentes não foram reclassificadas. `f1-order-vitrine` continua declarando `recognition`.

### Mecânicas e interação
- `predict`, `modify`, `debug`, `build` em `src/fase1/mechanics/advanced.js`, com verificação por
  comportamento (`programs.js` roda o ABC real e checa a estrutura, porque o ABC é leniente).
- Tetos em `src/fase1/mechanics/levels.js` (módulo próprio, sem ciclo com o índice).
- Views em `Interactions.js`: `PredictView`, `ModifyView`, `DebugView` (duas etapas: investigar, depois corrigir),
  `BuildView` (peças sem posições dadas; peça que quebra a estrutura é recusada com o motivo).
- **Execução real mostrada após a resposta** (`ExecutionPanel`): saída do ABC, erro de execução, e, na previsão,
  comparação com a previsão do aluno. Antes o resultado era calculado e não aparecia na tela.
- **Associação × ordenação**: `teach_match` é associação (reconhecimento); `order` e `connect_order` são ordenação
  (compreensão). Não se misturam na satisfação dos objetivos.
- **Códigos de equívoco reais**: a ordenação agora devolve `alg_not_first`, `ini_second`, `fim_last`, `cmd_outside`
  ou `cmd_middle` (antes devolvia só `order`). Sem isso, as intervenções por erro (`interventions.js`) nunca disparavam.

### PRIMM
- Sequência por tipo (`primm.js`): prever → executar → investigar → modificar → criar.
- Construção (`criar`) só é oferecida depois de uma tentativa em prever, executar, investigar ou modificar
  (`primmAllowed`, usado por `planner.nextMove`). Associação sozinha não libera construção.

### Feedback que revela a resposta conta como ajuda
- `bank/reveal.js`: detecta se a cena, a explicação, o exemplo, os cartões ou um erro contêm a resposta.
- `LessonPlayer.verify` usa `effectiveHintLevel`: leitura que revela a resposta vira ajuda nível 3; erro cujo
  feedback mostra a resposta faz o próximo acerto daquele item contar como ajuda.
- Gatilhos da rota (planner): apoio só por `recurring_misconception`. `needs_explanation` é o estado normal depois de um
  ensino guiado e não convoca apoio (decisão tomada nesta rodada, depois de um teste que mostrou o contrário).
- Hoje nenhum item do banco revela a resposta pela leitura ou pelo feedback (testado). A regra está ligada para
  conteúdo futuro. Única exceção por definição: `teach_match` é guiado.

### Percursos (testados com banco real e sessão real, `fase1.paths.test.mjs`)
- **Rápido** (acerta de primeira): conclui em 12 atividades, sem repetir e sem nenhum apoio. Só o primeiro
  exemplo guiado entra no início; não há apoio no caminho normal.
- **Dependente de dica**: nunca conclui; termina em lacuna; nenhuma tentativa com dica conta como autônoma.
- **Erra uma vez e acerta a seguinte**: conclui; o erro é de aprendizagem com código estrutural; a questão errada
  não volta; o apoio entra antes da cobrança e não conta como evidência.
- **Erra todas as ordenações e só aprende com o apoio**: não conclui; termina numa lacuna que pede intervenção do
  professor. Antes a lacuna dizia "mudar abordagem" sem atividade para isso; agora a razão é honesta.
- **Falha de interação**: repete uma vez e segue; não gera falha de aprendizagem no relatório.
- Tela final mostra o motivo da lacuna ("Próximo passo: …") quando não há liberação.

### Acessibilidade (o que foi feito e verificado por leitura e teste estático)
- Linhas de programa têm rótulo por linha; a linha que pode ser trocada é anunciada e tem o texto visível
  "pode trocar" (antes só havia cor).
- Controles: `ResponseMC` (papel de rádio, estado selecionado), linhas de depuração e peças de construção
  (papel de botão, estado de desativado, alvo mínimo de 44). Botão "Voltar" de depuração com rótulo.
- Redução de movimento: tremor (`ShakeBox`) usa `useReduceMotion`.
- Contraste: pares usados em textos novos calculados e travados em teste (mínimo 4,5:1). Dois pares que
  falhavam foram corrigidos (saída real sobre fundo de código; rótulo sobre linha destacada).
- Nenhum literal de cor (#hex) nos arquivos novos ou alterados (teste).

### Testes desta rodada
- `test/fase1.bank.test.mjs` (22): validade, cobertura por evidência, ordem única verificada pelo ABC,
  transferência em contexto novo, teto de evidência, regra de ajuda.
- `test/fase1.mechanics2.test.mjs` (20): prever, modificar, depurar, construir: acertos, erros, dicas, reinício.
- `test/fase1.paths.test.mjs` (21): percursos listados acima, com ordenação avaliada pela mecânica real.
- `test/fase1.a11y.test.mjs` (26): rótulos, papéis, alvos, redução de movimento, contraste, tokens.
- `test/fase1.test.mjs` (113, com tutoriais de prever/modificar/depurar/construir), `fase1.engine` (14),
  `fase1.evidence` (12), `fase1.interpreter` (4), `fase1.persistence` (9): todos passam.
- Total Fase 1: 241 testes, 0 falhas. Suítes do projeto `adaptiveEngine`, `adaptiveIntegration`, `j1Audit`,
  `observability`, `fase1Unified`, `engine.test.js` (73) passam. Pré-existentes que continuam falhando:
  `pilotoM1Logic.test.js` (`require` em ESM) e `aiProxyValidate.test.mjs` (caminho `.js.js`).
- Sintaxe verificada com esbuild nos arquivos alterados; `check_tokens.mjs` ok.

### Fora da Fase 1 (alterações mínimas)
- `src/activities/TrailHubScreen.js`: uma linha, `finishPhase('fase1', realTotals(state))`.
- `src/store/useStore.js`: persistência de `learnerAdaptive`, armazenamento protegido e normalização na reidratação.
  O armazenamento protegido é transparente para os dados das outras fases.
- Fases 2–4, Speed Run e Sem rede: nenhuma alteração.

### Validação física pendente (não feita aqui)
- TalkBack: ordem de foco, anúncio de "pode trocar", anúncio do resultado da execução real.
- Escala de fonte do sistema (200%): o `ExecutionPanel` e o `BuildView` usam altura mínima, não fixa; falta ver
  no aparelho se a saída longa quebra bem.
- Contraste no aparelho (os cálculos são dos tokens, não dos pixels).
- Redução de movimento real (o hook responde ao sistema; não foi testado no aparelho).
- Alvos de toque nas peças de construção em tela pequena.
- Fechar e reabrir no app Expo, com AsyncStorage nativo (o teste de reabertura é por processo Node).
- Renderização das views novas: não há teste de renderização React Native neste ambiente; as views foram
  verificadas por leitura, sintaxe e teste estático.

### Limitações que permanecem
- Ordenação tem três atividades de compreensão. Um aluno que erra as três e só aprende no apoio não tem item novo
  para comprovar: a lacuna pede intervenção do professor (decisão de conteúdo, não de critério).
- Reações dos personagens não têm falas específicas para prever, modificar, depurar e construir; usam as falas
  gerais de acerto, erro e apoio.
- A tela final mostra o motivo da lacuna e o estado por objetivo, mas não lista as atividades que faltam.
- O ABC é leniente (escreval fora de inicio/fim é ignorado; fim ausente não é erro). A estrutura é verificada pelas
  mecânicas; os itens não dependem dessa leniência.
- Sem teste de interface: `LessonPlayer` e `Interactions` não são exercitados por renderização.
