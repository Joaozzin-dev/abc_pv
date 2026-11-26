

import { preferredItemIdsForError } from '../activities/adaptive/interventions.js'
import { itemsForObjective, getItem } from './bank/items.js'

export const REVIEW_DELAY_MS = 4 * 60 * 60 * 1000

export const REVIEW_NEXT_DAY_MS = 20 * 60 * 60 * 1000



export function reviewEntryId(kind, targetId) {
  return `${kind}:${targetId}`
}


export function upsertReview(queue = [], entry, { now = Date.now(), delayMs = REVIEW_DELAY_MS } = {}) {
  const list = Array.isArray(queue) ? queue.slice() : []
  const id = entry.id || reviewEntryId(entry.kind, entry.targetId)
  const dueAt = entry.dueAt != null ? entry.dueAt : now + delayMs
  const idx = list.findIndex((e) => e.id === id)
  if (idx >= 0) {
    const prev = list[idx]
    list[idx] = {
      ...prev,
      ...entry,
      id,
      dueAt: Math.min(prev.dueAt, dueAt),
      preferredItemIds: entry.preferredItemIds || prev.preferredItemIds,
    }
    return list
  }
  list.push({
    id,
    kind: entry.kind,
    targetId: entry.targetId,
    label: entry.label || entry.targetId,
    reason: entry.reason || '',
    dueAt,
    createdAt: entry.createdAt || now,
    attemptsWhileScheduled: 0,
    preferredItemIds: entry.preferredItemIds || [],
  })
  return list
}

export function clearReview(queue = [], kind, targetId) {
  const id = reviewEntryId(kind, targetId)
  return (queue || []).filter((e) => e.id !== id)
}

export function getDueReviews(queue = [], now = Date.now()) {
  return (queue || [])
    .filter((e) => typeof e.dueAt === 'number' && e.dueAt <= now)
    .sort((a, b) => a.dueAt - b.dueAt || a.createdAt - b.createdAt)
}

export function getPendingReviews(queue = [], now = Date.now()) {
  return (queue || [])
    .filter((e) => typeof e.dueAt === 'number' && e.dueAt > now)
    .sort((a, b) => a.dueAt - b.dueAt)
}


export function scheduleFromFinalReport(queue, report, { now = Date.now() } = {}) {
  let next = queue || []
  if (!report?.toResume?.length) return next

  for (const item of report.toResume) {
    const isHard =
      item.kind === 'misconception' ||
      item.id === 'obj-m1-structure-transfer' ||
      item.id === 'obj-m1-structure-apply'
    const delayMs = isHard ? REVIEW_NEXT_DAY_MS : REVIEW_DELAY_MS
    let preferredItemIds = []
    if (item.kind === 'misconception') {
      preferredItemIds = preferredItemIdsForError(item.id) || []
    } else if (item.kind === 'objective') {
      preferredItemIds = (itemsForObjective(item.id) || []).map((i) => i.id)
    }
    next = upsertReview(
      next,
      {
        kind: item.kind,
        targetId: item.id,
        label: item.label,
        reason: item.reason,
        preferredItemIds,
      },
      { now, delayMs }
    )
  }
  return next
}


export function updateQueueAfterAttempt(queue, item, evaluation, { now = Date.now() } = {}) {
  let next = queue || []
  if (!item) return next

  const okAuto = evaluation?.ok && !evaluation.usedRevealHint && !evaluation.guidedByAttempts
  const objectiveId = item.objectiveId
  const conceptIds = item.conceptIds || []

  if (okAuto) {
    if (objectiveId) next = clearReview(next, 'objective', objectiveId)
    for (const c of conceptIds) next = clearReview(next, 'concept', c)
    if (evaluation.code && evaluation.code !== 'ok') {
    }
    return next
  }

  if (!evaluation?.ok) {
    if (evaluation?.code) {
      next = upsertReview(
        next,
        {
          kind: 'misconception',
          targetId: evaluation.code,
          label: `Equívoco: ${evaluation.code}`,
          reason: 'Erro registrado — retomar com caminho diferente após o intervalo.',
          preferredItemIds: preferredItemIdsForError(evaluation.code),
        },
        { now, delayMs: REVIEW_DELAY_MS }
      )
    }
    if (objectiveId) {
      next = upsertReview(
        next,
        {
          kind: 'objective',
          targetId: objectiveId,
          label: objectiveId,
          reason: 'Objetivo ainda sem evidência autônoma nesta tentativa.',
          preferredItemIds: (itemsForObjective(objectiveId) || []).map((i) => i.id),
        },
        { now, delayMs: REVIEW_DELAY_MS }
      )
    }
  } else if (evaluation.usedRevealHint || evaluation.guidedByAttempts) {
    if (objectiveId) {
      next = upsertReview(
        next,
        {
          kind: 'objective',
          targetId: objectiveId,
          label: objectiveId,
          reason: 'Acerto com ajuda — precisa de prova autônoma depois do intervalo.',
          preferredItemIds: (itemsForObjective(objectiveId) || [])
            .map((i) => i.id)
            .filter((id) => id !== item.id),
        },
        { now, delayMs: REVIEW_DELAY_MS }
      )
    }
  }

  return next
}


export function pickItemForReview(entry, { seenIds = [], lastFailedIds = [] } = {}) {
  const seen = new Set(seenIds)
  const failed = new Set(lastFailedIds)
  let candidates = (entry.preferredItemIds || []).filter((id) => getItem(id))

  if (entry.kind === 'objective' && !candidates.length) {
    candidates = (itemsForObjective(entry.targetId) || []).map((i) => i.id)
  }

  if (!candidates.length && entry.kind === 'misconception') {
    candidates = preferredItemIdsForError(entry.targetId) || []
  }

  const rank = (id) => (failed.has(id) ? 100 : 0) + (seen.has(id) ? 10 : 0)
  candidates = candidates.filter((id) => getItem(id)).sort((a, b) => rank(a) - rank(b))
  return candidates[0] || null
}


export function formatReviewDue(dueAt, now = Date.now()) {
  const delta = dueAt - now
  if (delta <= 0) return 'disponível agora'
  const h = Math.ceil(delta / (60 * 60 * 1000))
  if (h < 48) return `em cerca de ${h}h`
  const d = Math.ceil(h / 24)
  return `em cerca de ${d} dia(s)`
}


export function ensureReviewQueue(learner) {
  if (!learner) return { reviewQueue: [] }
  if (Array.isArray(learner.reviewQueue)) return learner
  return { ...learner, reviewQueue: [] }
}
