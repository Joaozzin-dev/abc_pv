

import { isConceptualFailure } from './evidenceModel.js'


export function diagnoseConcept(state, conceptId) {
  const summary = state.concepts[conceptId]
  const notes = []
  if (!summary || summary.attempts === 0) {
    return {
      conceptId,
      kind: 'none',
      misconceptionCodes: [],
      notes: ['Sem tentativas registradas neste conceito.'],
    }
  }

  const recent = state.attempts
    .filter((e) => (e.conceptIds || []).includes(conceptId))
    .slice(-8)

  const interactionOnly = recent.every(
    (e) => !e.success && (e.failureKind === 'interaction' || e.failureKind === 'technical')
  )
  if (interactionOnly && recent.length > 0) {
    return {
      conceptId,
      kind: 'interaction_issue',
      misconceptionCodes: [],
      notes: [
        'Falhas recentes são de interação/técnica — não tratar como equívoco conceitual.',
      ],
    }
  }

  const codes = {}
  for (const e of recent) {
    if (!e.success && isConceptualFailure(e.failureKind) && e.errorCode) {
      codes[e.errorCode] = (codes[e.errorCode] || 0) + 1
    }
  }
  const recurring = Object.entries(codes)
    .filter(([, n]) => n >= 2)
    .map(([c]) => c)

  if (recurring.length) {
    notes.push('Equívoco recorrente: ' + recurring.join(', '))
    return {
      conceptId,
      kind: 'recurring_misconception',
      misconceptionCodes: recurring,
      notes,
    }
  }

  const revealRatio =
    summary.revealSuccesses / Math.max(1, summary.revealSuccesses + summary.autonomousSuccesses)
  if (summary.revealSuccesses > 0 && summary.autonomousSuccesses === 0) {
    notes.push('Acertos apenas com dica reveladora.')
    return {
      conceptId,
      kind: 'hint_dependent',
      misconceptionCodes: Object.keys(codes),
      notes,
    }
  }

  if (summary.autonomousSuccesses === 0 && summary.conceptualErrors > 0) {
    notes.push('Ainda sem sucesso autônomo; priorizar explicação/exemplo guiado.')
    return {
      conceptId,
      kind: 'needs_explanation',
      misconceptionCodes: Object.keys(codes),
      notes,
    }
  }

  if (summary.autonomousSuccesses >= 1 && summary.highestEvidence === 'comprehension') {
    notes.push('Compreende em contexto conhecido; falta aplicação/transferência.')
    return {
      conceptId,
      kind: 'needs_practice',
      misconceptionCodes: [],
      notes,
    }
  }

  if (
    summary.autonomousSuccesses >= 1 &&
    (summary.highestEvidence === 'application' || summary.highestEvidence === 'transfer')
  ) {
    return {
      conceptId,
      kind: 'ready_for_transfer',
      misconceptionCodes: [],
      notes: ['Pronto para desafio de transferência ou novo objetivo.'],
    }
  }

  if (summary.autonomousSuccesses >= 2 && revealRatio < 0.25) {
    return {
      conceptId,
      kind: 'mastered',
      misconceptionCodes: [],
      notes: ['Evidências autônomas repetidas — candidato a domínio consistente (verificar span temporal).'],
    }
  }

  return {
    conceptId,
    kind: 'needs_practice',
    misconceptionCodes: Object.keys(codes),
    notes: notes.length ? notes : ['Em progresso; continuar prática com apoio gradual.'],
  }
}

export function diagnoseAllConcepts(state, conceptIds) {
  return conceptIds.map((id) => diagnoseConcept(state, id))
}
