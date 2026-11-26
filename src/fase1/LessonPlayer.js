
import { useEffect, useMemo, useRef, useState } from 'react'
import { AccessibilityInfo } from 'react-native'
import { View, Text } from '../lib/themedRN'
import ActivityShell from '../activities/ActivityShell'
import { ChunkyButton, CodeCard, Msg, MONO, SectionLabel } from '../activities/ui'
import HintsPanel from '../activities/HintsPanel'
import { C } from '../lib/colors'
import { PixelBox } from '../lib/pixel'
import { getItem, itemsForObjective } from './bank/items'
import { evaluateAnswer } from './evaluate'
import { createFase1Session, pickNextItem, recordItemAttempt } from './session'
import { effectiveHintLevel, feedbackRevealsAnswer } from './bank/reveal'
import { getCharacter, pickLine } from './characters'
import { attemptReaction, hintOutcome, nextStreaks, isAutonomous } from './coach'
import { speakCharacter, stopSpeech } from './speech'
import { runProgram } from '../engine/abc'
import { useStore } from '../store/useStore'
import { useProfileCompanion, companionLine } from './profileBridge'
import { tutorialProgress } from './tutorial/progress'
import { TUTORIALS } from './tutorial/catalog'
import { MECHANICS, createStateFor, reduceFor, mechanicFor, labelOf } from './mechanics/index'
import { playSfx } from './sfx'
import CharacterStage from './components/CharacterStage'
import FeedbackCard from './components/FeedbackCard'
import Interaction, { announceFor, ExecutionPanel } from './components/Interactions'
import TutorialRunner from './components/TutorialRunner'
import ProgressDots from './components/ProgressDots'
import StageFade from './components/StageFade'
import { dotStates } from './progressStates'
import { realTotals, report as objectiveReport } from './planner'
import { arePhaseObjectivesSatisfied, PHASE_OBJECTIVE_ORDER } from '../activities/adaptive/index.js'


function planNext(sess) {
  const next = pickNextItem(sess)
  if (next.action === 'item') return { kind: 'item', id: next.itemId, sess }
  return { kind: 'complete', sess, gap: next.action === 'gap', reason: next.reason }
}

function tutorialFor(item, known) {
  if (!known.intro) return 'intro'
  const m = mechanicFor(item.type)
  if (m && !m.defaultKnown && !known[item.type]) return item.type
  return null
}

function objectiveLines(session) {
  return objectiveReport(session.learner)
}

const TOUCH_ACTIONS = new Set(['tap', 'pick', 'select_blank', 'select', 'match', 'move'])

const MISSING = {
  mc: 'Escolha uma opção para verificar.',
  teach_match: 'Associe todas as peças para verificar.',
  connect_order: 'Ligue todas as peças para verificar.',
  order: 'Monte a ordem para verificar.',
  fill: 'Preencha todas as lacunas para verificar.',
  investigate: 'Toque na linha que causa o problema para verificar.',
  write: 'Escreva o comando para verificar.',
}


function QuestionText({ text }) {
  return (
    <View style={{ marginBottom: 12 }}>
      {text.split('\n\n').map((part, i) =>
        part.includes('\n') ? (
          <View key={i} style={{ backgroundColor: C.card, borderRadius: 12, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: C.line }}>
            {part.split('\n').map((ln, j) => (
              <Text key={j} style={{ fontFamily: MONO, color: C.ink, fontSize: 14, lineHeight: 21 }}>
                {ln || ' '}
              </Text>
            ))}
          </View>
        ) : (
          <Text key={i} style={{ color: C.ink, fontWeight: '800', fontSize: 16, lineHeight: 23, marginBottom: 8 }}>
            {part}
          </Text>
        )
      )}
    </View>
  )
}

