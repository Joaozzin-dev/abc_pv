import { buzz } from '../lib/haptics'

export function setSfxEnabled() {}

export async function playSfx(name) {
  const n = String(name || '').toLowerCase()
  if (n === 'win' || /level|victory|complete|finish/.test(n)) {
    buzz.win()
    return
  }
  if (/fail|bad|error|wrong|lose|lock/.test(n)) {
    buzz.fail()
    return
  }
  if (/deploy|good|success|correct|ok|star|rank|done|ticket/.test(n)) {
    buzz.ok()
    return
  }
  if (/warn/.test(n)) {
    buzz.warning()
    return
  }
  if (/tap|click|select|pick|press/.test(n)) {
    buzz.tap()
    return
  }
  buzz.light()
}
