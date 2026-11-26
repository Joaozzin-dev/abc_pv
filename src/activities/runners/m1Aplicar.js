
import { useState, useRef } from 'react'
import { View, Text, Pressable } from '../../lib/themedRN'
import { buzz } from '../../lib/haptics'
import { C } from '../../lib/colors'
import { PixelBox } from '../../lib/pixel'
import ActivityShell, { announce } from '../ActivityShell'
import HintsPanel from '../HintsPanel'
import { ChunkyButton, Msg, SectionLabel, PromptText, CodeCard, MONO } from '../ui'
import {
  ACT_ID,
  PIECES,
  CORRECT,
  HINTS,
  checkBuild,
  evaluateBuild,
} from '../../fases/m1ApplyLogic'
import { commitFromEvidence } from '../adaptive/record.js'

export default function M1Aplicar({ onClose }) {
  const [slots, setSlots] = useState([null, null, null, null])
  const [active, setActive] = useState(0)
  const [done, setDone] = useState(false)
  const [msg, setMsg] = useState(null)
  const [hintLevel, setHintLevel] = useState(0)
  const seq = useRef(0)

  function place(pieceId) {
    if (done) return
    const next = slots.slice()
    next[active] = pieceId
    setSlots(next)
    setMsg(null)
    if (active < 3) setActive(active + 1)
  }

  function clearSlot(i) {
    if (done) return
    const next = slots.slice()
    next[i] = null
    setSlots(next)
    setActive(i)
    setDone(false)
    setMsg(null)
  }

  function check() {
    const r = checkBuild(slots)
    seq.current += 1
    if (r.ok) {
      buzz.ok()
      setDone(true)
      setMsg(null)
      announce('Estrutura montada corretamente.')
      const evidence = evaluateBuild({ ok: true, maxHintLevelUsed: hintLevel })
      commitFromEvidence(
        ACT_ID,
        evidence,
        { maxHintLevelUsed: hintLevel, claimedLevel: 'application' },
        `${ACT_ID}|${seq.current}|ok|${hintLevel}`
      )
    } else {
      buzz.fail()
      setDone(false)
      setMsg(r.message)
      announce('Ainda não está correto. ' + (r.message || ''))
      commitFromEvidence(
        ACT_ID,
        { application: false, recognition: false },
        {
          maxHintLevelUsed: hintLevel,
          errorCode: r.code,
          failureKind: r.code === 'incomplete' ? 'interpretation' : 'conceptual',
          forceFail: true,
        },
        `${ACT_ID}|${seq.current}|${r.code}|${hintLevel}`
      )
    }
  }

  const evidence = evaluateBuild({ ok: done, maxHintLevelUsed: hintLevel })
  const byId = Object.fromEntries(PIECES.map((p) => [p.id, p]))

  return (
    <ActivityShell
      title="Montar o programa do estoque"
      subtitle="Fase 1 · aplicação"
      progressPct={done ? 1 : slots.filter(Boolean).length / 4}
      onClose={onClose}
      footer={
        done ? (
          <PixelBox fill={C.card} edge={C.line} shadow={C.line} pad={14} style={{ marginTop: 16 }}>
            <Text style={{ color: C.ink, fontWeight: '800', marginBottom: 8 }}>
              Aplicação neste item: {evidence.application ? 'evidência autônoma possível' : 'com dica reveladora — não autônoma'}
            </Text>
            <Text style={{ color: C.muted, fontSize: 12, fontWeight: '700' }}>
              Não declara domínio da Fase 1. Fechar sem verificar não grava sucesso.
            </Text>
            <ChunkyButton label="Voltar à trilha" tone="violet" onPress={onClose} />
          </PixelBox>
        ) : null
      }
    >
      <SectionLabel>APLICAÇÃO</SectionLabel>
      <PromptText>
        Monte o programa que avisa a contagem de caixas no estoque. Toque em uma posição e escolha a peça correta. O
        contexto mudou (estoque), mas a estrutura do programa é a mesma.
      </PromptText>

      <CodeCard title="estoque.abc">
        {slots.map((id, i) => (
          <Pressable
            key={i}
            onPress={() => {
              setActive(i)
              if (id) clearSlot(i)
            }}
            accessibilityRole="button"
            accessibilityLabel={`Posição ${i + 1}${id ? ': ' + byId[id].text : ': vazia'}`}
            style={{
              minHeight: 48,
              paddingHorizontal: 12,
              justifyContent: 'center',
              borderBottomWidth: 1,
              borderBottomColor: C.codeLine || C.line,
              backgroundColor: active === i ? (C.codeSel || 'rgba(255,255,255,0.08)') : 'transparent',
            }}
          >
            <Text style={{ fontFamily: MONO, fontSize: 13, color: C.codeText || '#fff' }}>
              {i + 1}. {id ? byId[id].text : '…'}
            </Text>
          </Pressable>
        ))}
      </CodeCard>

      <SectionLabel>PEÇAS</SectionLabel>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {PIECES.map((p) => (
          <Pressable
            key={p.id}
            onPress={() => place(p.id)}
            disabled={done}
            accessibilityRole="button"
            accessibilityLabel={`Inserir ${p.text}`}
            style={{
              paddingHorizontal: 12,
              paddingVertical: 12,
              borderWidth: 2,
              borderColor: C.line,
              backgroundColor: C.card,
              minHeight: 44,
            }}
          >
            <Text style={{ fontFamily: MONO, fontSize: 12, color: C.ink, fontWeight: '700' }}>{p.text}</Text>
          </Pressable>
        ))}
      </View>

      {!done ? <ChunkyButton label="Verificar programa" onPress={check} /> : null}
      {done ? <Msg tone="green" text="Programa montado na ordem correta." /> : null}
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
    </ActivityShell>
  )
}
