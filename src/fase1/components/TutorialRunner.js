
import { useEffect, useMemo, useRef, useState } from 'react'
import { AccessibilityInfo } from 'react-native'
import { View, Text } from '../../lib/themedRN'
import { C } from '../../lib/colors'
import { PixelBox } from '../../lib/pixel'
import ActivityShell from '../../activities/ActivityShell'
import { ChunkyButton, Msg } from '../../activities/ui'
import { TUTORIALS } from '../tutorial/catalog'
import { createStateFor, reduceFor, mechanicFor, labelOf } from '../mechanics/index'
import { getCharacter, pickLine } from '../characters'
import { speakCharacter, stopSpeech } from '../speech'
import { playSfx } from '../sfx'
import CharacterStage from './CharacterStage'
import Interaction, { announceFor } from './Interactions'

const TOUCH_ACTIONS = new Set(['tap', 'pick', 'select_blank', 'select', 'match', 'move'])

export default function TutorialRunner({ tutorialId, onDone, onSkip }) {
  const tut = TUTORIALS[tutorialId] || TUTORIALS.intro
  const total = tut.steps.length
  const [i, setI] = useState(0)
  const step = tut.steps[i]
  const speaker = getCharacter(step.characterId || tut.steps.find((s) => s.characterId)?.characterId)

  const sandbox = step.sandbox || null
  const [sbState, setSbState] = useState(null)
  const sbRef = useRef(null)
  const [wrongCount, setWrongCount] = useState(0)
  const [note, setNote] = useState(null)
  const timers = useRef([])

  const sayText = useMemo(
    () => (step.kind === 'say' ? step.body || pickLine(step.characterId, step.outcome) : null),
    [i]
  )

  function applyTo(box, action) {
    const r = reduceFor(box, sbRef.current, action)
    sbRef.current = r.state
    setSbState({ step: i, state: r.state })
    if (r.outcome === 'wrong') {
      setWrongCount((n) => n + 1)
      playSfx('fail')
    } else if (TOUCH_ACTIONS.has(action.type)) {
      playSfx('tap')
    }
    const text = announceFor(r.outcome, labelOf(box, action))
    setNote(text)
    if (text) {
      try {
        AccessibilityInfo.announceForAccessibility?.(text)
      } catch (_) {}
    }
  }

  useEffect(() => {
    timers.current.forEach(clearTimeout)
    timers.current = []
    setWrongCount(0)
    setNote(null)

    if (step.sandbox) {
      const s = createStateFor(step.sandbox)
      sbRef.current = s
      setSbState({ step: i, state: s })
    } else {
      setSbState(null)
    }

    if (step.kind === 'demo') {
      let acc = 0
      step.script.forEach(({ delay, action }) => {
        acc += delay
        timers.current.push(setTimeout(() => applyTo(step.sandbox, action), acc))
      })
    }

    const speakTimer =
      step.kind === 'say'
        ? setTimeout(() => speakCharacter(`${speaker.name}. ${sayText}`), 300)
        : null

    return () => {
      timers.current.forEach(clearTimeout)
      timers.current = []
      if (speakTimer) clearTimeout(speakTimer)
      stopSpeech()
    }
  }, [i])

  const live = sandbox ? (sbState && sbState.step === i ? sbState.state : createStateFor(sandbox)) : null
  const passed = sandbox ? mechanicFor(sandbox.type).isComplete(live, sandbox) : false
  const previousDemo = (() => {
    for (let k = i - 1; k >= 0; k -= 1) if (tut.steps[k].kind === 'demo') return k
    return -1
  })()

  function next() {
    if (i >= total - 1) return onDone?.()
    setI(i + 1)
  }

  const canContinue = step.kind !== 'practice' || passed

  const footer = (
    <View>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
        {i > 0 && step.kind !== 'practice' ? (
          <View style={{ flex: 1 }}>
            <ChunkyButton label="Anterior" tone="ghost" onPress={() => setI(i - 1)} />
          </View>
        ) : null}
        <View style={{ flex: 1 }}>
          <ChunkyButton
            label={i >= total - 1 ? 'Concluir' : 'Continuar'}
            tone="green"
            disabled={!canContinue}
            onPress={next}
          />
        </View>
      </View>
      {step.kind === 'practice' && wrongCount >= 2 && previousDemo >= 0 ? (
        <ChunkyButton label="Ver a demonstração de novo" tone="ghost" onPress={() => setI(previousDemo)} />
      ) : null}
      <ChunkyButton label="Pular tutorial" tone="ghost" onPress={() => onSkip?.()} />
    </View>
  )

  return (
    <ActivityShell
      title={tut.title}
      subtitle={`Passo ${i + 1} de ${total}${step.kind === 'practice' ? ' · treino (não conta)' : ''}`}
      onClose={() => onSkip?.()}
      footer={footer}
    >
      {step.kind === 'say' ? (
        <View>
          <CharacterStage
            characterId={step.characterId}
            kind={step.outcome || 'ask'}
            text={sayText}
            onSpeak={() => speakCharacter(`${speaker.name}. ${sayText}`)}
          />
          <PixelBox fill={C.card} edge={C.line} shadow={C.line} pad={14}>
            <Text accessibilityRole="header" style={{ color: C.ink, fontWeight: '900', fontSize: 18, marginBottom: 6 }}>
              {step.title}
            </Text>
            <Text style={{ color: C.inkSoft, fontWeight: '600', fontSize: 15, lineHeight: 22 }}>{sayText}</Text>
          </PixelBox>
        </View>
      ) : null}

      {step.kind === 'demo' ? (
        <View>
          <Text style={{ color: C.ink, fontWeight: '800', fontSize: 15, lineHeight: 22, marginBottom: 12 }}>{step.caption}</Text>
          <PixelBox fill={C.card} edge={C.line} shadow={C.line} pad={12}>
            <Interaction item={step.sandbox} state={live} dispatch={() => {}} disabled allowModeToggle={false} />
          </PixelBox>
          {note ? <Msg tone="green" text={note} /> : null}
        </View>
      ) : null}

      {step.kind === 'practice' ? (
        <View>
          <Text style={{ color: C.ink, fontWeight: '800', fontSize: 15, lineHeight: 22, marginBottom: 12 }}>{step.caption}</Text>
          <PixelBox fill={C.card} edge={C.line} shadow={C.line} pad={12}>
            <Interaction
              item={step.sandbox}
              state={live}
              dispatch={(action) => applyTo(step.sandbox, action)}
              allowModeToggle={false}
            />
          </PixelBox>
          {note ? <Msg tone={wrongCount > 0 && !passed ? 'orange' : 'green'} text={note} /> : null}
          {passed ? (
            <Msg tone="green" text="Treino concluído. Toque em Continuar." />
          ) : wrongCount >= 1 && step.failHint ? (
            <Msg tone="orange" text={step.failHint} />
          ) : null}
        </View>
      ) : null}
    </ActivityShell>
  )
}
