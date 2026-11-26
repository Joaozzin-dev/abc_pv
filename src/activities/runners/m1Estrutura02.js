
import { useState, useRef } from 'react'
import { View, Text } from '../../lib/themedRN'
import { buzz } from '../../lib/haptics'
import { C } from '../../lib/colors'
import { PixelBox } from '../../lib/pixel'
import ActivityShell, { announce } from '../ActivityShell'
import HintsPanel from '../HintsPanel'
import ResponseMC from '../response/ResponseMC'
import { ChunkyButton, Msg, SectionLabel, PromptText } from '../ui'
import {
  PILOTO_ID,
  PART_A,
  PART_B,
  HINTS,
  feedbackPartA,
  feedbackPartB,
  evaluateEvidence,
} from '../../fases/pilotoM1bLogic'
import { commitFromEvidence } from '../adaptive/record.js'

const ACT_ID = 'piloto-m1-estrutura-02'

export default function M1Estrutura02({ onClose }) {
  const [aChoice, setAChoice] = useState(null)
  const [aDone, setADone] = useState(false)
  const [aMsg, setAMsg] = useState(null)
  const [bChoice, setBChoice] = useState(null)
  const [bDone, setBDone] = useState(false)
  const [bMsg, setBMsg] = useState(null)
  const [hintLevel, setHintLevel] = useState(0)
  const seqA = useRef(0)
  const seqB = useRef(0)

  function checkA() {
    if (!aChoice) {
      setAMsg('Escolha uma das opções antes de verificar.')
      return
    }
    const r = feedbackPartA(aChoice)
    seqA.current += 1
    if (r.ok) {
      buzz.ok()
      setADone(true)
      setAMsg(null)
      announce('Parte A correta.')
      const evidence = evaluateEvidence({
        partAOk: true,
        partBOk: false,
        maxHintLevelUsed: hintLevel,
      })
      commitFromEvidence(
        ACT_ID,
        evidence,
        { maxHintLevelUsed: hintLevel },
        `${ACT_ID}|A|${seqA.current}|ok|${hintLevel}`
      )
    } else {
      setADone(false)
      setAMsg(r.message)
      announce('Parte A incorreta. ' + (r.message || ''))
      commitFromEvidence(
        ACT_ID,
        { comprehension: false, recognition: false },
        {
          maxHintLevelUsed: hintLevel,
          errorCode: r.code || 'fim_before_cmd',
          failureKind: 'conceptual',
          forceFail: true,
        },
        `${ACT_ID}|A|${seqA.current}|${r.code}|${hintLevel}`
      )
    }
  }

  function checkB() {
    if (!bChoice) {
      setBMsg('Escolha uma das sequências antes de verificar.')
      return
    }
    const r = feedbackPartB(bChoice)
    seqB.current += 1
    if (r.ok) {
      buzz.ok()
      setBDone(true)
      setBMsg(null)
      announce('Parte B correta.')
      const evidence = evaluateEvidence({
        partAOk: aDone,
        partBOk: true,
        maxHintLevelUsed: hintLevel,
      })
      commitFromEvidence(
        ACT_ID,
        evidence,
        { maxHintLevelUsed: hintLevel },
        `${ACT_ID}|B|${seqB.current}|ok|${hintLevel}`
      )
    } else {
      setBDone(false)
      setBMsg(r.message)
      announce('Parte B incorreta. ' + (r.message || ''))
      commitFromEvidence(
        ACT_ID,
        { recognition: false, comprehension: aDone },
        {
          maxHintLevelUsed: hintLevel,
          errorCode: r.code || 'order',
          failureKind: 'conceptual',
          forceFail: true,
        },
        `${ACT_ID}|B|${seqB.current}|${r.code}|${hintLevel}`
      )
    }
  }

  const evidence = evaluateEvidence({
    partAOk: aDone,
    partBOk: bDone,
    maxHintLevelUsed: hintLevel,
  })
  const both = aDone && bDone
  const progress = (aDone ? 0.5 : 0) + (bDone ? 0.5 : 0)

  return (
    <ActivityShell
      title="Fim e estrutura"
      subtitle="Fase 1 · sem cronômetro · não mede o domínio da fase"
      progressPct={progress}
      onClose={onClose}
      footer={both ? <EvidenceBox evidence={evidence} onClose={onClose} /> : null}
    >
      <SectionLabel>PARTE A — O QUE ESTÁ ERRADO?</SectionLabel>
      <PromptText>{PART_A.prompt}</PromptText>
      <ResponseMC
        options={PART_A.options}
        value={aChoice}
        onChange={(id) => {
          setAChoice(id)
          setADone(false)
          setAMsg(null)
        }}
        disabled={aDone}
      />
      {!aDone ? <ChunkyButton label="Verificar Parte A" onPress={checkA} /> : null}
      {aDone ? <Msg tone="green" text="Parte A correta." /> : null}
      {aMsg ? <Msg tone="red" text={aMsg} /> : null}

      <HintsPanel
        hints={HINTS}
        visibleUpTo={hintLevel}
        canReveal={!aDone}
        onRevealNext={() => {
          const next = Math.min(3, hintLevel + 1)
          setHintLevel(next)
          announce('Dica ' + next + '. ' + HINTS[next - 1].text)
        }}
      />

      <View style={{ marginTop: 20 }}>
        <SectionLabel>PARTE B — ORDEM CORRIGIDA</SectionLabel>
        <PromptText>{PART_B.prompt}</PromptText>
        <ResponseMC
          options={PART_B.options.map((o) => ({ id: o.id, label: o.label, mono: true }))}
          value={bChoice}
          onChange={(id) => {
            setBChoice(id)
            setBDone(false)
            setBMsg(null)
          }}
          disabled={bDone}
          mono
        />
        {!bDone ? <ChunkyButton label="Verificar Parte B" onPress={checkB} /> : null}
        {bDone ? <Msg tone="green" text="Parte B correta." /> : null}
        {bMsg ? <Msg tone="red" text={bMsg} /> : null}
      </View>
    </ActivityShell>
  )
}

function EvidenceBox({ evidence, onClose }) {
  return (
    <PixelBox fill={C.card} edge={C.line} shadow={C.line} pad={14} style={{ marginTop: 20 }}>
      <Text style={{ color: C.ink, fontWeight: '900', fontSize: 15, marginBottom: 8 }}>Neste item (não é o domínio da Fase 1)</Text>
      <Text style={{ color: C.inkSoft, fontWeight: '600', fontSize: 13, marginBottom: 4 }}>
        Compreensão autônoma (Parte A sem dica 3): {evidence.autonomousPartA ? 'sim' : 'não'}
      </Text>
      <Text style={{ color: C.inkSoft, fontWeight: '600', fontSize: 13, marginBottom: 4 }}>
        Reconhecimento da ordem corrigida (Parte B): {evidence.recognition ? 'sim' : 'não'}
      </Text>
      <Text style={{ color: C.muted, fontWeight: '700', fontSize: 12, marginTop: 6 }}>
        Fechar sem verificar não grava sucesso. Domínio da Fase 1 não é declarado aqui.
      </Text>
      <ChunkyButton label="Voltar à trilha" tone="violet" onPress={onClose} />
    </PixelBox>
  )
}
