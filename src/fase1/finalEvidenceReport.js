
import { LEVEL_LABELS, LEVEL_ORDER, levelIndex } from './progressStates.js'
import { isObjectiveSatisfied } from '../activities/adaptive/progression.js'
import { PHASE_OBJECTIVE_ORDER } from '../activities/adaptive/concepts.js'

export const FASE1_CONCEPTS = [
  { id: 'concept-program-structure', label: 'Estrutura do programa' },
  { id: 'concept-inicio-role', label: 'Papel de inicio' },
  { id: 'concept-fim-role', label: 'Papel de fim' },
  { id: 'concept-commands-between', label: 'Comandos entre inicio e fim' },
]

export const FASE1_OBJECTIVES = [
  { id: 'obj-m1-structure-order', label: 'Ordenar a estrutura mínima', skill: 'recognition' },
  { id: 'obj-m1-structure-roles', label: 'Papel dos delimitadores', skill: 'comprehension' },
  { id: 'obj-m1-structure-diagnose', label: 'Diagnosticar estrutura inválida', skill: 'comprehension' },
  { id: 'obj-m1-structure-apply', label: 'Aplicar / construir estrutura', skill: 'application' },
  { id: 'obj-m1-structure-transfer', label: 'Transferir para outro contexto', skill: 'transfer' },
]

const SKILL_LABEL = {
  recognition: 'Reconhecer',
  comprehension: 'Compreender / prever',
  application: 'Aplicar',
  transfer: 'Transferir',
}

function autonomous(a) {
  return a.success && !a.usedRevealHint && !a.guidedByAttempts
}

function conceptBest(attempts, conceptId) {
  let best = 'none'
  let auto = 0
  let guided = 0
  let fails = 0
  let lastError = null
  for (const a of attempts) {
    if (!(a.conceptIds || []).includes(conceptId)) continue
    if (autonomous(a)) {
      auto += 1
      if (levelIndex(a.claimedLevel) > levelIndex(best)) best = a.claimedLevel || 'recognition'
    } else if (a.success) guided += 1
    else {
      fails += 1
      if (a.errorCode) lastError = a.errorCode
    }
  }
  return { best, auto, guided, fails, lastError }
}

function skillEvidence(attempts, minLevel) {
  const minIdx = levelIndex(minLevel)
  const hits = attempts.filter((a) => autonomous(a) && levelIndex(a.claimedLevel) >= minIdx)
  return {
    ok: hits.length > 0,
    count: hits.length,
    examples: hits.slice(-3).map((a) => a.activityId),
  }
}


