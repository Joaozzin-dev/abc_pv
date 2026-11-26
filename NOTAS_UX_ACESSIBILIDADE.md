# Notas — Reformulação de UX e acessibilidade (AB.c)

Aplica o prompt de reformulação (público surdo, cognição acessível, sem personagens decorativos).
Escopo: interação, navegação, interface e acessibilidade. Lógica de negócio, exercícios, avaliação,
progressão, registros e estrutura de dados não foram alterados.

## O que mudou

### 1. Login (`src/screens/login.js`): restaurado ao original
- A versão com 2 passos ficou com muito conteúdo por tela. Voltou o cadastro original, com as telas e as validações de antes.
- O mascote da boas-vindas voltou junto, porque faz parte do arquivo original.

### 2. Jornada (`src/screens/JourneyScreen.js`)
- Removidos: Duo flutuante com balão de fala, céu noturno de estrelas, estrelas piscando nos nós concluídos, mascote na folha de revisão.
- O hero de revisão virou um botão com ícone de revisão. O badge "!" fica fixo (não pisca).
- Abrir um desafio não espera mais ~0,6 s de comemoração.

### 3. Carregamento (`src/screens/LoadingScreen.js`): restaurado ao original
- Barra em U-N-B, percentual, status e frases voltaram como estavam.
- O mascote, o céu de estrelas e o cursor piscando voltaram junto, porque também fazem parte do arquivo original.

### 4. Aula da Fase 1 (`src/fase1/components/CharacterStage.js`)
- O palco com rosto pixelado e reações animadas virou um **cartão de orientação**: texto grande, estado em rótulo com ícone (nunca só cor) e botão "Ouvir".
- Props mantidas, então `LessonPlayer` e `TutorialRunner` não mudaram.

### 5. Contraste (rodada 3)
- `src/lib/contrast.js`: função `readableOn`, que escurece uma cor só quando ela não chega a 4,5:1 sobre o fundo.
- Na Jornada, a etiqueta da fase ("FASE", "EM ANDAMENTO") usava a cor da fase crua. Na fase 1 (amarelo) o contraste era 1,9:1 sobre o card claro. Agora usa `readableOn`.
- Medido: a paleta clara já passa nos pares principais de texto, e o tema escuro também.

### 6. Sem som e foco (rodada 2)
- **Nenhum som do jogo.** `lib/sounds.js`, `lib/bgm.js`, `fase1/sfx.js`, `lib/speech.js` e `fase1/speech.js` viraram no-op, com as mesmas exportações. Nenhum arquivo de áudio é carregado. O botão "Ouvir" (`lib/ListenButton.js`) não renderiza nada.
- **Perfil:** saíram os switches "Som e música", "Ler missões em voz alta" e "Reduzir animações". A seção "Ouvir e sentir" virou "Feedback sem som", com a vibração.
- **Vibração ligada por padrão** (`lib/haptics.js`), como substituto do som para surdez. Quem já tinha o ajuste salvo mantém o próprio valor.
- **Animações sempre reduzidas**: `useReduceMotion` retorna `true` e o Perfil força `reduce: true`. Isso desliga a seta que quica e a "marcha" da trilha.
- **Modo foco ligado por padrão**: nas fases 2 a 4, mostra só o essencial da missão. Quem já tinha o ajuste salvo mantém o próprio valor.
- Testes: 255 de 255 passando (com `zustand` temporário). Os novos cobrem o silêncio dos módulos, o Perfil e os padrões.

## O que foi preservado
- Mecânicas, correção, tutoriais, evidência adaptativa, progressão e persistência: intactos.
- Falas dos personagens continuam sendo sorteadas do mesmo banco (`characters.js`); só deixaram de aparecer como rosto.
- Perfil: os avatares escolhidos pelo usuário (incluindo o Duo) foram mantidos, porque são identidade escolhida, não decoração.

## Testes
- `test/*.test.mjs`: 241 testes, 241 passando (com `zustand` instalado; sem ele, 9 são cancelados por falta do pacote).
- `test/ux.redesign.test.mjs` (novo): 10 verificações estáticas da reformulação.
- `src/tests/*.test.mjs`: mesmos resultados antes e depois. `aiProxyValidate` e `fase1Paths` já falhavam no zip original.
- Sintaxe JSX dos arquivos alterados verificada com esbuild.
- **Não verificado em aparelho**: não há runtime Expo neste ambiente. Testar no Android (TalkBack, escala de fonte, contraste) antes de publicar.

## Pendente (não feito nesta etapa)
- **Libras**: incorporar vídeos em Libras depende de produção de conteúdo; não implementado.
- **Fases 2 a 4**: têm sons e animações próprios que não foram revisados linha a linha. Como usam os módulos de som e o `reduce` centralizados, ficam silenciosas e sem loops, mas ainda não foram testadas em aparelho.
- **Estilo pixelado**: botões e caixas continuam com cantos em degrau e sombra dura. Achatar o estilo é a próxima decisão visual.
- **Telas legadas**: `src/legacy_fases/` não é usada pela Jornada e não foi revisada.
- **Decisão de produto**: o NOTAS_REDESIGN_FASE1.md previa "presença visual no palco" para os personagens. Esta reformulação a substitui. Se os personagens precisarem voltar como identidade, a decisão é sua.


## Rodada 6 (segunda reformulação) — estado atual

Esta seção vale para o que for diferente das seções anteriores.

- **Login**: o cadastro passou a ter uma decisão por tela (`SIGNUP_SCREENS`: identidade, senha, idade, responsável (só menor de 14), estudos, aceite). Cada tela valida só os próprios campos (`validateStep`). Entrar continua em uma tela. As validações de segurança são as mesmas de antes. Testado por lógica (`test/ux.redesign.test.mjs`), não visualmente.
- **Carregamento**: a barra segue o progresso real do boot (`progress` vindo de `useAppBootstrap`, passado por `Root.js`). Não há mais temporizador que sobe até 96% nem espera mínima (`MIN_MS = 0`). Percentual, frases e status foram mantidos.
- **Cores**: `muted` (claro) foi para `#4F615D` e `primary` (escuro) para `#66AD91`, para atingir 4,5:1 sobre os fundos. O cartão de etiqueta da Jornada usa `readableOn`, que escurece a cor da fase quando ela não chega a 4,5:1 sobre o papel.
- **Fase 4 (Laboratório de voz)**: o áudio foi retirado. Não há mais `expo-speech`, `expo-audio` nem os assets de voz. A fala registrada aparece como transcrição completa, com a etiqueta "FALA REGISTRADA". Os textos que pediam para ouvir foram trocados por instruções de leitura.
- **Cartão de orientação**: sem personagem nem animação. O estado vem em rótulo e ícone, nunca só em cor.

### Ainda não feito

- Fases 2 e 3 (`src/fases/fase2.js`, `fase3.js`) não foram reformuladas nas mecânicas. Os áudios delas já estão zerados nos módulos compartilhados, mas a estrutura das atividades não foi revisada.
- Telas com cores fixas (`ValeSilencioScreen.js`, `TreinoScreen.js`) ainda não foram auditadas com o medidor de contraste.
- A cor de texto do capítulo Vale 2 (rosa) fica em torno de 3,5:1 sobre o papel e ainda não foi tratada na origem.
- Não houve teste visual em aparelho: nenhuma tela foi renderizada.
