


function sameOrder(a, b) {
  return a.length === b.length && a.every((id, i) => id === b[i])
}

export { CLAIMED_LEVEL_BY_TYPE, claimedLevelFor } from './levels.js'
import { claimedLevelFor } from './levels.js'
import { orderMisconception, textOf as lineText } from './programs.js'
const textsOf = (item, ids) => ids.map((id) => lineText((item.lines || []).find((l) => l.id === id) || ''))
import { predict, modify, debug, build } from './advanced.js'

function firstMismatch(order, expected) {
  const idx = expected.findIndex((id, i) => order[i] !== id)
  return idx
}

function evaluateOrderLike(item, order, { maxHintLevelUsed = 0, wrongAttempts = 0 } = {}) {
  const reveal = maxHintLevelUsed >= 3
  const guided = maxHintLevelUsed > 0
  const expected = item.correctOrder || []
  const list = Array.isArray(order) ? order : []
  const same = sameOrder(list, expected)
  const ok = same && wrongAttempts === 0
  const wrongAt = firstMismatch(list, expected)
  const mismatchAt = ok ? null : (wrongAt >= 0 ? wrongAt : list.length) + 1

  let message
  if (ok) message = item.feedback?.ok
  else if (same) {
    message = `Você chegou ao fim, mas ${wrongAttempts > 1 ? `${wrongAttempts} ligações foram` : '1 ligação foi'} fora de ordem. Vale revisar esse ponto.`
  } else {
    message = [item.feedback?.wrong || 'Ordem ainda incorreta.', `A peça ${mismatchAt} ainda não está no lugar certo.`].join(' ')
  }

  return {
    ok,
    code: ok ? 'ok' : same ? 'wrong_links' : orderMisconception(textsOf(item, list)),
    message,
    claimedLevel: ok ? claimedLevelFor(item, { clean: !guided }) : 'none',
    usedRevealHint: reveal && ok,
    mismatchAt,
    wrongAttempts,
  }
}


const mc = {
  id: 'mc',
  label: 'Escolha uma opção',
  defaultKnown: true,
  createState: () => ({ answer: null }),
  reduce(state, action) {
    if (action.type === 'select') return { state: { ...state, answer: action.id }, outcome: 'select' }
    return { state, outcome: 'noop' }
  },
  isComplete: (state) => !!state.answer,
  answerOf: (state) => state.answer,
  evaluate(item, answer, { maxHintLevelUsed = 0 } = {}) {
    const reveal = maxHintLevelUsed >= 3
  const guided = maxHintLevelUsed > 0
    const ok = answer === item.correctId
    return {
      ok,
      code: ok ? 'ok' : answer || 'empty',
      message: ok
        ? item.feedback?.ok
        : item.feedback?.errors?.[answer] || item.feedback?.wrong || 'Resposta incorreta. Releia o enunciado.',
      claimedLevel: ok ? claimedLevelFor(item, { clean: !guided }) : 'none',
      usedRevealHint: reveal && ok,
      wrongAttempts: 0,
    }
  },
}


const teach_match = {
  id: 'teach_match',
  label: 'Associação',
  createState: () => ({ matches: {} }),
  reduce(state, action) {
    if (action.type === 'match') {
      return { state: { ...state, matches: { ...state.matches, [action.matchId]: action.optionId } }, outcome: 'match' }
    }
    return { state, outcome: 'noop' }
  },
  isComplete: (state, item) => (item.matches || []).every((m) => state.matches[m.id]),
  answerOf: (state) => state.matches,
  evaluate(item, answer, { maxHintLevelUsed = 0 } = {}) {
    const reveal = maxHintLevelUsed >= 3
  const guided = maxHintLevelUsed > 0
    const answers = answer || {}
    const wrong = (item.matches || []).filter((m) => answers[m.id] !== m.correct)
    const ok = wrong.length === 0
    const code = wrong[0]?.id || 'match'
    return {
      ok,
      code: ok ? 'ok' : code,
      message: ok ? item.feedback?.ok : item.feedback?.errors?.[code] || 'Algumas associações ainda não fecham.',
      claimedLevel: ok ? claimedLevelFor(item, { clean: !guided }) : 'none',
      usedRevealHint: reveal && ok,
      wrongAttempts: 0,
    }
  },
}


const order = {
  id: 'order',
  label: 'Ordenar com botões',
  createState: (item) => ({ order: (item.initialOrder || item.correctOrder).slice() }),
  reduce(state, action) {
    if (action.type === 'move') return { state: { ...state, order: action.order.slice() }, outcome: 'move' }
    return { state, outcome: 'noop' }
  },
  isComplete: (state) => state.order.length > 0,
  answerOf: (state) => state.order,
  evaluate: (item, answer, ctx) => evaluateOrderLike(item, answer, { ...ctx, wrongAttempts: 0 }),
}