export function buildFinalEvidenceReport(learner, { sessionStars = 0 } = {}) {
  const attempts = learner?.attempts || []
  const objectiveOrder = PHASE_OBJECTIVE_ORDER.fase1 || FASE1_OBJECTIVES.map((o) => o.id)

  const concepts = FASE1_CONCEPTS.map((c) => {
    const s = conceptBest(attempts, c.id)
    return {
      ...c,
      ...s,
      bestLabel: LEVEL_LABELS[s.best] || LEVEL_LABELS.none,
      status:
        s.auto === 0 && s.fails > 0
          ? 'needs_support'
          : s.auto === 0
            ? 'not_started'
            : levelIndex(s.best) >= levelIndex('application')
              ? 'strong'
              : levelIndex(s.best) >= levelIndex('comprehension')
                ? 'developing'
                : 'emerging',
    }
  })

  const objectives = FASE1_OBJECTIVES.map((o) => {
    const satisfied = isObjectiveSatisfied(learner || { attempts: [] }, o.id)
    const related = attempts.filter((a) => (a.objectiveIds || []).includes(o.id))
    const auto = related.filter(autonomous)
    const guided = related.filter((a) => a.success && !autonomous(a))
    const fails = related.filter((a) => !a.success)
    return {
      ...o,
      skillLabel: SKILL_LABEL[o.skill] || o.skill,
      satisfied,
      autonomousCount: auto.length,
      guidedCount: guided.length,
      failCount: fails.length,
      justification: satisfied
        ? `Há pelo menos um acerto autônomo no nível pedido (${SKILL_LABEL[o.skill] || o.skill}), sem dica reveladora.`
        : auto.length === 0 && guided.length > 0
          ? 'Só há acerto com ajuda ou dica reveladora — conta como treino, não como prova autônoma.'
          : auto.length === 0 && fails.length > 0
            ? 'Houve tentativas, mas ainda sem acerto autônomo neste objetivo.'
            : 'Ainda sem evidência registrada neste objetivo.',
    }
  })

  const recognize = skillEvidence(attempts, 'recognition')
  const comprehend = skillEvidence(attempts, 'comprehension')
  const apply = skillEvidence(attempts, 'application')
  const transfer = skillEvidence(attempts, 'transfer')

  const persistentErrors = {}
  for (const a of attempts) {
    if (a.success || !a.errorCode) continue
    persistentErrors[a.errorCode] = (persistentErrors[a.errorCode] || 0) + 1
  }
  const recurring = Object.entries(persistentErrors)
    .filter(([, n]) => n >= 2)
    .map(([code, n]) => ({ code, count: n }))
    .sort((a, b) => b.count - a.count)

  const toResume = []
  for (const o of objectives) {
    if (!o.satisfied) {
      toResume.push({
        kind: 'objective',
        id: o.id,
        label: o.label,
        reason: o.justification,
      })
    }
  }
  for (const c of concepts) {
    if (c.status === 'needs_support' || c.status === 'not_started') {
      toResume.push({
        kind: 'concept',
        id: c.id,
        label: c.label,
        reason:
          c.status === 'needs_support'
            ? `Erros sem acerto autônomo${c.lastError ? ` (último código: ${c.lastError})` : ''}.`
            : 'Ainda sem tentativa com evidência autônoma.',
      })
    }
  }
  for (const r of recurring) {
    toResume.push({
      kind: 'misconception',
      id: r.code,
      label: `Equívoco recorrente: ${r.code}`,
      reason: `Apareceu ${r.count} vezes — merece intervenção com caminho diferente, não a mesma questão em loop.`,
    })
  }

  const objectivesSatisfied = objectives.filter((o) => o.satisfied).length
  const canUnlockMap = objectiveOrder.every((id) => isObjectiveSatisfied(learner || { attempts: [] }, id))

  let verdict
  let verdictDetail
  if (attempts.length === 0) {
    verdict = 'sem_evidencia'
    verdictDetail = 'Não há tentativas registradas. Não é possível afirmar aprendizado.'
  } else if (canUnlockMap && transfer.ok && apply.ok) {
    verdict = 'pronto_para_seguir'
    verdictDetail =
      'Há evidência autônoma mínima nos objetivos da fase, incluindo aplicação e transferência. Isso libera o mapa, mas não declara domínio (falta retomada em outro dia, com pouca ajuda).'
  } else if (objectivesSatisfied > 0) {
    verdict = 'progresso_parcial'
    verdictDetail = `Há progresso em ${objectivesSatisfied} de ${objectives.length} objetivos. Os itens em “retomar” ainda precisam de evidência autônoma.`
  } else {
    verdict = 'precisa_reforco'
    verdictDetail =
      'Ainda não há evidência autônoma suficiente nos objetivos. Vale reforçar com laboratório e previsão antes de tratar a fase como concluída do ponto de vista do aprendizado.'
  }

  const floors = concepts.map((c) => levelIndex(c.best))
  const floorIdx = floors.length ? Math.min(...floors) : 0
  const bestIdx = floors.length ? Math.max(...floors) : 0

  return {
    generatedAt: Date.now(),
    sessionStars: sessionStars,
    totals: {
      attempts: attempts.length,
      autonomous: attempts.filter(autonomous).length,
      guided: attempts.filter((a) => a.success && !autonomous(a)).length,
      fails: attempts.filter((a) => !a.success).length,
      fromSemRede: attempts.filter((a) => String(a.activityId || '').startsWith('semrede:')).length,
    },
    skills: {
      recognize: { ...recognize, label: SKILL_LABEL.recognition },
      comprehend: { ...comprehend, label: SKILL_LABEL.comprehension },
      apply: { ...apply, label: SKILL_LABEL.application },
      transfer: { ...transfer, label: SKILL_LABEL.transfer },
    },
    concepts,
    objectives,
    recurringMisconceptions: recurring,
    toResume: dedupeResume(toResume),
    levelFloor: LEVEL_ORDER[floorIdx] || 'none',
    levelFloorLabel: LEVEL_LABELS[LEVEL_ORDER[floorIdx]] || LEVEL_LABELS.none,
    levelBest: LEVEL_ORDER[bestIdx] || 'none',
    levelBestLabel: LEVEL_LABELS[LEVEL_ORDER[bestIdx]] || LEVEL_LABELS.none,
    verdict,
    verdictDetail,
    canUnlockMap,
    summaryText: buildSummaryText({
      verdict,
      verdictDetail,
      objectivesSatisfied,
      totalObj: objectives.length,
      sessionStars,
    }),
  }
}

function dedupeResume(items) {
  const seen = new Set()
  const out = []
  for (const it of items) {
    const key = `${it.kind}:${it.id}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push(it)
  }
  return out
}

function buildSummaryText({ verdict, verdictDetail, objectivesSatisfied, totalObj, sessionStars }) {
  const effort =
    sessionStars > 0 ? `Esforço desta sessão: ${sessionStars} estrela(s) (não é domínio). ` : ''
  return `${effort}${verdictDetail} Objetivos com evidência autônoma: ${objectivesSatisfied}/${totalObj}.`
}

export function reportForStorage(report) {
  if (!report) return null
  return {
    generatedAt: report.generatedAt,
    verdict: report.verdict,
    verdictDetail: report.verdictDetail,
    canUnlockMap: report.canUnlockMap,
    totals: report.totals,
    levelFloor: report.levelFloor,
    levelBest: report.levelBest,
    objectives: report.objectives.map((o) => ({
      id: o.id,
      satisfied: o.satisfied,
      autonomousCount: o.autonomousCount,
    })),
    toResume: report.toResume.map((r) => ({ kind: r.kind, id: r.id, label: r.label })),
    recurringMisconceptions: report.recurringMisconceptions,
  }
}
