
import { claimedLevelFor } from './levels.js'
import { advance, stageAfter, programCheck, runLines, textOf } from './programs.js'

function result(item, ok, { code, message, maxHintLevelUsed = 0, wrongAttempts = 0, ...extra }) {
  return {
    ok,
    code: ok ? 'ok' : code,
    message,
    claimedLevel: ok ? claimedLevelFor(item, { clean: maxHintLevelUsed === 0 && wrongAttempts === 0 }) : 'none',
    usedRevealHint: maxHintLevelUsed >= 3 && ok,
    wrongAttempts,
    ...extra,
  }
}

const select = (state, action) =>
  action.type === 'select' ? { state: { ...state, answer: action.id }, outcome: 'answer' } : { state, outcome: 'noop' }



export const predict = {
  id: 'predict',
  label: 'Prever a saída',
  createState: () => ({ answer: null }),
  reduce: select,
  isComplete: (state) => !!state.answer,
  answerOf: (state) => state.answer,
  evaluate(item, answer, ctx = {}) {
    const ok = answer === item.correctId
    const actual = runLines(item.program || [])
    return result(item, ok, {
      code: answer || 'empty',
      message: ok
        ? item.feedback?.ok
        : item.feedback?.errors?.[answer] || item.feedback?.wrong || 'Essa não é a saída do programa. Veja a execução real.',
      maxHintLevelUsed: ctx.maxHintLevelUsed || 0,
      actualOutput: actual.output,
      runErrors: actual.errors,
      predictedOutput: (item.options || []).find((o) => o.id === answer)?.output || [],
    })
  },
}



export const modify = {
  id: 'modify',
  label: 'Modificar o programa',
  createState: () => ({ answer: null }),
  reduce: select,
  isComplete: (state) => !!state.answer,
  answerOf: (state) => state.answer,
  evaluate(item, answer, ctx = {}) {
    const opt = (item.options || []).find((o) => o.id === answer) || null
    const lines = opt ? (item.program || []).map((l) => (l.id === item.slotId ? { ...l, text: opt.text } : l)) : item.program || []
    const check = programCheck(lines, item.expectOutput)
    const ok = !!opt && check.ok
    return result(item, ok, {
      code: answer || 'empty',
      message: ok ? item.feedback?.ok : (opt && item.feedback?.errors?.[answer]) || item.feedback?.wrong || check.reason,
      maxHintLevelUsed: ctx.maxHintLevelUsed || 0,
      actualOutput: check.output,
      runErrors: check.runErrors,
    })
  },
}



export const debug = {
  id: 'debug',
  label: 'Depurar o programa',
  createState: () => ({ phase: 'find', found: null, fix: null, wrongs: 0, lastWrong: null }),
  reduce(state, action, item) {
    if (action.type === 'tap') {
      if (state.phase !== 'find') return { state, outcome: 'noop' }
      if (action.id === item.bugLineId) {
        return { state: { ...state, found: action.id, phase: 'fix', lastWrong: null }, outcome: 'found' }
      }
      return { state: { ...state, wrongs: state.wrongs + 1, lastWrong: action.id }, outcome: 'not_cause' }
    }
    if (action.type === 'pick') {
      if (state.phase !== 'fix') return { state, outcome: 'noop' }
      return { state: { ...state, fix: action.id }, outcome: 'fix_chosen' }
    }
    if (action.type === 'back') {
      if (state.phase !== 'fix') return { state, outcome: 'noop' }
      return { state: { ...state, phase: 'find', found: null, fix: null }, outcome: 'back' }
    }
    return { state, outcome: 'noop' }
  },
  isComplete: (state) => !!state.found && !!state.fix,
  answerOf: (state) => ({ found: state.found, fix: state.fix }),
  evaluate(item, answer, ctx = {}) {
    const found = answer?.found || null
    const fixOpt = (item.options || []).find((o) => o.id === answer?.fix) || null
    const lines = fixOpt ? (item.program || []).map((l) => (l.id === item.bugLineId ? { ...l, text: fixOpt.text } : l)) : item.program || []
    const check = programCheck(lines, item.expectOutput)
    const foundOk = found === item.bugLineId
    const ok = foundOk && !!fixOpt && check.ok
    let message
    if (ok) message = item.feedback?.ok
    else if (!foundOk) message = item.feedback?.lines?.[found] || item.feedback?.wrong || 'Essa linha não é a que causa o erro.'
    else message = (fixOpt && item.feedback?.errors?.[answer.fix]) || item.feedback?.wrong || check.reason
    return result(item, ok, {
      code: ok ? 'ok' : !foundOk ? `find:${found || 'empty'}` : `fix:${answer?.fix || 'empty'}`,
      message,
      maxHintLevelUsed: ctx.maxHintLevelUsed || 0,
      wrongAttempts: ctx.wrongAttempts || 0,
      actualOutput: check.output,
      runErrors: check.runErrors,
    })
  },
}



const EMPTY_BUILD = { seq: [], stage: 'before', wrongs: 0, lastWrong: null, lastReason: null }

export const build = {
  id: 'build',
  label: 'Montar o programa',
  createState: () => ({ ...EMPTY_BUILD }),
  reduce(state, action, item) {
    const pool = item.pool || []
    const byId = new Map(pool.map((p) => [p.id, p]))
    if (action.type === 'tap') {
      const piece = byId.get(action.id)
      if (!piece) return { state, outcome: 'noop' }
      if (state.seq.includes(piece.id)) return { state: { ...state, lastWrong: null, lastReason: null }, outcome: 'duplicate' }
      const r = advance(state.stage, textOf(piece))
      if (r.error) {
        return { state: { ...state, wrongs: state.wrongs + 1, lastWrong: piece.id, lastReason: r.error }, outcome: 'wrong' }
      }
      const seq = [...state.seq, piece.id]
      const outcome = r.stage === 'closed' ? 'done' : seq.length === 1 ? 'start' : 'link'
      return { state: { ...state, seq, stage: r.stage, lastWrong: null, lastReason: null }, outcome }
    }
    if (action.type === 'undo') {
      if (!state.seq.length) return { state, outcome: 'noop' }
      const seq = state.seq.slice(0, -1)
      const stage = stageAfter(seq.map((id) => textOf(byId.get(id))))
      return { state: { ...state, seq, stage, lastWrong: null, lastReason: null }, outcome: 'undo' }
    }
    if (action.type === 'reset') return { state: { ...EMPTY_BUILD, wrongs: state.wrongs }, outcome: 'reset' }
    return { state, outcome: 'noop' }
  },
  isComplete: (state) => state.stage === 'closed',
  answerOf: (state) => state.seq,
  evaluate(item, seqIds, ctx = {}) {
    const byId = new Map((item.pool || []).map((p) => [p.id, p]))
    const lines = (seqIds || []).map((id) => byId.get(id)).filter(Boolean)
    const check = programCheck(lines, item.expectOutput)
    const ok = check.ok
    return result(item, ok, {
      code: ok ? 'ok' : check.structure.length ? 'structure' : check.runErrors.length ? 'run' : 'output',
      message: ok ? item.feedback?.ok : check.structure.length ? check.reason : item.feedback?.run || check.reason,
      maxHintLevelUsed: ctx.maxHintLevelUsed || 0,
      wrongAttempts: ctx.wrongAttempts || 0,
      actualOutput: check.structure.length ? undefined : check.output,
      runErrors: check.runErrors,
    })
  },
}
