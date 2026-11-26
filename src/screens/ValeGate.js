
import { useStore } from '../store/useStore'
import ValeSilencioScreen from './ValeSilencioScreen'
import SemRedeConectado from './SemRedeConectado'
import { phaseEnd } from '../lib/analytics'

export default function ValeGate(props) {
  const valeId = useStore((s) => s.valeId) || 'vale1'
  const setScreen = useStore((s) => s.setScreen)

  const back = () => {
    try {
      phaseEnd?.('vale', 'close')
    } catch (_) {}
    setScreen?.('jornada')
    props.onClose?.()
  }

  if (valeId === 'vale2') {
    return (
      <SemRedeConectado
        onClose={back}
        onFinish={({ score = 0, xp = 0, mistakes = 0, goal } = {}) => {
          const st = useStore.getState()
          const prev = st.progress?.vale2 || {}
          useStore.setState({
            progress: {
              ...st.progress,
              vale2: {
                ...prev,
                lastPlayedAt: Date.now(),
                lastScore: score,
                lastGoal: goal,
                lastMistakes: mistakes,
              },
            },
          })
          try {
            phaseEnd?.('vale', 'finish', { score, xp, mistakes })
          } catch (_) {}
        }}
      />
    )
  }

  return <ValeSilencioScreen {...props} onClose={back} />
}
