

import { getActivityMeta, activitiesForObjective } from './activityMeta.js'
import { diagnoseConcept } from './diagnosis.js'
import { PHASE_OBJECTIVE_ORDER, getObjective } from './concepts.js'
import { isObjectiveSatisfied, arePhaseObjectivesSatisfied } from './progression.js'
import { preferredApproachesForError } from './interventions.js'

const DEFAULT_AVAILABLE = [
  'm1-estrutura-ensinar-01',
  'piloto-m1-estrutura-01',
  'piloto-m1-estrutura-02',
  'm1-estrutura-construir-01',
  'm1-estrutura-aplicar-01',
  'm1-estrutura-transferir-01',
]


export function selectNext(state, opts = {}) {
  const phase = opts.phase || 'fase1'
  const available = new Set(opts.availableActivityIds || DEFAULT_AVAILABLE)
  const objectiveOrder = PHASE_OBJECTIVE_ORDER[phase] || []

  if (arePhaseObjectivesSatisfied(state, objectiveOrder)) {
    return {
      action: 'phase_objectives_satisfied',
      activityId: null,
      objectiveId: null,
      reason:
        'Todos os objetivos desta fase têm evidência autônoma mínima (incl. aplicação e transferência quando exigidas). Catálogo esgotado não foi usado como critério.',
      mapUnlockOk: true,
    }
  }

  for (const objectiveId of objectiveOrder) {
    if (isObjectiveSatisfied(state, objectiveId)) continue

    const obj = getObjective(objectiveId)
    if (!obj) continue

    const diags = obj.conceptIds.map((cid) => diagnoseConcept(state, cid))
    const priority = pickPriorityDiagnosis(diags)
    const decision = pickActivityForDiagnosis(state, priority, available, objectiveId)

    if (decision.activityId) {
      return {
        action: 'assign_activity',
        activityId: decision.activityId,
        objectiveId,
        reason: decision.reason,
        diagnosis: priority,
        mapUnlockOk: false,
      }
    }

    return {
      action: 'catalog_gap',
      activityId: null,
      objectiveId,
      reason:
        'Objetivo incompleto (' +
        objectiveId +
        '); diagnóstico ' +
        priority.kind +
        '; não há atividade alternativa disponível. Isso NÃO significa domínio.',
      diagnosis: priority,
      mapUnlockOk: false,
    }
  }

  return {
    action: 'catalog_gap',
    activityId: null,
    objectiveId: null,
    reason: 'Não foi possível atribuir atividade nem declarar objetivos satisfeitos.',
    mapUnlockOk: false,
  }
}

function pickPriorityDiagnosis(diags) {
  const order = [
    'interaction_issue',
    'recurring_misconception',
    'hint_dependent',
    'needs_explanation',
    'needs_practice',
    'none',
    'ready_for_transfer',
    'mastered',
  ]
  return diags.slice().sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))[0]
}

function unusedFirst(state, ids) {
  const stats = state.activityStats || {}
  return ids.slice().sort((a, b) => (stats[a]?.attempts || 0) - (stats[b]?.attempts || 0))
}

function lastActivityForConcept(state, conceptId) {
  const ev = (state.attempts || [])
    .filter((e) => (e.conceptIds || []).includes(conceptId))
    .slice(-1)[0]
  return ev?.activityId || null
}

