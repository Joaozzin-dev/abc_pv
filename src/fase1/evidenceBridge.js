
import { createEmptyLearnerState, recordAttempt } from '../activities/adaptive/index.js'



const MAPPING_RULES = [
  {
    id: 'io-order-structure',
    concept: 'io',
    mechanics: ['order'],
    promptIncludes: ['inicio', 'fim', 'programa'],
    conceptIds: ['concept-program-structure', 'concept-commands-between'],
    roleConceptsIf: ['inicio', 'fim'],
    objectiveId: 'obj-m1-structure-order',
    baseLevel: 'comprehension',
  },
  {
    id: 'io-predict-trace',
    concept: 'io',
    mechanics: ['predict', 'trace'],
    promptIncludes: ['inicio', 'fim', 'saída', 'aparece'],
    conceptIds: ['concept-program-structure'],
    roleConceptsIf: ['inicio', 'fim'],
    objectiveId: 'obj-m1-structure-roles',
    baseLevel: 'comprehension',
  },
  {
    id: 'io-mini-write-io',
    concept: 'io',
    mechanics: ['mini_write'],
    promptIncludes: ['inicio', 'fim'],
    conceptIds: ['concept-commands-between'],
    roleConceptsIf: ['inicio', 'fim'],
    objectiveId: 'obj-m1-structure-apply',
    baseLevel: 'application',
  },
  {
    id: 'syntax-order-c-structure',
    concept: 'syntax',
    mechanics: ['order'],
    promptIncludes: ['main', 'estrutura', 'programa'],
    conceptIds: ['concept-program-structure'],
    roleConceptsIf: [],
    objectiveId: 'obj-m1-structure-transfer',
    baseLevel: 'transfer',
  },
]


function textBlob(question) {
  const parts = [
    question.prompt,
    question.explanation,
    ...(question.items || []),
    ...(question.lines || []),
    question.starter,
    question.criteria,
  ]
  return parts
    .filter(Boolean)
    .map((x) => (typeof x === 'string' ? x : JSON.stringify(x)))
    .join('\n')
    .toLowerCase()
}

function includesAny(haystack, needles) {
  if (!needles || !needles.length) return true
  const h = String(haystack || '').toLowerCase()
  return needles.some((n) => h.includes(String(n).toLowerCase()))
}


export function matchMappingRule(question) {
  if (!question || !question.concept) return null
  const blob = textBlob(question)
  for (const rule of MAPPING_RULES) {
    if (rule.concept !== question.concept) continue
    if (!rule.mechanics.includes(question.mechanic)) continue
    if (rule.promptIncludes && !includesAny(blob, rule.promptIncludes)) continue
    return rule
  }
  return null
}


export function resolveConceptIds(rule, question) {
  const blob = textBlob(question)
  const ids = new Set(rule.conceptIds || [])
  if (rule.roleConceptsIf && rule.roleConceptsIf.length) {
    if (includesAny(blob, ['inicio'])) ids.add('concept-inicio-role')
    if (includesAny(blob, ['fim'])) ids.add('concept-fim-role')
  }
  return [...ids]
}


export function resolveClaimedLevel(rule, { correct, hintCount = 0 }) {
  if (!correct) return 'none'
  if (hintCount >= 2) return 'recognition'
  if (hintCount === 1) {
    const order = ['none', 'recognition', 'comprehension', 'application', 'transfer']
    const base = rule.baseLevel || 'recognition'
    const idx = Math.min(order.indexOf(base), order.indexOf('comprehension'))
    return order[Math.max(idx, 1)]
  }
  return rule.baseLevel || 'recognition'
}


export function inferErrorCode(question, event) {
  if (event?.correct) return null
  const answer = event?.answer
  const observed = String(event?.observed || '').toLowerCase()
  const blob = textBlob(question)

  if (Array.isArray(answer) && question.mechanic === 'order' && Array.isArray(question.items)) {
    const labels = answer.map((i) => String(question.items[i] || '').toLowerCase())
    const ini = labels.findIndex((t) => /^\s*inicio\b/.test(t) || t.includes('main()'))
    const fim = labels.findIndex((t) => /^\s*fim\b/.test(t) || t === '}' || t.includes('return'))
    const cmd = labels.findIndex((t) => /escreval|leia|printf|scanf/.test(t))
    if (cmd >= 0 && ini >= 0 && cmd < ini) return 'esc_first'
    if (fim >= 0 && cmd >= 0 && fim < cmd) return 'cmd_after'
    if (ini >= 0 && fim >= 0 && fim < ini) return 'fim_before_cmd'
    return 'order'
  }

  if (observed.includes('depois de fim') || observed.includes('após fim')) return 'cmd_after'
  if (observed.includes('antes de inicio') || observed.includes('antes do inicio')) return 'esc_first'
  if (blob.includes('inicio') && /não|nunca|fora/.test(observed)) return 'order'

  return question.concept || 'semrede'
}



export function semRedeEventToAttempt(event) {
  const q = event?.question || {}
  const rule = matchMappingRule(q)
  if (!rule) return null

  const conceptIds = resolveConceptIds(rule, q)
  if (!conceptIds.length) return null

  const ok = !!event.correct
  const hintCount = event.hintCount || 0
  const reveal = hintCount >= 2
  const claimedLevel = resolveClaimedLevel(rule, { correct: ok, hintCount })
  const errorCode = ok ? null : inferErrorCode(q, event)

  return {
    activityId: `semrede:${q.id}`,
    conceptIds,
    objectiveIds: rule.objectiveId ? [rule.objectiveId] : [],
    success: ok,
    maxHintLevelUsed: hintCount,
    usedRevealHint: reveal && ok,
    guidedByAttempts: false,
    errorCode,
    failureKind: ok ? 'unknown' : 'conceptual',
    timestamp: Date.now(),
    claimedLevel,
    wrongAttempts: 0,
    source: 'semrede',
    mappingRuleId: rule.id,
  }
}


export function mergeSemRedeAttempt(learner, event) {
  const base = learner && Array.isArray(learner.attempts) ? learner : createEmptyLearnerState('shared')
  const attempt = semRedeEventToAttempt(event)
  if (!attempt) return base
  return recordAttempt(base, attempt)
}


export function evidenceReport(learner) {
  const attempts = learner?.attempts || []
  const autonomous = attempts.filter((a) => a.success && !a.usedRevealHint && !a.guidedByAttempts)
  const guided = attempts.filter((a) => a.success && (a.usedRevealHint || a.guidedByAttempts))
  const fails = attempts.filter((a) => !a.success)
  const byConcept = {}
  const order = ['none', 'recognition', 'comprehension', 'application', 'transfer', 'consistent_mastery']
  for (const a of autonomous) {
    for (const c of a.conceptIds || []) {
      byConcept[c] = byConcept[c] || { autonomous: 0, best: 'none' }
      byConcept[c].autonomous += 1
      if (order.indexOf(a.claimedLevel) > order.indexOf(byConcept[c].best)) {
        byConcept[c].best = a.claimedLevel
      }
    }
  }
  return {
    totalAttempts: attempts.length,
    autonomous: autonomous.length,
    guided: guided.length,
    fails: fails.length,
    byConcept,
    sources: {
      fase1: attempts.filter((a) => !String(a.activityId || '').startsWith('semrede:')).length,
      semrede: attempts.filter((a) => String(a.activityId || '').startsWith('semrede:')).length,
    },
  }
}

export { MAPPING_RULES }
