
import { textOf } from '../mechanics/programs.js'

const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim().toLowerCase()

function optionById(item, id) {
  return (item.options || []).find((o) => o.id === id) || null
}

function lineById(lines, id) {
  return (lines || []).find((l) => l.id === id) || null
}

export function answerLinesOf(item) {
  switch (item.type) {
    case 'mc': {
      const o = optionById(item, item.correctId)
      return o ? [o.label] : []
    }
    case 'teach_match':
      return (item.matches || []).map((m) => optionById(item, m.correct)?.label).filter(Boolean)
    case 'order':
    case 'connect_order':
      return (item.correctOrder || []).map((id) => lineById(item.lines, id)?.text).filter(Boolean)
    case 'fill': {
      const filled = {}
      for (const b of item.blanks || []) filled[b.id] = optionById(item, b.answer)?.label || ''
      return (item.template || []).map((row) =>
        row.map((seg) => (seg.b ? filled[seg.b] : seg.t || '')).join('')
      )
    }
    case 'investigate':
      return [lineById(item.lines, item.culpritId)?.text].filter(Boolean)
    case 'write':
      return item.expectText ? [`escreval("${item.expectText}")`] : []
    case 'predict': {
      const o = optionById(item, item.correctId)
      return o ? o.output || [] : []
    }
    case 'modify': {
      const o = optionById(item, item.correctId)
      return o ? [o.text] : []
    }
    case 'debug': {
      const o = optionById(item, item.correctFixId)
      return o ? [o.text] : []
    }
    case 'build':
      return (item.solution || []).map((id) => textOf((item.pool || []).find((p) => p.id === id)))
    default:
      return []
  }
}

export function revealsAnswer(item, text) {
  const answer = answerLinesOf(item).map(clean).filter(Boolean)
  if (!answer.length) return false
  const hay = clean(text)
  if (!hay) return false
  if (answer.length === 1) return answer[0].length >= 6 && hay.includes(answer[0])
  return answer.every((l) => hay.includes(l))
}

export function explanationRevealsAnswer(item) {
  const material = [
    item.scene,
    item.explain,
    item.example,
    ...(item.teachCards || []).map((c) => `${c.title || ''} ${c.body || ''}`),
  ]
    .filter(Boolean)
    .join('\n')
  return revealsAnswer(item, material)
}


export function effectiveHintLevel(item, hintLevel = 0, feedbackRevealed = false) {
  const explained = explanationRevealsAnswer(item) ? 3 : 0
  return Math.max(hintLevel || 0, explained, feedbackRevealed ? 3 : 0)
}

export function feedbackRevealsAnswer(item, ev) {
  return !!ev && ev.ok === false && revealsAnswer(item, ev.message)
}
