
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import {
  createEmptyLearnerState,
  recordAttempt,
  normalizeLearnerState,
  hasConsistentMastery,
  isObjectiveSatisfied,
  arePhaseObjectivesSatisfied,
  conceptMasteryStrict,
  DAY_MS,
} from '../src/activities/adaptive/index.js'
import { ACTIVITY_META } from '../src/activities/adaptive/activityMeta.js'
import { FASE1_ITEMS } from '../src/fase1/bank/items.js'
import { PHASE_OBJECTIVE_ORDER } from '../src/activities/adaptive/concepts.js'

const T0 = Date.parse('2026-11-01T10:00:00Z')
const CONCEPT = 'concept-program-structure'

function ev(over = {}) {
  return {
    id: over.id || `e${Math.random()}`,
    activityId: 'act',
    conceptIds: [CONCEPT],
    objectiveIds: ['obj-m1-structure-order'],
    success: true,
    usedRevealHint: false,
    maxHintLevelUsed: 0,
    wrongAttempts: 0,
    errorCode: null,
    failureKind: 'none',
    claimedLevel: 'comprehension',
    timestamp: T0,
    ...over,
  }
}

describe('motor · objetivos exigem compreensão, não reconhecimento', () => {
  test('reconhecimento sem ajuda não satisfaz o objetivo de ordenação', () => {
    const st = recordAttempt(createEmptyLearnerState(), ev({ claimedLevel: 'recognition' }))
    assert.equal(isObjectiveSatisfied(st, 'obj-m1-structure-order'), false)
  })
  test('compreensão autônoma satisfaz', () => {
    const st = recordAttempt(createEmptyLearnerState(), ev({ claimedLevel: 'comprehension' }))
    assert.equal(isObjectiveSatisfied(st, 'obj-m1-structure-order'), true)
  })
  test('acerto com dica não satisfaz', () => {
    const st = recordAttempt(createEmptyLearnerState(), ev({ maxHintLevelUsed: 2, usedRevealHint: true }))
    assert.equal(isObjectiveSatisfied(st, 'obj-m1-structure-order'), false)
  })
})

describe('motor · domínio consistente exige dias diferentes', () => {
  const app = (t, id) => ev({ id, claimedLevel: 'application', timestamp: t })
  test('um acerto de aplicação não é domínio', () => {
    const st = recordAttempt(createEmptyLearnerState(), app(T0, 'a'))
    assert.equal(conceptMasteryStrict(st, CONCEPT), false)
  })
  test('dois acertos no mesmo dia (mesmo com mais de um milissegundo de diferença) não são domínio', () => {
    let st = recordAttempt(createEmptyLearnerState(), app(T0, 'a'))
    st = recordAttempt(st, app(T0 + 60 * 60 * 1000, 'b'))
    assert.equal(conceptMasteryStrict(st, CONCEPT), false)
  })
  test('dois acertos de aplicação autônomos em dias diferentes são domínio', () => {
    let st = recordAttempt(createEmptyLearnerState(), app(T0, 'a'))
    st = recordAttempt(st, app(T0 + DAY_MS + 60 * 1000, 'b'))
    assert.equal(conceptMasteryStrict(st, CONCEPT), true)
  })
  test('acertos com dica não contam para domínio', () => {
    let st = recordAttempt(createEmptyLearnerState(), app(T0, 'a'))
    st = recordAttempt(st, { ...app(T0 + DAY_MS + 1, 'b'), maxHintLevelUsed: 1 })
    assert.equal(conceptMasteryStrict(st, CONCEPT), false)
  })
  test('compreensão não sustenta domínio consistente (exige aplicação)', () => {
    let st = recordAttempt(createEmptyLearnerState(), ev({ id: 'a', timestamp: T0 }))
    st = recordAttempt(st, ev({ id: 'b', timestamp: T0 + DAY_MS + 1 }))
    assert.equal(conceptMasteryStrict(st, CONCEPT), false)
  })
  test('hasConsistentMastery aceita minLevel e minDistinctDays explícitos', () => {
    let st = recordAttempt(createEmptyLearnerState(), app(T0, 'a'))
    st = recordAttempt(st, app(T0 + DAY_MS + 1, 'b'))
    assert.equal(hasConsistentMastery(st, CONCEPT, { minAutonomous: 2, minDistinctDays: 2, minLevel: 'application' }), true)
    assert.equal(hasConsistentMastery(st, CONCEPT, { minAutonomous: 2, minDistinctDays: 3 }), false)
  })
})

describe('motor · estado restaurado é reconstruído a partir das tentativas', () => {
  test('resumos são recalculados e tentativas repetidas por id são descartadas', () => {
    const a = ev({ id: 'x1', activityId: 'act-1' })
    const persisted = { learnerId: 'local', attempts: [a, a, ev({ id: 'x2', activityId: 'act-2' })], concepts: {}, objectives: {}, activityStats: {} }
    const st = normalizeLearnerState(persisted)
    assert.equal(st.attempts.length, 2)
    assert.equal(st.concepts[CONCEPT].autonomousSuccesses, 2)
    assert.equal(st.activityStats['act-1'].attempts, 1)
  })
  test('estado corrompido (sem lista de tentativas) vira estado vazio', () => {
    assert.deepEqual(normalizeLearnerState({ attempts: 'lixo' }).attempts, [])
    assert.deepEqual(normalizeLearnerState(null).attempts, [])
  })
})

describe('catálogo · toda atividade da Fase 1 está no catálogo do motor', () => {
  test('cada item do banco tem metadados de papel e objetivo', () => {
    for (const item of FASE1_ITEMS) {
      const m = ACTIVITY_META[item.id]
      assert.ok(m, `sem metadados: ${item.id}`)
      assert.deepEqual(m.objectiveIds, [item.objectiveId])
      assert.ok(m.roles.length > 0)
    }
  })
  test('a ordem de objetivos da fase é a do motor', () => {
    assert.deepEqual(PHASE_OBJECTIVE_ORDER.fase1, [
      'obj-m1-structure-order',
      'obj-m1-structure-roles',
      'obj-m1-structure-diagnose',
      'obj-m1-structure-apply',
      'obj-m1-structure-transfer',
    ])
  })
  test('fase não é satisfeita sem evidência', () => {
    assert.equal(arePhaseObjectivesSatisfied(createEmptyLearnerState(), PHASE_OBJECTIVE_ORDER.fase1), false)
  })
})
