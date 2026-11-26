


export const JOURNEY_SEGMENTS = [
  {
    id: 'j1-estrutura',
    title: 'Primeiros programas',
    subtitle: 'Ordem, inicio/fim e montar o primeiro programa',
    modules: ['M0', 'M1'],

    objectiveIds: [
      'obj-m1-structure-order',
      'obj-m1-structure-roles',
      'obj-m1-structure-diagnose',
      'obj-m1-structure-apply',
      'obj-m1-structure-transfer',
    ],
    phaseKey: 'fase1',
    status: 'adaptive',
    legacyRoute: 'fase1_legacy',
    notes:
      'J1 inclui ensino guiado (m1-estrutura-ensinar-01), ordem, diagnóstico, aplicação e transferência. Missões fill/investigate/write da Fase 1 antiga são M2/M4 → j2.',
  },
  {
    id: 'j2-dados',
    title: 'Dados da loja',
    subtitle: 'Variáveis, expressões e entrada/saída',
    modules: ['M2', 'M3', 'M4'],
    objectiveIds: [],
    phaseKey: 'fase2',
    status: 'legacy',
    legacyRoute: 'fase2',
    notes:
      'Agrupa M2/M3/M4 na jornada, mas no motor futuro cada um deve ter objetivos e evidências SEPARADOS (variável ≠ operador ≠ leia/escreval). Dependência de entrada: j1. Não implementar J2 nesta etapa.',
  },
  {
    id: 'j3-decisoes',
    title: 'Decisões da loja',
    subtitle: 'Condicionais e operadores lógicos',
    modules: ['M5'],
    objectiveIds: [],
    phaseKey: 'fase3',
    status: 'legacy',
    legacyRoute: 'fase3',
    notes: 'Pré-requisito: j2 (variável e expressão).',
  },
  {
    id: 'j4-repetir-modular',
    title: 'Repetir e organizar',
    subtitle: 'Laços, funções e depuração',
    modules: ['M6', 'M7'],
    objectiveIds: [],
    phaseKey: 'fase4',
    status: 'legacy',
    legacyRoute: 'fase4',
    notes:
      'M6 e M7 no mesmo segmento de mapa, com objetivos independentes no motor (laço ≠ função). M7 desejável para M8 (P17).',
  },
  {
    id: 'j5-para-c',
    title: 'Para C',
    subtitle: 'Transferência da lógica Portugol → C',
    modules: ['M8'],
    objectiveIds: [],
    phaseKey: null,
    status: 'planned',
    legacyRoute: null,
    notes: 'Não existe como fase antiga isolada; introduzir após preparo (P17).',
  },
]

export function getSegment(id) {
  return JOURNEY_SEGMENTS.find((s) => s.id === id) || null
}

export function getSegmentByPhaseKey(phaseKey) {
  return JOURNEY_SEGMENTS.find((s) => s.phaseKey === phaseKey) || null
}

export function adaptiveSegments() {
  return JOURNEY_SEGMENTS.filter((s) => s.status === 'adaptive')
}


export const MODE_ROLES = {
  mainJourney: {
    role: 'ensino_e_evidencia',
    description:
      'Ensinar conceitos, diagnosticar dificuldades e avançar por evidências (P12). Adaptativo por conceito.',
  },
  speedRun: {
    role: 'fluencia_opcional',
    description:
      'Prática cronometrada de reconhecimento/fluência em conceitos já trabalhados na jornada. Não primeira exposição. Tempo/combo/XP ≠ domínio.',
    gates: 'Somente objetivos com evidência mínima de reconhecimento/compreensão na jornada (quando integrado).',
    a11y: 'Alternativa sem pressão de tempo deve existir no ecossistema (jornada ou modo revisão); não penalizar quem evita cronômetro.',
  },
  semRede: {
    role: 'pratica_adaptativa_complementar',
    description:
      'Sessões curtas de prática com banco próprio (vale2). Complementa; não substitui ensino da jornada. Pode no futuro compartilhar conceitos com o motor, sem misturar XP com domínio.',
    integration: 'Manter independente nesta etapa; ponte de evidências só após validação de j1.',
  },
}
