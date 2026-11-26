

export const EVIDENCE_LEVELS = [
  'none',
  'recognition',
  'comprehension',
  'application',
  'transfer',
  'consistent_mastery',
]


export const LEARNING_OBJECTIVES = {
  'obj-m1-structure-order': {
    id: 'obj-m1-structure-order',
    phase: 'fase1',
    module: 'M1',
    conceptIds: ['concept-program-structure', 'concept-inicio-role'],
    title: 'Ordenar a estrutura mínima de um programa',
    description: 'Colocar algoritmo, inicio, comandos e fim na ordem correta.',
  },
  'obj-m1-structure-roles': {
    id: 'obj-m1-structure-roles',
    phase: 'fase1',
    module: 'M1',
    conceptIds: ['concept-inicio-role', 'concept-fim-role'],
    title: 'Explicar o papel dos delimitadores inicio/fim',
    description: 'Distinguir nomear, abrir execução, comandar e encerrar.',
  },
  'obj-m1-structure-diagnose': {
    id: 'obj-m1-structure-diagnose',
    phase: 'fase1',
    module: 'M1',
    conceptIds: ['concept-fim-role', 'concept-commands-between'],
    title: 'Diagnosticar ordem inválida (fim antes do comando)',
    description: 'Identificar quando um comando fica fora do bloco executável.',
  },
  'obj-m1-structure-apply': {
    id: 'obj-m1-structure-apply',
    phase: 'fase1',
    module: 'M1',
    conceptIds: ['concept-program-structure', 'concept-commands-between'],
    title: 'Aplicar a estrutura montando um programa',
    description: 'Construir a sequência mínima em um pedido da loja (estoque).',
  },
  'obj-m1-structure-transfer': {
    id: 'obj-m1-structure-transfer',
    phase: 'fase1',
    module: 'M1',
    conceptIds: ['concept-program-structure', 'concept-inicio-role', 'concept-fim-role'],
    title: 'Transferir a estrutura para outro contexto',
    description: 'Reconhecer e corrigir estrutura no caixa, não na vitrine.',
  },
}

export const CONCEPTS = {
  'concept-program-structure': {
    id: 'concept-program-structure',
    module: 'M1',
    phase: 'fase1',
    title: 'Estrutura de programa',
    relatedMisconceptions: ['order_irrelevant', 'esc_first'],
  },
  'concept-inicio-role': {
    id: 'concept-inicio-role',
    module: 'M1',
    phase: 'fase1',
    title: 'Papel de inicio',
    relatedMisconceptions: ['inicio_names', 'inicio_prints', 'inicio_ends'],
  },
  'concept-fim-role': {
    id: 'concept-fim-role',
    module: 'M1',
    phase: 'fase1',
    title: 'Papel de fim',
    relatedMisconceptions: ['fim_before_cmd', 'order_irrelevant'],
  },
  'concept-commands-between': {
    id: 'concept-commands-between',
    module: 'M1',
    phase: 'fase1',
    title: 'Comandos entre inicio e fim',
    relatedMisconceptions: ['fim_before_cmd', 'esc_first'],
  },
}

export const PHASE_OBJECTIVE_ORDER = {
  fase1: [
    'obj-m1-structure-order',
    'obj-m1-structure-roles',
    'obj-m1-structure-diagnose',
    'obj-m1-structure-apply',
    'obj-m1-structure-transfer',
  ],
}

export function getObjective(id) {
  return LEARNING_OBJECTIVES[id] || null
}

export function getConcept(id) {
  return CONCEPTS[id] || null
}

export function objectivesForPhase(phase) {
  const order = PHASE_OBJECTIVE_ORDER[phase] || []
  return order.map((id) => LEARNING_OBJECTIVES[id]).filter(Boolean)
}
