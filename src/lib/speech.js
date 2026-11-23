/**
 * Leitor de missões do próprio app (pt-BR), usando a síntese de voz do dispositivo.
 * A narração é montada a partir dos dados da missão para incluir contexto, objetivo,
 * objetivos visuais e instruções — não apenas o título e o diálogo do personagem.
 */
let S = null
try {
  S = require('expo-speech')
} catch (_) {}

export const speechAvailable = !!S

const DEFAULT_LANGUAGE = 'pt-BR'
const SPEECH_RATE = 0.92
const SENTENCE_PAUSE_MS = 260

let voicePromise
let sequenceId = 0
let pauseTimer = null

const plain = (value) =>
  String(value ?? '')
    .replace(/[\r\n]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

function codeForSpeech(code) {
  return plain(code)
    .replace(/<-/g, ' recebe ')
    .replace(/>=/g, ' maior ou igual a ')
    .replace(/<=/g, ' menor ou igual a ')
    .replace(/==/g, ' igual a ')
    .replace(/!=/g, ' diferente de ')
    .replace(/\*/g, ' vezes ')
    .replace(/\+/g, ' mais ')
    .replace(/\//g, ' dividido por ')
    .replace(/→/g, ' para ')
    .replace(/\s+/g, ' ')
    .trim()
}

const ACTIVITY_DESCRIPTIONS = {
  order: 'Na área de atividade, as linhas do programa precisam ser organizadas. Você pode arrastar cada linha ou usar os controles de movimentação. Ao terminar, toque em Verificar.',
  fill: 'Na área de atividade, há espaços vazios no código. Toque em cada espaço e escolha a peça que completa a instrução.',
  investigate: 'Na área de atividade, examine as linhas ou os cenários e selecione o ponto que está causando o problema.',
  write: 'Na área de atividade, escreva o comando solicitado no editor. Depois, toque em Verificar para testar a resposta.',
  label: 'Na área de atividade, investigue como as informações são apresentadas e organize a saída para que os dados fiquem claros.',
  cart: 'Na área de atividade, calcule o valor total considerando o preço e a quantidade e confira o resumo do pedido.',
  debug: 'Na área de atividade, acompanhe a execução passo a passo, observe os valores das variáveis e corrija o cálculo.',
  free: 'Na área de atividade, use o editor para corrigir o programa e execute os testes com diferentes quantidades.',
  promo: 'Na área de atividade, investigue os pedidos e monte a condição que determina quando o desconto deve ser aplicado.',
  lab: 'Na área de atividade, teste os cenários indicados e ajuste a condição para tratar corretamente os limites.',
  sim: 'Na área de atividade, simule as combinações apresentadas e corrija a regra que controla o resultado.',
  hub: 'Na área de atividade, analise os incidentes apresentados, escolha as correções e teste os resultados.',
  replay: 'Na área de atividade, revise a gravação da sessão e identifique o que provocou o problema.',
  voz: 'Na área de atividade, analise as interações por voz e escolha respostas que confirmem a intenção da pessoa.',
  avisos: 'Na área de atividade, associe cada aviso à situação correta e revise a comunicação com o leitor de tela.',
  visual: 'Na área de atividade, ajuste o tamanho do texto, o contraste e a área do botão, verificando o resultado visual.',
  final: 'Na área de atividade, priorize os relatos, aplique as correções e teste os cenários antes de liberar a loja.',
}

export function buildMissionNarration({ phase, missionNumber, totalMissions, mission, focusMode = false }) {
  if (!mission) return ''

  const parts = []
  const phaseLabel = phase ? `Fase ${phase}` : 'Missão'
  const progress = missionNumber && totalMissions
    ? `, missão ${missionNumber} de ${totalMissions}`
    : ''
  parts.push(`${phaseLabel}${progress}.`)

  if (mission.title) parts.push(/[.!?…]$/.test(plain(mission.title)) ? plain(mission.title) : plain(mission.title) + '.')
  if (mission.time) parts.push(`Horário do chamado: ${mission.time}.`)
  if (mission.mech) parts.push(`Tipo de atividade: ${plain(mission.mech)}.`)

  if (!focusMode) {
    if (Array.isArray(mission.talk) && mission.talk.length) {
      mission.talk.forEach((line) => {
        const speaker = plain(line?.label || '')
        const words = plain(line?.text || '')
        if (words) parts.push(`${speaker ? speaker + ' diz: ' : ''}${words}`)
      })
    } else if (mission.say) {
      const speaker = plain(mission.label || '')
      parts.push(`${speaker ? speaker + ' diz: ' : ''}${plain(mission.say)}`)
    }
  }

  if (mission.task) {
    parts.push(`Sua missão é a seguinte: ${plain(mission.task)}`)
  } else if (mission.objective) {
    parts.push(`Seu objetivo é: ${plain(mission.objective)}`)
  }

  const goals = Array.isArray(mission.goals)
    ? mission.goals.map((goal) => plain(goal?.label).replace(/\s*→\s*/g, ' para ')).filter(Boolean)
    : []
  if (goals.length) {
    parts.push(`A estrutura da atividade destaca estes objetivos: ${goals.join('; ')}.`)
  }

  const steps = Array.isArray(mission.steps) ? mission.steps : []
  const instructionLines = steps
    .map((step, index) => {
      const title = plain(step?.title)
      const code = step?.code ? codeForSpeech(step.code) : ''
      if (!title && !code) return ''
      return `Passo ${index + 1}: ${title}${code ? `. Exemplo de código: ${code}` : ''}.`
    })
    .filter(Boolean)
  if (instructionLines.length) {
    parts.push(`Orientações para realizar a atividade: ${instructionLines.join(' ')}`)
  }

  const activity = ACTIVITY_DESCRIPTIONS[mission.kind]
  if (activity) parts.push(activity)

  const hintCount = Array.isArray(mission.hints) ? mission.hints.length : mission.hint ? 1 : 0
  if (hintCount) {
    parts.push(hintCount === 1
      ? 'Há uma dica disponível para esta missão.'
      : `Há ${hintCount} dicas disponíveis para esta missão.`)
  }

  return parts.join(' ')
}

const clean = (text) =>
  String(text || '')
    .replace(/[\u{1F000}-\u{1FAFF}\u{2190}-\u{21FF}\u{2600}-\u{27BF}\u{FE0F}]/gu, ' ')
    .replace(/\r/g, '')
    .replace(/[\t ]+/g, ' ')
    .replace(/\n{2,}/g, '. ')
    .replace(/\n/g, ', ')
    .replace(/\s+([,.;!?])/g, '$1')
    .replace(/([,;:])(?=\S)/g, '$1 ')
    .replace(/([.!?])(?=\S)/g, '$1 ')
    .replace(/\s+/g, ' ')
    .trim()

const splitSentences = (text) => {
  const decimalSafe = text.replace(/(\d)\.(\d)/g, '$1\uE000$2')
  const parts = decimalSafe.match(/[^.!?…]+[.!?…]*/g) || [decimalSafe]
  return parts
    .map((part) => part.replace(/\uE000/g, '.').trim())
    .filter(Boolean)
}

async function getPreferredVoice() {
  if (!S?.getAvailableVoicesAsync) return null
  if (voicePromise) return voicePromise

  voicePromise = S.getAvailableVoicesAsync()
    .then((voices) => {
      const brazilianPortuguese = (voices || [])
        .filter((voice) => /^pt[-_]br(?:$|[-_])/i.test(voice.language || ''))
        .map((voice) => {
          const description = `${voice.name || ''} ${voice.identifier || ''}`
          let score = 0
          if (String(voice.quality || '').toLowerCase() === 'enhanced') score += 6
          if (/neural|natural|premium|enhanced/i.test(description)) score += 3
          if (/local|offline|installed|device|built.?in/i.test(description)) score += 5
          if (/network|online|cloud/i.test(description)) score -= 7
          if (/google|luciana|francisca|thalita|maria|brasil|brazil/i.test(description)) score += 1
          if (/compact|e.?speak/i.test(description)) score -= 3
          return { voice, score }
        })
        .sort((a, b) => b.score - a.score)

      const preferred = brazilianPortuguese[0]?.voice
      return preferred?.identifier || preferred?.voiceURI || null
    })
    .catch(() => null)

  return voicePromise
}

export function speak(text, onEnd) {
  if (!S) return false

  const cleanedText = clean(text)
  const sentences = splitSentences(cleanedText)
  if (!sentences.length) return false

  stopSpeech()
  const mine = sequenceId
  let index = 0
  let finished = false

  const finish = () => {
    if (mine !== sequenceId || finished) return
    finished = true
    if (pauseTimer) {
      clearTimeout(pauseTimer)
      pauseTimer = null
    }
    onEnd?.()
  }

  const playNext = (voice) => {
    if (mine !== sequenceId) return
    if (index >= sentences.length) {
      finish()
      return
    }

    const options = {
      language: DEFAULT_LANGUAGE,
      rate: SPEECH_RATE,
      pitch: 1.0,
      volume: 1.0,
      onDone: () => {
        if (mine !== sequenceId) return
        pauseTimer = setTimeout(() => playNext(voice), SENTENCE_PAUSE_MS)
      },
      onStopped: finish,
      onError: finish,
    }
    if (voice) options.voice = voice

    try {
      S.speak(sentences[index++], options)
    } catch (_) {
      finish()
    }
  }

  getPreferredVoice().then((voice) => {
    if (mine === sequenceId) playNext(voice)
  })
  return true
}

export function stopSpeech() {
  sequenceId += 1
  if (pauseTimer) {
    clearTimeout(pauseTimer)
    pauseTimer = null
  }
  try {
    S?.stop()
  } catch (_) {}
}