function pickActivityForDiagnosis(state, diagnosis, available, objectiveId) {
  const candidates = activitiesForObjective(objectiveId)
    .map((m) => m.id)
    .filter((id) => available.has(id))

  if (diagnosis.kind === 'interaction_issue') {
    return {
      activityId: null,
      reason:
        'Falha de interação/a11y — oferecer modo alternativo na mesma atividade; não registrar como equívoco conceitual nem empurrar novo item só por isso.',
    }
  }

  if (objectiveId === 'obj-m1-structure-apply') {
    const apps = unusedFirst(
      state,
      candidates.filter((id) => (getActivityMeta(id)?.roles || []).includes('application'))
    )
    return {
      activityId: apps[0] || null,
      reason: apps[0]
        ? 'Objetivo de aplicação — atividade de construção/prática.'
        : 'Falta atividade de aplicação no catálogo.',
    }
  }

  if (objectiveId === 'obj-m1-structure-transfer') {
    const tr = unusedFirst(
      state,
      candidates.filter((id) => (getActivityMeta(id)?.roles || []).includes('transfer'))
    )
    return {
      activityId: tr[0] || null,
      reason: tr[0]
        ? 'Objetivo de transferência — outro contexto.'
        : 'Falta atividade de transferência no catálogo.',
    }
  }

  if (diagnosis.kind === 'none') {
    const guided = unusedFirst(
      state,
      candidates.filter((id) => (getActivityMeta(id)?.roles || []).includes('guided_example'))
    )
    const intro = unusedFirst(
      state,
      candidates.filter((id) => {
        const r = getActivityMeta(id)?.roles || []
        return r.includes('recognition') || r.includes('comprehension')
      })
    )
    return {
      activityId: guided[0] || intro[0] || candidates[0] || null,
      reason: guided[0]
        ? 'Sem evidências — começar pelo ensino guiado do conceito.'
        : 'Sem evidências — iniciar com reconhecimento/compreensão.',
    }
  }

  if (diagnosis.kind === 'needs_explanation' || diagnosis.kind === 'recurring_misconception') {
    const last = lastActivityForConcept(state, diagnosis.conceptId)
    const lastApproach = last ? getActivityMeta(last)?.approach : null
    const recentCode = (diagnosis.misconceptionCodes || [])[0]
    const preferApp = preferredApproachesForError(recentCode)
    const byError = unusedFirst(
      state,
      candidates.filter((id) => {
        const m = getActivityMeta(id)
        return m && preferApp.includes(m.approach)
      })
    )
    const guided = unusedFirst(
      state,
      candidates.filter((id) => {
        const r = getActivityMeta(id)?.roles || []
        return r.includes('guided_example') || r.includes('remediation')
      })
    )
    const alt = unusedFirst(
      state,
      candidates.filter((id) => {
        const m = getActivityMeta(id)
        if (!m) return false
        if (lastApproach && m.approach === lastApproach) return false
        return true
      })
    )
    const pick =
      byError[0] ||
      guided[0] ||
      alt[0] ||
      unusedFirst(state, candidates.filter((id) => id !== last))[0] ||
      null
    const reason = pick
      ? diagnosis.kind === 'recurring_misconception'
        ? 'Equívoco recorrente — mudar abordagem (ensino guiado ou outro formato).'
        : 'Precisa de explicação — priorizar ensino guiado ou diagnóstico alternativo.'
      : 'Sem atividade de apoio restante para este ponto: precisa de intervenção do professor.'
    return { activityId: pick, reason }
  }

  if (diagnosis.kind === 'hint_dependent') {
    const sorted = unusedFirst(state, candidates)
    const prefer = sorted.find((id) => {
      const st = state.activityStats?.[id]
      if (!st) return true
      return st.revealSuccesses === 0 || st.successes > st.revealSuccesses
    })
    return {
      activityId: prefer || sorted[0] || null,
      reason: 'Dependência de dica reveladora — nova oportunidade sem contar revelação como domínio.',
    }
  }

  if (diagnosis.kind === 'needs_practice' || diagnosis.kind === 'ready_for_transfer') {
    const practice = unusedFirst(
      state,
      candidates.filter((id) => {
        const r = getActivityMeta(id)?.roles || []
        return r.includes('application') || r.includes('comprehension') || r.includes('diagnosis')
      })
    )
    return {
      activityId: practice[0] || unusedFirst(state, candidates)[0] || null,
      reason: 'Prática ou aprofundamento com apoio gradual.',
    }
  }

  return {
    activityId: unusedFirst(state, candidates)[0] || null,
    reason: 'Atribuição padrão para objetivo incompleto.',
  }
}
