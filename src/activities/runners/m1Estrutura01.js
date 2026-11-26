
import { useMemo, useState, useRef } from 'react'
import { View, Text } from '../../lib/themedRN'
import { buzz } from '../../lib/haptics'
import { C } from '../../lib/colors'
import { PixelBox } from '../../lib/pixel'
import ActivityShell, { announce } from '../ActivityShell'
import HintsPanel from '../HintsPanel'
import ResponseOrder from '../response/ResponseOrder'
import ResponseMC from '../response/ResponseMC'
import { ChunkyButton, Msg, SectionLabel, PromptText } from '../ui'
import {
  PILOTO_ID,
  LINES,
  INITIAL_ORDER,
  CORRECT_ORDER,
  PART_B,
  HINTS,
  feedbackPartA,
  feedbackPartB,
  evaluateEvidence,
} from '../../fases/pilotoM1Logic'
import { commitFromEvidence } from '../adaptive/record.js'

const ACT_ID = 'piloto-m1-estrutura-01'

export default function M1Estrutura01({ onClose }) {
  const items = useMemo(() => Object.values(LINES).map((l) => ({ id: l.id, text: l.text })), [])
  const [order, setOrder] = useState(() => INITIAL_ORDER.slice())
  const [mode, setMode] = useState('buttons')
  const [pickId, setPickId] = useState(null)
  const [partADone, setPartADone] = useState(false)
  const [partAMsg, setPartAMsg] = useState(null)
  const [partBChoice, setPartBChoice] = useState(null)
  const [partBDone, setPartBDone] = useState(false)
  const [partBMsg, setPartBMsg] = useState(null)
  const [hintLevel, setHintLevel] = useState(0)
  const seqA = useRef(0)
  const seqB = useRef(0)

  const pickOptions = useMemo(
    () => [
      { id: 'correct', order: CORRECT_ORDER.slice(), label: orderLabel(CORRECT_ORDER) },
      { id: 'fim_early', order: ['alg', 'ini', 'fim', 'esc'], label: orderLabel(['alg', 'ini', 'fim', 'esc']) },
      { id: 'esc_first', order: ['esc', 'alg', 'ini', 'fim'], label: orderLabel(['esc', 'alg', 'ini', 'fim']) },
    ],
    []
  )

  function currentOrder() {
    if (mode === 'pick' && pickId) {
      const opt = pickOptions.find((o) => o.id === pickId)
      return opt ? opt.order : order
    }
    return order
  }

  function recordPartial(evidence, extra) {
    seqA.current += 1
    commitFromEvidence(
      ACT_ID,
      evidence,
      { ...extra, maxHintLevelUsed: hintLevel },
      `${ACT_ID}|A|${seqA.current}|${extra.errorCode || ''}|${evidence.recognition}|${hintLevel}`
    )
  }

  function checkA() {
    const r = feedbackPartA(currentOrder())
    if (r.ok) {
      buzz.ok()
      setPartADone(true)
      setPartAMsg(null)
      announce('Parte A correta. Continue para a pergunta sobre a linha inicio.')
      const evidence = evaluateEvidence({
        orderOk: true,
        partBOk: false,
        maxHintLevelUsed: hintLevel,
      })
      recordPartial(evidence, { errorCode: null, failureKind: 'unknown' })
    } else {
      buzz.fail()
      setPartADone(false)
      setPartAMsg(r.message)
      announce('Parte A incorreta. ' + (r.message || ''))
      recordPartial(
        { recognition: false, comprehension: false },
        { errorCode: r.code || 'order', failureKind: 'conceptual', forceFail: true }
      )
    }
  }

  function checkB() {
    if (!partBChoice) {
      setPartBMsg('Escolha uma das opções antes de verificar.')
      return
    }
    const r = feedbackPartB(partBChoice)
    seqB.current += 1
    if (r.ok) {
      buzz.ok()
      setPartBDone(true)
      setPartBMsg(null)
      announce('Parte B correta.')
      const evidence = evaluateEvidence({
        orderOk: partADone,
        partBOk: true,
        maxHintLevelUsed: hintLevel,
      })
      commitFromEvidence(
        ACT_ID,
        evidence,
        { maxHintLevelUsed: hintLevel, failureKind: 'unknown' },
        `${ACT_ID}|B|${seqB.current}|ok|${hintLevel}`
      )
    } else {
      setPartBDone(false)
      setPartBMsg(r.message)
      announce('Parte B incorreta. ' + (r.message || ''))
      commitFromEvidence(
        ACT_ID,
        { recognition: partADone, comprehension: false },
        {
          maxHintLevelUsed: hintLevel,
          errorCode: r.code || 'inicio_role',
          failureKind: 'conceptual',
          forceFail: true,
        },
        `${ACT_ID}|B|${seqB.current}|${r.code}|${hintLevel}`
      )
    }
  }

  const evidence = evaluateEvidence({
    orderOk: partADone,
    partBOk: partBDone,
    maxHintLevelUsed: hintLevel,
  })
  const both = partADone && partBDone
  const progress = (partADone ? 0.5 : 0) + (partBDone ? 0.5 : 0)

  return (
    <ActivityShell
      title="Estrutura do programa"
      subtitle="Fase 1 · sem cronômetro · não mede o domínio da fase"
      progressPct={progress}
      onClose={onClose}
      footer={both ? <EvidenceBox evidence={evidence} onClose={onClose} /> : null}
    >
      <SectionLabel>PARTE A — ORDEM DO PROGRAMA</SectionLabel>
      <PromptText>
        A loja do Tonho abriu o arquivo do programa da vitrine, mas as linhas estão fora de ordem. Organize as quatro
        linhas na ordem em que o programa deve ser escrito, da primeira à última.
      </PromptText>

      <ResponseOrder
        items={items}
        order={order}
        onChangeOrder={(o) => {
          setOrder(o)
          setPartADone(false)
          setPartAMsg(null)
        }}
        mode={mode}
        onChangeMode={(m) => {
          setMode(m)
          setPartADone(false)
          setPartAMsg(null)
        }}
        pickOptions={pickOptions}
        pickId={pickId}
        onChangePick={(id) => {
          setPickId(id)
          setPartADone(false)
          setPartAMsg(null)
        }}
        disabled={partADone}
        title="vitrine.abc"
      />

      {!partADone ? <ChunkyButton label="Verificar Parte A" onPress={checkA} /> : null}
      {partADone ? <Msg tone="green" text="Parte A correta." /> : null}
      {partAMsg ? <Msg tone="red" text={partAMsg} /> : null}

      <HintsPanel
        hints={HINTS}
        visibleUpTo={hintLevel}
        canReveal={!partADone}
        onRevealNext={() => {
          const next = Math.min(3, hintLevel + 1)
          setHintLevel(next)
          announce('Dica ' + next + '. ' + HINTS[next - 1].text)
        }}
      />

      <View style={{ marginTop: 20 }}>
        <SectionLabel>PARTE B — FUNÇÃO DE INICIO</SectionLabel>
        <PromptText>{PART_B.prompt}</PromptText>
        <ResponseMC
          options={PART_B.options}
          value={partBChoice}
          onChange={(id) => {
            setPartBChoice(id)
            setPartBDone(false)
            setPartBMsg(null)
          }}
          disabled={partBDone}
        />
        {!partBDone ? <ChunkyButton label="Verificar Parte B" onPress={checkB} /> : null}
        {partBDone ? <Msg tone="green" text="Parte B correta." /> : null}
        {partBMsg ? <Msg tone="red" text={partBMsg} /> : null}
      </View>
    </ActivityShell>
  )
}

