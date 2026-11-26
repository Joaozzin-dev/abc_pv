
import { evaluateFor } from './mechanics/index.js'

export function evaluateAnswer(item, answer, opts = {}) {
  if (!item) return { ok: false, code: 'no_item', message: 'Item ausente.', wrongAttempts: 0 }
  const ev = evaluateFor(item, answer, opts)
  if (ev.ok && item.type === 'write' && typeof opts.runProgram === 'function') {
    const source = `algoritmo "${item.title || 'programa'}"\ninicio\n${String(answer).trim()}\nfim`
    const run = evaluateProgramWithAbc(opts.runProgram, source, [{ expectOutput: item.expectText }])
    if (!run.ok) return { ...ev, ok: false, code: 'run', message: item.feedback?.run || 'O programa não rodou como esperado. Confira a mensagem.', runReason: run.reason }
  }
  return ev
}


export function evaluateProgramWithAbc(runProgram, source, tests = []) {
  if (typeof runProgram !== 'function') {
    return { ok: false, reason: 'interpretador indisponível' }
  }
  try {
    for (const t of tests) {
      const res = runProgram(source, t.inputs || {})
      if (res.error || (Array.isArray(res.errors) && res.errors.length) || res.ok === false) {
        const first = res.error || (res.errors && res.errors[0])
        const reason = typeof first === 'string' ? first : (first && first.message) || 'erro na execução'
        return { ok: false, reason, detail: res }
      }
      const out = (res.output || []).join('\n')
      if (t.expectOutput != null && out !== t.expectOutput) {
        return { ok: false, reason: 'saída diferente do esperado', detail: { out, expect: t.expectOutput } }
      }
    }
    return { ok: true }
  } catch (e) {
    return { ok: false, reason: String(e && e.message ? e.message : e) }
  }
}
