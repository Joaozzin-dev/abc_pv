import { useStore } from '../../src/store/useStore.js'
import { createFase1Session, pickNextItem } from '../../src/fase1/session.js'

await new Promise((r) => setTimeout(r, 30))
const learner = useStore.getState().learnerAdaptive
const session = createFase1Session(learner)
process.stdout.write(
  JSON.stringify({
    attemptIds: (learner?.attempts || []).map((a) => a.id),
    conceptKeys: Object.keys(learner?.concepts || {}).sort(),
    nextFromRestoredSession: pickNextItem(session),
  })
)
process.exit(0)
