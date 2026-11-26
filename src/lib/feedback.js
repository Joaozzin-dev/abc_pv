import { sfx } from './sounds'
import { buzz } from './haptics'

export { setHapticsEnabled } from './haptics'

let installed = false

function kindFor(name) {
  const n = String(name).toLowerCase()
  if (n === 'win' || /level|victory|complete|finish/.test(n)) return 'win'
  if (/fail|bad|error|wrong|lose|lock/.test(n)) return 'error'
  if (/deploy|good|success|correct|ok|star|rank|done|ticket/.test(n)) return 'success'
  if (/warn|block/.test(n)) return 'warning'
  if (/tap|click|select|pick|press/.test(n)) return 'tap'
  return 'light'
}

export function installFeedback() {
  if (installed || !sfx) return
  installed = true
  for (const k of Object.keys(sfx)) {
    const fn = sfx[k]
    if (typeof fn !== 'function') continue
    const already = fn.toString().includes('buzz')
    if (already) continue
    try {
      sfx[k] = function patched(...a) {
        buzz[kindFor(k)]?.()
        return fn.apply(this, a)
      }
    } catch (_) {}
  }
}

export function playRankingOpen() {
  const f = sfx?.ranking || sfx?.deploy || sfx?.tap
  f?.call(sfx)
}

export function feedbackOk() {
  buzz.ok()
}

export function feedbackFail() {
  buzz.fail()
}

export function feedbackWin() {
  buzz.win()
}

export function feedbackTap() {
  buzz.tap()
}