function ExampleCard({ code }) {
  return (
    <View style={{ marginBottom: 12 }}>
      <SectionLabel>EXEMPLO</SectionLabel>
      <CodeCard title="exemplo.abc">
        <View style={{ padding: 12 }}>
          {code.split('\n').map((ln, n) => (
            <Text key={n} style={{ fontFamily: MONO, fontSize: 13, color: C.codeText, lineHeight: 20 }}>
              {ln || ' '}
            </Text>
          ))}
        </View>
      </CodeCard>
    </View>
  )
}


export default function LessonPlayer({ onClose }) {
  const finishPhase = useStore((s) => s.finishPhase)
  const setLearnerAdaptive = useStore((s) => s.setLearnerAdaptive)
  const progress = useStore((s) => s.progress) || {}
  const profile = useProfileCompanion()
  const companion = { label: profile.label, image: profile.image, role: profile.role }

  const [session, setSession] = useState(() => createFase1Session(useStore.getState().learnerAdaptive))
  const [known, setKnown] = useState({})
  const [knownReady, setKnownReady] = useState(false)
  const [stage, setStage] = useState('loading')
  const [tutorialId, setTutorialId] = useState(null)
  const [helpReturn, setHelpReturn] = useState(null)
  const stars = realTotals(session.learner).stars
  const [itemId, setItemId] = useState(null)
  const [mech, setMech] = useState(null)
  const [hintLevel, setHintLevel] = useState(0)
  const [feedback, setFeedback] = useState(null)
  const [gapReason, setGapReason] = useState(null)
  const streaks = useRef({ wrong: 0, clean: 0 })
  const askedAt = useRef(0)
  const lastWrongKey = useRef({})
  const helpOpened = useRef(new Set())
  const revealedByFeedback = useRef(new Set())

  const item = itemId ? getItem(itemId) : null
  const char = getCharacter(item?.characterId || profile.narrativeTone)
  const mechDef = item ? mechanicFor(item.type) : null
  const firstItem = session.stepIndex === 0
  const locked = stage === 'feedback'
  const canVerify = !!(item && mech && mechDef.isComplete(mech, item))

  const hints = (item?.hints || []).map((h) => ({ level: h.level, text: h.text, kind: h.reveals ? 'quase' : 'orientadora' }))

  const bubble = useMemo(() => {
    if (!item) return null
    if (stage === 'feedback' && feedback) return { outcome: feedback.reaction, text: feedback.line }
    if (stage === 'teach') {
      const outcome = firstItem ? 'intro' : 'explain'
      return { outcome, text: pickLine(item.characterId, outcome) }
    }
    if (stage === 'ask') {
      if (hintLevel > 0) {
        const outcome = hintOutcome(hintLevel)
        return { outcome, text: pickLine(item.characterId, outcome) }
      }
      return { outcome: 'ask', text: item.scene || pickLine(item.characterId, 'ask') }
    }
    return null
  }, [itemId, stage, hintLevel > 0, feedback])

  const completeLine = useMemo(() => (stage === 'complete' ? pickLine('sarue', 'complete') : null), [stage])


  function loadItem(id, knownMap) {
    const it = getItem(id)
    setItemId(id)
    setMech(createStateFor(it))
    setHintLevel(0)
    setFeedback(null)
    const tut = tutorialFor(it, knownMap)
    if (tut) {
      setTutorialId(tut)
      setHelpReturn(null)
      setStage('tutorial')
    } else {
      setStage(it.teachCards || it.explain ? 'teach' : 'ask')
    }
  }

  function applyPlan(plan, knownMap) {
    setSession(plan.sess)
    if (plan.kind === 'item') return loadItem(plan.id, knownMap)
    setItemId(null)
    setGapReason(plan.gap ? plan.reason || null : null)
    setStage('complete')
  }

  useEffect(() => {
    let live = true
    Promise.all(
      ['intro', ...Object.keys(MECHANICS)].map(async (k) => [k, await tutorialProgress.isDone(k)])
    ).then((entries) => {
      if (!live) return
      setKnown(Object.fromEntries(entries))
      setKnownReady(true)
    })
    return () => {
      live = false
      stopSpeech()
    }
  }, [])

  useEffect(() => {
    if (!knownReady) return
    applyPlan(planNext(createFase1Session(useStore.getState().learnerAdaptive)), known)
  }, [knownReady])

  useEffect(() => {
    if (stage === 'ask') askedAt.current = Date.now()
  }, [itemId, stage])

  useEffect(() => {
    if (!item || !bubble) return
    const t = setTimeout(() => speakCharacter(companionLine(profile.label, bubble.text)), 300)
    return () => clearTimeout(t)
  }, [bubble])

  useEffect(() => {
    if (stage === 'complete') playSfx('win')
  }, [stage])


  function dispatch(action) {
    if (!item || stage !== 'ask') return
    const r = reduceFor(item, mech, action)
    setMech(r.state)
    if (r.outcome === 'wrong') {
      playSfx('fail')
      speakCharacter(companionLine(profile.label, pickLine(item.characterId, 'wrong_link')))
    } else if (TOUCH_ACTIONS.has(action.type)) {
      playSfx('tap')
    }
    const text = announceFor(r.outcome, labelOf(item, action))
    if (text) {
      try {
        AccessibilityInfo.announceForAccessibility?.(text)
      } catch (_) {}
    }
  }

  function verify() {
    if (!item || stage !== 'ask' || !canVerify) return
    const answer = mechDef.answerOf(mech)
    const hintFx = effectiveHintLevel(item, hintLevel, revealedByFeedback.current.has(item.id))
    const ev = evaluateAnswer(item, answer, { maxHintLevelUsed: hintFx, wrongAttempts: mech.wrongs || 0, runProgram })
    const prior = session.learner?.attempts || []
    const hintUsed = hintFx > 0
    const answerKey = JSON.stringify(answer)
    const reaction = attemptReaction({
      objectiveId: item.objectiveId,
      activityId: item.id,
      prior,
      ok: ev.ok,
      hintUsed,
      answerKey,
      lastWrongKey: lastWrongKey.current[item.id],
      helpedBefore: helpOpened.current.has(item.id),
      elapsedMs: Date.now() - askedAt.current,
      wrongStreak: streaks.current.wrong,
      cleanStreak: streaks.current.clean,
    })
    if (!ev.ok) lastWrongKey.current[item.id] = answerKey
    if (feedbackRevealsAnswer(item, ev)) revealedByFeedback.current.add(item.id)
    const nextSession = recordItemAttempt(session, item, ev, hintFx)
    setSession(nextSession)
    setLearnerAdaptive(nextSession.learner)
    streaks.current = nextStreaks(streaks.current, ev.ok, hintUsed)
    const line = pickLine(item.characterId, reaction)
    setFeedback({ ...ev, why: item.feedback?.why || null, reaction, line })
    setStage('feedback')
    playSfx(ev.ok ? (hintLevel > 0 ? 'success' : 'good') : 'fail')
    speakCharacter(companionLine(profile.label, line + ' ' + (ev.message || '')))
  }

  function revealHint() {
    const next = Math.min(hints.length, hintLevel + 1)
    setHintLevel(next)
    const h = item.hints[next - 1]
    if (h) speakCharacter(companionLine(profile.label, pickLine(item.characterId, hintOutcome(next)) + ' ' + h.text))
  }

  function goNext() {
    stopSpeech()
    applyPlan(planNext(session), known)
  }

  function openHelp() {
    stopSpeech()
    if (item) helpOpened.current.add(item.id)
    setHelpReturn(stage)
    setTutorialId(TUTORIALS[item.type] ? item.type : 'intro')
    setStage('tutorial')
  }

  function finishTutorial() {
    stopSpeech()
    if (helpReturn) {
      setStage(helpReturn)
      setHelpReturn(null)
      return
    }
    const id = tutorialId
    tutorialProgress.markDone(id)
    const nextKnown = { ...known, [id]: true }
    setKnown(nextKnown)
    const tut = item ? tutorialFor(item, nextKnown) : null
    if (tut) {
      setTutorialId(tut)
      return
    }
    setStage(item.teachCards || item.explain ? 'teach' : 'ask')
  }

  function close() {
    stopSpeech()
    onClose?.()
  }

  function unlockMap() {
    const phaseDone = arePhaseObjectivesSatisfied(session.learner, PHASE_OBJECTIVE_ORDER.fase1)
    if (phaseDone && finishPhase && !progress.fase1?.done) finishPhase('fase1', realTotals(session.learner))
    close()
  }


  if (!knownReady || stage === 'loading') return <View style={{ flex: 1, backgroundColor: C.bg }} />

  if (stage === 'tutorial') {
    return <TutorialRunner key={tutorialId} tutorialId={tutorialId} onDone={finishTutorial} onSkip={finishTutorial} />
  }

  if (stage === 'complete') {
    const lines = objectiveLines(session)
    const completeSummary = {
      lines,
      satisfied: lines.filter((o) => o.satisfied),
      pending: lines.filter((o) => !o.satisfied).map((o) => o.title),
      phaseDone: arePhaseObjectivesSatisfied(session.learner, PHASE_OBJECTIVE_ORDER.fase1),
    }
    return (
      <ActivityShell
        title="Trecho concluído"
        subtitle={`Habilidades comprovadas ${completeSummary.satisfied.length} de ${completeSummary.lines.length} · ★ ${stars}/5`}
        onClose={close}
        footer={
          <View>
            {completeSummary.phaseDone && !progress.fase1?.done ? (
              <ChunkyButton label="Desbloquear no mapa" tone="green" onPress={unlockMap} />
            ) : null}
            <ChunkyButton label="Voltar à Jornada" tone="ghost" onPress={close} />
          </View>
        }
      >
        <CharacterStage
          characterId="sarue"
          kind="complete"
          text={completeLine}
          companion={companion}
          onSpeak={() => speakCharacter(companionLine(profile.label, completeLine))}
        />
        {completeSummary.phaseDone ? (
          <Text style={{ color: C.ink, fontWeight: '800', fontSize: 15, marginBottom: 8 }}>
            Todas as habilidades desta fase têm evidência autônoma.
          </Text>
        ) : (
          <Text style={{ color: C.ink, fontWeight: '800', fontSize: 15, marginBottom: 8 }}>
            Ainda não liberado: falta evidência autônoma em {completeSummary.pending.join(', ')}.
          </Text>
        )}
        {completeSummary.lines.map((o) => (
          <Text key={o.objectiveId} style={{ color: C.muted, fontWeight: '600', fontSize: 13, lineHeight: 19, marginBottom: 6 }}>
            {o.satisfied ? '✔ ' : '○ '}{o.title}: {o.satisfied ? 'comprovado sem ajuda' : 'ainda não comprovado'}
            {o.learningFails ? ` · erros de aprendizagem: ${o.learningFails}` : ''}
            {o.guidedCount ? ` · acertos com ajuda: ${o.guidedCount}` : ''}
          </Text>
        ))}
        <Text style={{ color: C.muted, fontWeight: '600', fontSize: 13, lineHeight: 19, marginBottom: 12 }}>
          Estrelas medem tentativas autônomas nesta sessão; domínio consistente depende de evidências em dias diferentes.
        </Text>
        {!completeSummary.phaseDone && gapReason ? (
          <Text accessibilityRole="text" style={{ color: C.ink, fontWeight: '700', fontSize: 14, lineHeight: 20, marginBottom: 12 }}>
            Próximo passo: {gapReason}
          </Text>
        ) : null}
      </ActivityShell>
    )
  }

  if (!item || !bubble) return <View style={{ flex: 1, backgroundColor: C.bg }} />

  const objectives = objectiveLines(session)
  const satisfiedCount = objectives.filter((o) => o.satisfied).length
  const stageName = stage === 'teach' ? 'Explicação' : stage === 'ask' ? 'Sua vez' : 'Feedback'

  const dotIds = session.seenItemIds.includes(item.id) ? session.seenItemIds : [...session.seenItemIds, item.id]
  const dots = dotStates(dotIds, session.learner?.attempts || [], item.id)

  const speak = () => speakCharacter(companionLine(profile.label, bubble.text))
  const helpButton = (
    <ChunkyButton label="Ajuda: rever o tutorial" tone="ghost" onPress={openHelp} accessibilityLabel="Ajuda: rever o tutorial desta mecânica" />
  )

  let body
  let footer
  const dotsRow = <ProgressDots states={dots} />

  if (stage === 'teach') {
    body = (
      <View>
        {dotsRow}
        <CharacterStage characterId={item.characterId} kind={bubble.outcome} text={bubble.text} companion={companion} onSpeak={speak} />
        {item.type === 'teach_match' ? (
          (item.teachCards || []).map((c, i) => (
            <PixelBox key={i} fill={C.card} edge={C.line} shadow={C.line} pad={12} style={{ marginBottom: 8 }}>
              <Text style={{ fontFamily: MONO, color: C.phaseAccentDark, fontWeight: '900', fontSize: 13 }}>{c.title}</Text>
              <Text style={{ color: C.inkSoft, fontWeight: '600', fontSize: 13, lineHeight: 19, marginTop: 4 }}>{c.body}</Text>
            </PixelBox>
          ))
        ) : (
          <View>
            <PixelBox fill={C.card} edge={C.line} shadow={C.line} pad={14} style={{ marginBottom: 12 }}>
              <Text style={{ color: C.inkSoft, fontWeight: '600', fontSize: 15, lineHeight: 22 }}>{item.explain}</Text>
            </PixelBox>
            {item.example ? <ExampleCard code={item.example} /> : null}
          </View>
        )}
      </View>
    )
    footer = (
      <View>
        <ChunkyButton label="Entendi, quero responder" tone="green" onPress={() => setStage('ask')} />
        {helpButton}
      </View>
    )
  } else {
    body = (
      <View>
        {dotsRow}
        <CharacterStage characterId={item.characterId} kind={bubble.outcome} text={bubble.text} companion={companion} onSpeak={speak} />
        <QuestionText text={item.prompt} />
        <Interaction item={item} state={mech} dispatch={dispatch} disabled={locked} allowModeToggle={item.type === 'connect_order'} />
        {stage === 'ask' && !canVerify ? <Msg tone="orange" text={MISSING[item.type]} /> : null}
        {stage === 'ask' ? <HintsPanel hints={hints} visibleUpTo={hintLevel} canReveal onRevealNext={revealHint} /> : null}
        {stage === 'feedback' ? (
          <FeedbackCard ok={feedback.ok} message={feedback.message} why={feedback.why} usedRevealHint={feedback.usedRevealHint} profileLabel={profile.label} />
        ) : null}
        {stage === 'feedback' && Array.isArray(feedback.actualOutput) ? (
          <ExecutionPanel output={feedback.actualOutput} runErrors={feedback.runErrors} predicted={feedback.predictedOutput} />
        ) : null}
      </View>
    )
    footer =
      stage === 'ask' ? (
        <View>
          <ChunkyButton label="Verificar" tone="green" disabled={!canVerify} onPress={verify} />
          {helpButton}
        </View>
      ) : (
        <View>
          {feedback?.reaction === 'struggle' ? helpButton : null}
          <ChunkyButton label="Próxima" tone="green" onPress={goNext} />
        </View>
      )
  }

  return (
    <ActivityShell
      title={item.title}
      subtitle={`${stageName} · Habilidades comprovadas ${satisfiedCount} de ${objectives.length} · ★ ${stars}/5`}
      progressPct={objectives.length ? satisfiedCount / objectives.length : 0}
      onClose={close}
      footer={footer}
    >
      <StageFade stageKey={`${stage}:${item.id}`}>{body}</StageFade>
    </ActivityShell>
  )
}
