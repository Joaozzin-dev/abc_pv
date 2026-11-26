
import { View, Ionicons } from '../../lib/themedRN'
import { C } from '../../lib/colors'
import { progressSummary } from '../progressStates'

const LOOK = {
  done: { icon: 'checkmark', bg: C.success, fg: C.onPrimary, edge: C.successDark },
  help: { icon: 'bulb', bg: C.orange, fg: C.white, edge: C.orangeDark },
  missed: { icon: 'close', bg: C.error, fg: C.white, edge: C.errorDark },
  current: { icon: null, bg: C.card, fg: C.phaseAccent, edge: C.phaseAccent },
  todo: { icon: null, bg: C.bgDeep, fg: C.muted, edge: C.line },
}

export default function ProgressDots({ states = [] }) {
  if (!states.length) return null
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`Progresso da trilha: ${progressSummary(states)}`}
      style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}
    >
      {states.map((d, i) => {
        const l = LOOK[d.state] || LOOK.todo
        return (
          <View
            key={d.id + i}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={{
              width: 22,
              height: 22,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: l.bg,
              borderWidth: d.state === 'current' ? 3 : 2,
              borderColor: l.edge,
              borderRadius: 4,
            }}
          >
            {l.icon ? <Ionicons name={l.icon} size={14} color={l.fg} /> : null}
          </View>
        )
      })}
    </View>
  )
}