function linkReduce(state, action, item) {
  const correct = item.correctOrder
  switch (action.type) {
    case 'tap': {
      const id = action.id
      if (state.path.includes(id)) return { state: { ...state, lastWrong: null }, outcome: 'duplicate' }
      const expected = correct[state.path.length]
      if (id !== expected) {
        return { state: { ...state, wrongs: state.wrongs + 1, lastWrong: id }, outcome: 'wrong' }
      }
      const path = [...state.path, id]
      const outcome = path.length === correct.length ? 'done' : path.length === 1 ? 'start' : 'link'
      return { state: { ...state, path, lastWrong: null }, outcome }
    }
    case 'undo':
      if (!state.path.length) return { state, outcome: 'noop' }
      return { state: { ...state, path: state.path.slice(0, -1), lastWrong: null }, outcome: 'undo' }
    case 'reset':
      return { state: { ...state, path: [], lastWrong: null }, outcome: 'reset' }
    default:
      return { state, outcome: 'noop' }
  }
}

const connect_order = {
  id: 'connect_order',
  label: 'Ligar as peças',
  createState: (item) => ({
    mode: 'link',
    path: [],
    wrongs: 0,
    lastWrong: null,
    order: (item.initialOrder || item.correctOrder).slice(),
  }),
  reduce(state, action, item) {
    if (action.type === 'mode') {
      const next = action.mode === 'buttons' ? 'buttons' : 'link'
      return {
        state: { ...state, mode: next, path: [], wrongs: 0, lastWrong: null, order: (item.initialOrder || item.correctOrder).slice() },
        outcome: 'mode',
      }
    }
    if (state.mode === 'buttons') {
      if (action.type === 'move') return { state: { ...state, order: action.order.slice() }, outcome: 'move' }
      return { state, outcome: 'noop' }
    }
    return linkReduce(state, action, item)
  },
  isComplete: (state, item) =>
    state.mode === 'link' ? state.path.length === item.correctOrder.length : state.order.length > 0,
  answerOf: (state) => (state.mode === 'link' ? state.path : state.order),
  evaluate: (item, answer, ctx) => evaluateOrderLike(item, answer, { ...ctx, wrongAttempts: ctx?.wrongAttempts || 0 }),
}



const fill = {
  id: 'fill',
  label: 'Completar lacunas',
  createState: (item) => ({
    filled: Object.fromEntries((item.blanks || []).map((b) => [b.id, null])),
    sel: item.blanks?.[0]?.id || null,
    wrongs: 0,
    lastWrong: null,
  }),
  reduce(state, action, item) {
    if (action.type === 'select_blank') {
      if (!(action.blank in state.filled) || state.filled[action.blank]) return { state, outcome: 'noop' }
      return { state: { ...state, sel: action.blank, lastWrong: null }, outcome: 'select' }
    }
    if (action.type === 'pick') {
      const key = state.sel && !state.filled[state.sel] ? state.sel : item.blanks.find((b) => !state.filled[b.id])?.id
      if (!key) return { state, outcome: 'noop' }
      const expected = item.blanks.find((b) => b.id === key).answer
      if (action.id !== expected) {
        return {
          state: { ...state, wrongs: state.wrongs + 1, lastWrong: { blank: key, option: action.id } },
          outcome: 'wrong',
        }
      }
      const filled = { ...state.filled, [key]: action.id }
      const nextEmpty = item.blanks.find((b) => !filled[b.id])?.id || null
      return {
        state: { ...state, filled, sel: nextEmpty, lastWrong: null },
        outcome: nextEmpty ? 'correct_blank' : 'all_filled',
      }
    }
    return { state, outcome: 'noop' }
  },
  isComplete: (state, item) => item.blanks.every((b) => !!state.filled[b.id]),
  answerOf: (state) => ({ ...state.filled }),
  evaluate(item, answer, { maxHintLevelUsed = 0, wrongAttempts = 0 } = {}) {
    const reveal = maxHintLevelUsed >= 3
  const guided = maxHintLevelUsed > 0
    const answers = answer || {}
    const wrong = item.blanks.filter((b) => answers[b.id] !== b.answer)
    const ok = wrong.length === 0
    const code = wrong[0]?.id || 'blank'
    return {
      ok,
      code: ok ? 'ok' : code,
      message: ok
        ? item.feedback?.ok
        : item.feedback?.errors?.[code] || item.feedback?.wrong || 'Alguma lacuna ainda não fecha.',
      claimedLevel: ok ? claimedLevelFor(item, { clean: !guided && wrongAttempts === 0 }) : 'none',
      usedRevealHint: reveal && ok,
      wrongAttempts,
    }
  },
}



