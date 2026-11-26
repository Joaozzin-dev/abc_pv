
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
  ACT_ID,
  PART_A,
  PART_B,
  HINTS,
  feedbackA,
  feedbackB,
  evaluateTransfer,
} from '../../fases/m1TransferLogic'
import { commitFromEvidence } from '../adaptive/record.js'

export default function M1Transferir({ onClose }) {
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
      setAMsg('Escolha uma opção.')
      return
    }
    const r = feedbackA(aChoice)
    seqA.current += 1
    if (r.ok) {
      buzz.ok()
      setADone(true)
      setAMsg(null)
      announce('Parte A correta.')
      commitFromEvidence(
        ACT_ID,
        evaluateTransfer({ aOk: true, bOk: false, maxHintLevelUsed: hintLevel }),
        { maxHintLevelUsed: hintLevel },
        `${ACT_ID}|A|${seqA.current}|ok|${hintLevel}`
      )
    } else {
      buzz.fail()
      setADone(false)
      setAMsg(r.message)
      commitFromEvidence(
        ACT_ID,
        { transfer: false },
        { maxHintLevelUsed: hintLevel, errorCode: r.code, failureKind: 'conceptual', forceFail: true },
        `${ACT_ID}|A|${seqA.current}|${r.code}|${hintLevel}`
      )
    }
  }

  function checkB() {
    if (!bChoice) {
      setBMsg('Escolha uma sequência.')
      return
    }
    const r = feedbackB(bChoice)
    seqB.current += 1
    if (r.ok) {
      buzz.ok()
      setBDone(true)
      setBMsg(null)
      announce('Parte B correta.')
      commitFromEvidence(
        ACT_ID,
        evaluateTransfer({ aOk: aDone, bOk: true, maxHintLevelUsed: hintLevel }),
        { maxHintLevelUsed: hintLevel, claimedLevel: 'transfer' },
        `${ACT_ID}|B|${seqB.current}|ok|${hintLevel}`
      )
    } else {
      buzz.fail()
      setBDone(false)
      setBMsg(r.message)
      commitFromEvidence(
        ACT_ID,
        { transfer: false },
        { maxHintLevelUsed: hintLevel, errorCode: r.code, failureKind: 'conceptual', forceFail: true },
        `${ACT_ID}|B|${seqB.current}|${r.code}|${hintLevel}`
      )
    }
  }

  const evidence = evaluateTransfer({ aOk: aDone, bOk: bDone, maxHintLevelUsed: hintLevel })
  const both = aDone && bDone

  return (
    <ActivityShell
      title="Fila do caixa"
      subtitle="Fase 1 · transferência"
      progressPct={(aDone ? 0.5 : 0) + (bDone ? 0.5 : 0)}
      onClose={onClose}
      footer={
        both ? (
          <PixelBox fill={C.card} edge={C.line} shadow={C.line} pad={14} style={{ marginTop: 16 }}>
            <Text style={{ color: C.ink, fontWeight: '800' }}>
              Transferência neste item: {evidence.transfer ? 'possível (sem dica 3)' : 'não autônoma ou incompleta'}
            </Text>
            <Text style={{ color: C.muted, fontSize: 12, fontWeight: '700', marginTop: 6 }}>
              Um item não fecha o domínio da Fase 1. Fechar sem verificar não grava sucesso.
            </Text>
            <ChunkyButton label="Voltar à trilha" tone="violet" onPress={onClose} />
          </PixelBox>
        ) : null
      }
    >
      <SectionLabel>TRANSFERÊNCIA — CONTEXTO DO CAIXA</SectionLabel>
      <PromptText>
        Mesma ideia de estrutura, outro lugar da loja. Não basta lembrar a ordem da vitrine: aplique a regra no programa da
        fila.
      </PromptText>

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
          const n = Math.min(3, hintLevel + 1)
          setHintLevel(n)
          announce('Dica ' + n)
        }}
      />

      <View style={{ marginTop: 16 }}>
        <PromptText>{PART_B.prompt}</PromptText>
        <ResponseMC
          options={PART_B.options.map((o) => ({ ...o, mono: true }))}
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
