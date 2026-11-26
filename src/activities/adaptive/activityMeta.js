


export const ACTIVITY_META = {
  'm1-estrutura-ensinar-01': {
    id: 'm1-estrutura-ensinar-01',
    objectiveIds: ['obj-m1-structure-roles', 'obj-m1-structure-order'],
    primaryConceptIds: ['concept-program-structure', 'concept-inicio-role', 'concept-fim-role', 'concept-commands-between'],
    roles: ['guided_example', 'comprehension', 'recognition'],
    approach: 'teach_then_match_roles',
    alternativesFor: [],
  },
  'piloto-m1-estrutura-01': {
    id: 'piloto-m1-estrutura-01',
    objectiveIds: ['obj-m1-structure-order', 'obj-m1-structure-roles'],
    primaryConceptIds: ['concept-program-structure', 'concept-inicio-role'],
    roles: ['recognition', 'comprehension'],
    approach: 'order_and_role_inicio',
    alternativesFor: [],
  },
  'piloto-m1-estrutura-02': {
    id: 'piloto-m1-estrutura-02',
    objectiveIds: ['obj-m1-structure-diagnose', 'obj-m1-structure-roles'],
    primaryConceptIds: ['concept-fim-role', 'concept-commands-between'],
    roles: ['comprehension', 'diagnosis'],
    approach: 'diagnose_fim_before_command',
    alternativesFor: ['piloto-m1-estrutura-01'],
  },
  'm1-estrutura-construir-01': {
    id: 'm1-estrutura-construir-01',
    objectiveIds: ['obj-m1-structure-apply', 'obj-m1-structure-diagnose'],
    primaryConceptIds: ['concept-fim-role', 'concept-commands-between', 'concept-program-structure'],
    roles: ['application', 'diagnosis'],
    approach: 'build_incomplete_placar',
    alternativesFor: ['m1-estrutura-aplicar-01', 'piloto-m1-estrutura-02'],
  },
  'm1-estrutura-aplicar-01': {
    id: 'm1-estrutura-aplicar-01',
    objectiveIds: ['obj-m1-structure-apply'],
    primaryConceptIds: ['concept-program-structure', 'concept-commands-between'],
    roles: ['application'],
    approach: 'build_slots_estoque',
    alternativesFor: ['piloto-m1-estrutura-01'],
  },
  'm1-estrutura-transferir-01': {
    id: 'm1-estrutura-transferir-01',
    objectiveIds: ['obj-m1-structure-transfer'],
    primaryConceptIds: ['concept-program-structure', 'concept-inicio-role', 'concept-fim-role'],
    roles: ['transfer', 'comprehension'],
    approach: 'transfer_caixa_context',
    alternativesFor: ['piloto-m1-estrutura-01', 'piloto-m1-estrutura-02'],
  },
}


import { FASE1_ITEMS } from '../../fase1/bank/items.js'

const F1_ROLE_BY_OBJECTIVE = {
  'obj-m1-structure-apply': ['application'],
  'obj-m1-structure-transfer': ['transfer'],
}
const F1_ROLE_BY_TYPE = {
  teach_match: ['guided_example', 'recognition'],
  mc: ['recognition'],
  order: ['comprehension', 'diagnosis'],
  connect_order: ['comprehension', 'diagnosis'],
  investigate: ['comprehension', 'diagnosis'],
  fill: ['application'],
  write: ['application'],
  predict: ['comprehension'],
  modify: ['application'],
  debug: ['application', 'diagnosis'],
  build: ['application'],
}

for (const item of FASE1_ITEMS) {
  ACTIVITY_META[item.id] = {
    id: item.id,
    objectiveIds: [item.objectiveId],
    primaryConceptIds: item.conceptIds || [],
    roles: item.remediation
      ? ['remediation', 'recognition']
      : F1_ROLE_BY_OBJECTIVE[item.objectiveId] || F1_ROLE_BY_TYPE[item.type] || ['recognition'],
    approach: item.type,
    alternativesFor: [],
  }
}

export function getActivityMeta(id) {
  return ACTIVITY_META[id] || null
}

export function activitiesForConcept(conceptId) {
  return Object.values(ACTIVITY_META).filter((m) =>
    (m.primaryConceptIds || []).includes(conceptId)
  )
}

export function activitiesForObjective(objectiveId) {
  return Object.values(ACTIVITY_META).filter((m) =>
    (m.objectiveIds || []).includes(objectiveId)
  )
}
