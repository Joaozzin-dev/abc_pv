
import { useMemo, useState, useRef } from 'react'
import { View, Text, Pressable } from '../../lib/themedRN'
import { buzz } from '../../lib/haptics'
import { C } from '../../lib/colors'
import { PixelBox } from '../../lib/pixel'
import ActivityShell, { announce } from '../ActivityShell'
import HintsPanel from '../HintsPanel'
import ResponseOrder from '../response/ResponseOrder'
import { ChunkyButton, Msg, SectionLabel, PromptText, MONO } from '../ui'
import {
  ACT_ID,
  TEACH_BLOCKS,
  LAB_PIECES,
  MATCH_ITEMS,
  LINE_OPTIONS,
  HINTS,
  simulateStructure,
  checkMatches,
  evaluateTeach,
} from '../../fases/m1TeachLogic'
import { commitFromEvidence } from '../adaptive/record.js'

const LAB_ORDER0 = ['alg', 'ini', 'esc', 'fim']

export default function M1Ensinar({ onClose }) {
  const [step, setStep] = useState(0)
  const [labOrder, setLabOrder] = useState(() => LAB_ORDER0.slice())
  const [labMode, setLabMode] = useState('buttons')
  const [answers, setAnswers] = useState({})
  const [done, setDone] = useState(false)
  const [msg, setMsg] = useState(null)
  const [hintLevel, setHintLevel] = useState(0)
  const seq = useRef(0)

  const labItems = useMemo(
    () => LAB_PIECES.map((p) => ({ id: p.id, text: p.text })),
    []
  )
  const sim = useMemo(() => simulateStructure(labOrder), [labOrder])

  const pickOptions = useMemo(
    () => [
      { id: 'ok', order: ['alg', 'ini', 'esc', 'fim'], label: 'Ordem válida' },
      { id: 'fim_early', order: ['alg', 'ini', 'fim', 'esc'], label: 'fim antes do comando' },
      { id: 'esc_first', order: ['esc', 'alg', 'ini', 'fim'], label: 'comando primeiro' },
    ],
    []
  )
  const [pickId, setPickId] = useState(null)

  function effectiveLabOrder() {
    if (labMode === 'pick' && pickId) {
      const o = pickOptions.find((x) => x.id === pickId)
      return o ? o.order : labOrder
    }
    return labOrder
  }

  const simEff = simulateStructure(effectiveLabOrder())

  function check() {
    const r = checkMatches(answers)
    seq.current += 1
    if (r.ok) {
      buzz.ok()
      setDone(true)
      setMsg(null)
      announce('Associações corretas.')
      commitFromEvidence(
        ACT_ID,
        evaluateTeach({ matchOk: true, maxHintLevelUsed: hintLevel }),
        { maxHintLevelUsed: hintLevel, claimedLevel: 'comprehension' },
        `${ACT_ID}|${seq.current}|ok|${hintLevel}`
      )
    } else {
      buzz.fail()
      setDone(false)
      setMsg(r.message)
      announce(r.message)
      commitFromEvidence(
        ACT_ID,
        { comprehension: false },
        {
          maxHintLevelUsed: hintLevel,
          errorCode: r.code,
          failureKind: 'conceptual',
          forceFail: true,
        },
        `${ACT_ID}|${seq.current}|${r.code}|${hintLevel}`
      )
    }
  }

  const evidence = evaluateTeach({ matchOk: done, maxHintLevelUsed: hintLevel })
  const progress = step === 0 ? 0.2 : step === 1 ? 0.5 : done ? 1 : 0.75

  return (
    <ActivityShell
      title="Como um programa se organiza"
      subtitle="Fase 1 · ensino interativo"
      progressPct={progress}
      onClose={onClose}
      footer={
        done ? (
          <PixelBox fill={C.card} edge={C.line} shadow={C.line} pad={14} style={{ marginTop: 16 }}>
            <Text style={{ color: C.ink, fontWeight: '800' }}>
              Compreensão: {evidence.comprehension ? 'evidência autônoma possível' : 'com dica reveladora'}
            </Text>
            <Text style={{ color: C.muted, fontSize: 12, fontWeight: '700', marginTop: 6 }}>
              O laboratório não grava domínio sozinho — a associação verificada sim (sem dica 3).
            </Text>
            <ChunkyButton label="Voltar à jornada" tone="violet" onPress={onClose} />
          </PixelBox>
        ) : null
      }
    >
      {step === 0 ? (
        <>
          <SectionLabel>1 · AS PEÇAS</SectionLabel>
          <PromptText>
            Na loja do Tonho, um programa em Portugol tem casca (nome, inicio, fim) e miolo (comandos). Leia os cartões e
            depois experimente no laboratório.
          </PromptText>
          {TEACH_BLOCKS.map((b) => (
            <PixelBox key={b.id} fill={C.card} edge={C.line} shadow={C.line} pad={12} style={{ marginBottom: 10 }}>
              <Text style={{ fontFamily: MONO, color: C.primary, fontWeight: '900', fontSize: 13 }}>{b.title}</Text>
              <Text style={{ color: C.inkSoft, fontWeight: '600', fontSize: 13, lineHeight: 19, marginTop: 6 }}>{b.body}</Text>
            </PixelBox>
          ))}
          <ChunkyButton
            label="Abrir laboratório de estrutura"
            onPress={() => {
              setStep(1)
              announce('Laboratório: mude a ordem e veja o que executaria.')
            }}
          />
        </>
      ) : null}

      {step === 1 ? (
        <>
          <SectionLabel>2 · LABORATÓRIO — MEXA E OBSERVE</SectionLabel>
          <PromptText>
            Reorganize as linhas. O painel mostra o que ficaria na execução (entre inicio e fim) e o que ficaria de fora.
            Não há cronômetro.
          </PromptText>
          <ResponseOrder
            items={labItems}
            order={labOrder}
            onChangeOrder={setLabOrder}
            mode={labMode}
            onChangeMode={setLabMode}
            pickOptions={pickOptions}
            pickId={pickId}
            onChangePick={setPickId}
            title="laboratorio.abc"
          />
          <PixelBox
            fill={simEff.okStructure ? C.successSoft || C.card : C.card}
            edge={simEff.okStructure ? C.success || C.line : C.line}
            shadow={C.line}
            pad={12}
            style={{ marginVertical: 12 }}
          >
            <Text style={{ color: C.ink, fontWeight: '900', fontSize: 13, marginBottom: 6 }}>Painel de execução</Text>
            <Text style={{ color: C.inkSoft, fontWeight: '600', fontSize: 13 }}>
              Rodaria: {simEff.runs.length ? simEff.runs.join(' · ') : '(nenhum comando no bloco)'}
            </Text>
            <Text style={{ color: C.inkSoft, fontWeight: '600', fontSize: 13, marginTop: 4 }}>
              Fora da execução: {simEff.outside.length ? simEff.outside.join(' · ') : '(nada)'}
            </Text>
            {simEff.issues.map((iss) => (
              <Text key={iss.code} style={{ color: C.danger || C.ink, fontWeight: '700', fontSize: 12, marginTop: 6 }}>
                {iss.message}
              </Text>
            ))}
            {simEff.okStructure ? (
              <Text style={{ color: C.success || C.ink, fontWeight: '800', fontSize: 13, marginTop: 8 }}>
                Estrutura válida: nome → inicio → comando → fim.
              </Text>
            ) : null}
          </PixelBox>
          <ChunkyButton
            label="Praticar associações"
            onPress={() => {
              setStep(2)
              announce('Associe cada função à linha correta.')
            }}
          />
          <ChunkyButton label="Voltar aos cartões" tone="ghost" onPress={() => setStep(0)} />
        </>
      ) : null}

      {step === 2 ? (
        <>
          <SectionLabel>3 · ASSOCIE FUNÇÃO E LINHA</SectionLabel>
          <PromptText>Use o que viu no laboratório. Cada função liga a uma linha.</PromptText>
          {MATCH_ITEMS.map((item) => (
            <View key={item.id} style={{ marginBottom: 14 }}>
              <Text style={{ color: C.ink, fontWeight: '800', fontSize: 14, marginBottom: 8 }}>{item.prompt}</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {LINE_OPTIONS.map((opt) => {
                  const selected = answers[item.id] === opt.id
                  return (
                    <Pressable
                      key={opt.id}
                      onPress={() => {
                        if (done) return
                        setAnswers((a) => ({ ...a, [item.id]: opt.id }))
                        setMsg(null)
                      }}
                      disabled={done}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      accessibilityLabel={(selected ? 'Selecionado. ' : '') + item.prompt + ': ' + opt.label}
                      style={{
                        paddingHorizontal: 12,
                        paddingVertical: 10,
                        borderWidth: 2,
                        borderColor: selected ? C.primary : C.line,
                        backgroundColor: C.card,
                        minHeight: 44,
                      }}
                    >
                      <Text style={{ fontFamily: MONO, fontSize: 12, color: C.ink, fontWeight: '700' }}>{opt.label}</Text>
                    </Pressable>
                  )
                })}
              </View>
            </View>
          ))}
          {!done ? <ChunkyButton label="Verificar associações" onPress={check} /> : null}
          {done ? <Msg tone="green" text="Associações corretas — você ligou função e linha." /> : null}
          {msg ? <Msg tone="red" text={msg} /> : null}
          <HintsPanel
            hints={HINTS}
            visibleUpTo={hintLevel}
            canReveal={!done}
            onRevealNext={() => {
              const n = Math.min(3, hintLevel + 1)
              setHintLevel(n)
              announce('Dica ' + n)
            }}
          />
          <ChunkyButton label="Voltar ao laboratório" tone="ghost" onPress={() => setStep(1)} />
        </>
      ) : null}
    </ActivityShell>
  )
}
