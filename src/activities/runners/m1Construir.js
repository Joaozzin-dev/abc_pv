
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
  evaluateBuild,
} from '../../fases/m1BuildLogic'
import { commitFromEvidence } from '../adaptive/record.js'

export default function M1Construir({ onClose }) {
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
      setAMsg('Escolha uma peça para completar o programa.')
      return
    }
    const r = feedbackA(aChoice)
    seqA.current += 1
    if (r.ok) {
      buzz.ok()
      setADone(true)
      setAMsg(r.message)
      announce(r.message)
      commitFromEvidence(
        ACT_ID,
        evaluateBuild({ aOk: true, bOk: false, maxHintLevelUsed: hintLevel }),
        { maxHintLevelUsed: hintLevel, claimedLevel: 'application' },
        `${ACT_ID}|A|${seqA.current}|ok|${hintLevel}`
      )
    } else {
      buzz.fail()
      setADone(false)
      setAMsg(r.message)
      announce(r.message)
      commitFromEvidence(
        ACT_ID,
        { application: false },
        {
          maxHintLevelUsed: hintLevel,
          errorCode: r.code,
          failureKind: 'conceptual',
          forceFail: true,
        },
        `${ACT_ID}|A|${seqA.current}|${r.code}|${hintLevel}`
      )
    }
  }

  function checkB() {
    if (!bChoice) {
      setBMsg('Escolha a correção estrutural.')
      return
    }
    const r = feedbackB(bChoice)
    seqB.current += 1
    if (r.ok) {
      buzz.ok()
      setBDone(true)
      setBMsg(r.message)
      announce(r.message)
      commitFromEvidence(
        ACT_ID,
        evaluateBuild({ aOk: aDone, bOk: true, maxHintLevelUsed: hintLevel }),
        { maxHintLevelUsed: hintLevel, claimedLevel: 'application' },
        `${ACT_ID}|B|${seqB.current}|ok|${hintLevel}`
      )
    } else {
      buzz.fail()
      setBDone(false)
      setBMsg(r.message)
      announce(r.message)
      commitFromEvidence(
        ACT_ID,
        { application: false },
        {
          maxHintLevelUsed: hintLevel,
          errorCode: r.code,
          failureKind: 'conceptual',
          forceFail: true,
        },
        `${ACT_ID}|B|${seqB.current}|${r.code}|${hintLevel}`
      )
    }
  }

  const evidence = evaluateBuild({ aOk: aDone, bOk: bDone, maxHintLevelUsed: hintLevel })
  const both = aDone && bDone

  return (
    <ActivityShell
      title="Completar e corrigir o placar"
      subtitle="Fase 1 · construção"
      progressPct={(aDone ? 0.5 : 0) + (bDone ? 0.5 : 0)}
      onClose={onClose}
      footer={
        both ? (
          <PixelBox fill={C.card} edge={C.line} shadow={C.line} pad={14} style={{ marginTop: 16 }}>
            <Text style={{ color: C.ink, fontWeight: '800' }}>
              Aplicação neste item: {evidence.application ? 'evidência autônoma possível' : 'não autônoma ou incompleta'}
            </Text>
            <Text style={{ color: C.muted, fontSize: 12, fontWeight: '700', marginTop: 6 }}>
              Diferente só de reconhecer ordem: você completou e corrigiu estrutura. Fechar sem verificar não grava sucesso.
            </Text>
            <ChunkyButton label="Voltar à jornada" tone="violet" onPress={onClose} />
          </PixelBox>
        ) : null
      }
    >
      <SectionLabel>CONSTRUÇÃO — PROGRAMA INCOMPLETO</SectionLabel>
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
      {aMsg ? <Msg tone={aDone ? 'green' : 'red'} text={aMsg} /> : null}

      <HintsPanel
        hints={HINTS}
        visibleUpTo={hintLevel}
        canReveal={!both}
        onRevealNext={() => {
          const n = Math.min(3, hintLevel + 1)
          setHintLevel(n)
          announce('Dica ' + n)
        }}
      />

      <View style={{ marginTop: 16 }}>
        <SectionLabel>DEPURAÇÃO ESTRUTURAL</SectionLabel>
        <PromptText>{PART_B.prompt}</PromptText>
        <ResponseMC
          options={PART_B.options}
          value={bChoice}
          onChange={(id) => {
            setBChoice(id)
            setBDone(false)
            setBMsg(null)
          }}
          disabled={bDone}
        />
        {!bDone ? <ChunkyButton label="Verificar Parte B" onPress={checkB} /> : null}
        {bMsg ? <Msg tone={bDone ? 'green' : 'red'} text={bMsg} /> : null}
      </View>
    </ActivityShell>
  )
}