function orderLabel(ids) {
  return ids.map((id) => LINES[id].text).join(' → ')
}

function EvidenceBox({ evidence, onClose }) {
  return (
    <PixelBox fill={C.card} edge={C.line} shadow={C.line} pad={14} style={{ marginTop: 20 }}>
      <Text style={{ color: C.ink, fontWeight: '900', fontSize: 15, marginBottom: 8 }}>Neste item (não é o domínio da Fase 1)</Text>
      <Text style={{ color: C.inkSoft, fontWeight: '600', fontSize: 13, marginBottom: 4 }}>
        Reconhecimento (ordem autônoma): {evidence.recognition ? 'sim' : 'não'}
      </Text>
      <Text style={{ color: C.inkSoft, fontWeight: '600', fontSize: 13, marginBottom: 4 }}>
        Compreensão (Parte B): {evidence.comprehension ? 'sim' : 'não'}
      </Text>
      {evidence.orderAfterRevealHint ? (
        <Text style={{ color: C.inkSoft, fontWeight: '600', fontSize: 13, marginBottom: 4 }}>
          Ordem após dica quase reveladora: não contar como ordenação autônoma.
        </Text>
      ) : null}
      <Text style={{ color: C.muted, fontWeight: '700', fontSize: 12, marginTop: 6 }}>
        Domínio consistente da Fase 1: não declarado por este item. Fechar sem verificar não grava sucesso.
      </Text>
      <ChunkyButton label="Voltar à trilha" tone="violet" onPress={onClose} />
    </PixelBox>
  )
}