const investigate = {
  id: 'investigate',
  label: 'Investigar uma linha',
  createState: () => ({ chosen: null, wrongs: 0, lastWrong: null }),
  reduce(state, action, item) {
    if (action.type !== 'tap' || state.chosen) return { state, outcome: 'noop' }
    if (action.id === item.culpritId) return { state: { ...state, chosen: action.id, lastWrong: null }, outcome: 'found' }
    return { state: { ...state, wrongs: state.wrongs + 1, lastWrong: action.id }, outcome: 'wrong' }
  },
  isComplete: (state) => !!state.chosen,
  answerOf: (state) => state.chosen,
  evaluate(item, answer, { maxHintLevelUsed = 0, wrongAttempts = 0 } = {}) {
    const reveal = maxHintLevelUsed >= 3
  const guided = maxHintLevelUsed > 0
    const ok = answer === item.culpritId
    return {
      ok,
      code: ok ? 'ok' : answer || 'empty',
      message: ok ? item.feedback?.ok : item.feedback?.lines?.[answer] || item.feedback?.wrong || 'Essa linha não é a causa.',
      claimedLevel: ok ? claimedLevelFor(item, { clean: !guided && wrongAttempts === 0 }) : 'none',
      usedRevealHint: reveal && ok,
      wrongAttempts,
    }
  },
}


export function labelOf(item, action) {
  if (!action) return ''
  if (action.type === 'pick' || action.type === 'select') return item.options?.find((o) => o.id === action.id)?.label || action.id || ''
  if (action.type === 'tap' && item.pool) return item.pool.find((p) => p.id === action.id)?.text || action.id || ''
  if (action.type === 'select_blank') return `lacuna ${action.blank}`
  return item.lines?.find((l) => l.id === action.id)?.text || action.id || ''
}



export function checkWriteSource(text, item) {
  const line = String(text || '').trim()
  if (!line) return { error: 'Escreva o comando que mostra a mensagem na tela.' }
  if (!/^escreval\s*\(/i.test(line)) return { error: 'Use o comando escreval("...") para mostrar a mensagem na tela.' }
  if (!line.endsWith(')')) return { error: 'Falta fechar os parênteses: escreval( ... ).' }
  const inner = line.slice(line.indexOf('(') + 1, -1).trim()
  if (!/^".*"$/.test(inner)) return { error: 'A mensagem precisa estar entre aspas.' }
  const msg = inner.slice(1, -1)
  if (msg !== item.expectText) return { error: 'Quase! Confira se a mensagem está igual à pedida.' }
  return { ok: true, out: msg }
}

const write = {
  id: 'write',
  label: 'Escrever o comando',
  createState: () => ({ text: '', wrongs: 0 }),
  reduce(state, action) {
    if (action.type === 'type') return { state: { ...state, text: String(action.text ?? '') }, outcome: 'type' }
    if (action.type === 'insert') return { state: { ...state, text: state.text + action.text }, outcome: 'type' }
    if (action.type === 'clear') return { state: { ...state, text: '' }, outcome: 'type' }
    return { state, outcome: 'noop' }
  },
  isComplete: (state) => state.text.trim().length > 0,
  answerOf: (state) => state.text,
  evaluate(item, answer, { maxHintLevelUsed = 0, wrongAttempts = 0 } = {}) {
    const reveal = maxHintLevelUsed >= 3
  const guided = maxHintLevelUsed > 0
    const check = checkWriteSource(answer, item)
    const ok = !!check.ok
    return {
      ok,
      code: ok ? 'ok' : 'write',
      message: ok ? item.feedback?.ok : check.error,
      claimedLevel: ok ? claimedLevelFor(item, { clean: !guided && wrongAttempts === 0 }) : 'none',
      usedRevealHint: reveal && ok,
      wrongAttempts,
    }
  },
}


export const MECHANICS = { mc, teach_match, order, connect_order, fill, investigate, write, predict, modify, debug, build }

export function mechanicFor(type) {
  return MECHANICS[type] || null
}

export function createStateFor(item) {
  return MECHANICS[item.type].createState(item)
}

export function reduceFor(item, state, action) {
  return MECHANICS[item.type].reduce(state, action, item)
}

export function evaluateFor(item, answer, ctx = {}) {
  const m = MECHANICS[item.type]
  if (!m) return { ok: false, code: 'unsupported', message: 'Tipo de item não suportado.', wrongAttempts: 0 }
  return m.evaluate(item, answer, ctx)
}
