
import { useEffect, useRef } from 'react'
import { Animated, Platform, TextInput } from 'react-native'
import { View, Text, Pressable } from '../../lib/themedRN'
import { C } from '../../lib/colors'
import ResponseMC from '../../activities/response/ResponseMC'
import ResponseOrder from '../../activities/response/ResponseOrder'
import { Msg } from '../../activities/ui'
import LinkBoard from './LinkBoard'
import { useReduceMotion } from '../a11y'

const MONO = Platform.OS === 'ios' ? 'Menlo' : 'monospace'


const KW = new Set(['algoritmo', 'var', 'inicio', 'fim', 'leia', 'escreval', 'escreva'])
const TYPES = new Set(['real', 'caractere', 'inteiro'])

function tokens(text) {
  return text.match(/"[^"]*"|<-|\w+|\s+|[^\w\s]/g) || []
}

function colorOf(t) {
  if (t.startsWith('"')) return C.synString
  if (t === '<-') return C.orange
  const w = t.toLowerCase()
  if (KW.has(w)) return C.synKeyword
  if (TYPES.has(w)) return C.synType
  if (/^\d/.test(t)) return C.synNumber
  return C.codeText
}

function Colored({ text, size = 13 }) {
  return (
    <Text style={{ fontFamily: MONO, fontSize: size, color: C.codeText }}>
      {tokens(text).map((t, i) => (
        <Text key={i} style={{ color: colorOf(t) }}>
          {t}
        </Text>
      ))}
    </Text>
  )
}

function CodeFrame({ title, children }) {
  const dot = (bg) => ({ width: 10, height: 10, backgroundColor: bg })
  return (
    <View
      style={{
        backgroundColor: C.code,
        borderWidth: 2,
        borderColor: C.codeEdge,
        borderBottomWidth: 5,
        borderBottomColor: C.codeEdge,
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: 14,
          paddingVertical: 10,
          borderBottomWidth: 1,
          borderBottomColor: C.codeLine,
        }}
      >
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ flexDirection: 'row', gap: 6 }}>
          <View style={dot(C.error)} />
          <View style={dot(C.orange)} />
          <View style={dot(C.success)} />
        </View>
        <Text style={{ color: C.synNumber, fontFamily: MONO, fontSize: 12, fontWeight: '700' }}>{title}</Text>
        <View style={{ width: 40 }} />
      </View>
      {children}
    </View>
  )
}

function ShakeBox({ trigger, children }) {
  const reduce = useReduceMotion()
  const v = useRef(new Animated.Value(0)).current
  useEffect(() => {
    if (!trigger || reduce) return
    v.setValue(0)
    Animated.sequence([
      Animated.timing(v, { toValue: 8, duration: 50, useNativeDriver: true }),
      Animated.timing(v, { toValue: -8, duration: 50, useNativeDriver: true }),
      Animated.timing(v, { toValue: 0, duration: 50, useNativeDriver: true }),
    ]).start()
  }, [trigger])
  return <Animated.View style={{ transform: [{ translateX: v }] }}>{children}</Animated.View>
}


function ModeChip({ label, selected, onPress, disabled }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="tab"
      accessibilityState={{ selected: !!selected, disabled: !!disabled }}
      accessibilityLabel={(selected ? 'Selecionado. ' : '') + label}
      style={{
        flex: 1,
        minHeight: 48,
        paddingHorizontal: 10,
        justifyContent: 'center',
        alignItems: 'center',
        borderRadius: 12,
        borderWidth: 2,
        borderColor: selected ? C.phaseAccent : C.line,
        backgroundColor: selected ? C.phaseAccentSoft : C.card,
      }}
    >
      <Text style={{ fontWeight: '800', fontSize: 13, color: selected ? C.phaseAccentDark : C.ink, textAlign: 'center' }}>
        {label}
      </Text>
    </Pressable>
  )
}


function FillView({ item, state, dispatch, disabled }) {
  const sel = state.sel
  const lastWrongText =
    state.lastWrong && item.feedback?.picks?.[state.lastWrong.blank]?.[state.lastWrong.option]
  const filledCount = item.blanks.filter((b) => state.filled[b.id]).length
  const labelOfOption = (id) => item.options.find((o) => o.id === id)?.label || id
  let blankNo = 0

  return (
    <View>
      <ShakeBox trigger={state.wrongs}>
        <CodeFrame title={item.title || 'programa.abc'}>
          <View style={{ paddingVertical: 10 }}>
            {item.template.map((line, li) => (
              <View key={li} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 36, paddingHorizontal: 12, flexWrap: 'wrap' }}>
                <Text style={{ width: 22, color: C.codeDim, fontFamily: MONO, fontSize: 11 }} accessibilityElementsHidden>
                  {li + 1}
                </Text>
                {line.map((seg, si) => {
                  if (!seg.b) return <Colored key={si} text={seg.t} />
                  blankNo += 1
                  const n = blankNo
                  const value = state.filled[seg.b]
                  const isSel = sel === seg.b && !value
                  return (
                    <Pressable
                      key={si}
                      onPress={() => dispatch({ type: 'select_blank', blank: seg.b })}
                      disabled={disabled || !!value}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSel, disabled: !!value }}
                      accessibilityLabel={
                        value ? `Lacuna ${n}: preenchida com ${labelOfOption(value)}` : `Lacuna ${n}, vazia${isSel ? ', selecionada' : ''}`
                      }
                      style={{
                        minWidth: 96,
                        minHeight: 44,
                        paddingHorizontal: 8,
                        marginHorizontal: 4,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: value ? C.codeOk : isSel ? C.codeSel : 'transparent',
                        borderWidth: 2,
                        borderStyle: value ? 'solid' : 'dashed',
                        borderColor: value ? C.success : isSel ? C.blue : C.orange,
                      }}
                    >
                      {value ? <Colored text={labelOfOption(value)} /> : <Text style={{ color: C.codeMuted, fontSize: 12 }}>{`lacuna ${n}`}</Text>}
                    </Pressable>
                  )
                })}
              </View>
            ))}
          </View>
        </CodeFrame>
      </ShakeBox>

      <Text style={{ color: C.muted, fontWeight: '800', fontSize: 12, marginTop: 14, marginBottom: 8, letterSpacing: 0.6 }}>
        ESCOLHA A PEÇA ({filledCount} DE {item.blanks.length} LACUNAS)
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {item.options.map((o) => (
          <Pressable
            key={o.id}
            onPress={() => dispatch({ type: 'pick', id: o.id })}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={`Peça ${o.label}`}
            style={{
              paddingHorizontal: 16,
              minHeight: 46,
              justifyContent: 'center',
              backgroundColor: C.card,
              borderWidth: 2,
              borderBottomWidth: 5,
              borderColor: C.line,
              opacity: disabled ? 0.5 : 1,
            }}
          >
            <Text style={{ fontFamily: MONO, fontWeight: '800', fontSize: 15, color: C.ink }}>{o.label}</Text>
          </Pressable>
        ))}
      </View>

      {lastWrongText ? <Msg tone="orange" text={lastWrongText} /> : null}
    </View>
  )
}


function InvestigateView({ item, state, dispatch, disabled }) {
  const found = state.chosen
  const wrongText = !found && state.lastWrong ? item.feedback?.lines?.[state.lastWrong] || item.feedback?.wrong : null
  const foundText = found ? item.feedback?.ok : null

  return (
    <View>
      <ShakeBox trigger={state.wrongs}>
        <CodeFrame title={item.title || 'codigo.abc'}>
          <View style={{ paddingVertical: 8 }}>
            {item.lines.map((l, i) => {
              const isFound = found === l.id
              const isWrong = !found && state.lastWrong === l.id
              return (
                <Pressable
                  key={l.id}
                  onPress={() => dispatch({ type: 'tap', id: l.id })}
                  disabled={disabled || !!found}
                  accessibilityRole="button"
                  accessibilityLabel={`Linha ${i + 1}: ${l.text.trim()}${isFound ? ', é a causa do problema' : isWrong ? ', não é esta' : ''}`}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    minHeight: 44,
                    marginHorizontal: 8,
                    paddingHorizontal: 8,
                    backgroundColor: isFound ? C.codeOk : isWrong ? C.codeBad : 'transparent',
                    borderWidth: isFound || isWrong ? 2 : 0,
                    borderColor: isFound ? C.success : C.error,
                  }}
                >
                  <Text style={{ width: 22, color: C.codeDim, fontFamily: MONO, fontSize: 11 }} accessibilityElementsHidden>
                    {i + 1}
                  </Text>
                  <Colored text={l.text} />
                </Pressable>
              )
            })}
          </View>
        </CodeFrame>
      </ShakeBox>

      {wrongText ? <Msg tone="orange" text={wrongText} /> : null}
      {foundText ? <Msg tone="green" text={`Achou: ${foundText}`} /> : null}
    </View>
  )
}


function WriteView({ item, state, dispatch, disabled }) {
  const insert = (t) => dispatch({ type: 'insert', text: t })
  return (
    <View>
      <CodeFrame title={item.title || 'programa.abc'}>
        <View style={{ paddingVertical: 10 }}>
          {item.template.map((line, li) => {
            const seg = line[0] || {}
            if (seg.w) {
              return (
                <View key={li} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, marginVertical: 6 }}>
                  <Text style={{ width: 22, color: C.codeDim, fontFamily: MONO, fontSize: 11 }} accessibilityElementsHidden>
                    {li + 1}
                  </Text>
                  <View
                    style={{
                      flex: 1,
                      borderWidth: 2,
                      borderStyle: 'dashed',
                      borderColor: state.text.trim() ? C.blue : C.orange,
                      backgroundColor: C.codeRow,
                    }}
                  >
                    <TextInput
                      value={state.text}
                      onChangeText={(t) => dispatch({ type: 'type', text: t })}
                      editable={!disabled}
                      autoCapitalize="none"
                      autoCorrect={false}
                      placeholder="escreva o comando aqui"
                      placeholderTextColor={C.codeMuted}
                      accessibilityLabel="Campo para escrever o comando"
                      selectionColor={C.success}
                      style={{ fontFamily: MONO, fontSize: 13, color: C.codeText, minHeight: 48, paddingHorizontal: 10, paddingVertical: 8 }}
                    />
                  </View>
                </View>
              )
            }
            return (
              <View key={li} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 34, paddingHorizontal: 12 }}>
                <Text style={{ width: 22, color: C.codeDim, fontFamily: MONO, fontSize: 11 }} accessibilityElementsHidden>
                  {li + 1}
                </Text>
                <Colored text={seg.t || ''} />
              </View>
            )
          })}
        </View>
      </CodeFrame>

      {!disabled ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
          {['escreval(', '"', ')'].map((c) => (
            <Pressable
              key={c}
              onPress={() => insert(c)}
              accessibilityRole="button"
              accessibilityLabel={`Inserir ${c}`}
              style={{ paddingHorizontal: 12, minHeight: 44, justifyContent: 'center', backgroundColor: C.card, borderWidth: 2, borderBottomWidth: 4, borderColor: C.line }}
            >
              <Text style={{ fontFamily: MONO, fontWeight: '800', color: C.ink }}>{c}</Text>
            </Pressable>
          ))}
          <Pressable
            onPress={() => dispatch({ type: 'clear' })}
            accessibilityRole="button"
            accessibilityLabel="Apagar o comando digitado"
            style={{ paddingHorizontal: 12, minHeight: 44, justifyContent: 'center', backgroundColor: C.errorSoft }}
          >
            <Text style={{ fontWeight: '800', color: C.errorDark }}>apagar</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  )
}


function ProgramLines({ lines, highlightId, title }) {
  return (
    <CodeFrame title={title || 'programa.abc'}>
      <View style={{ paddingVertical: 8 }}>
        {lines.map((l, i) => (
          <View
            key={l.id}
            accessible
            accessibilityLabel={`Linha ${i + 1}: ${l.text.trim()}${l.id === highlightId ? ', é a linha que pode ser trocada' : ''}`}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              minHeight: 36,
              marginHorizontal: 8,
              paddingHorizontal: 8,
              backgroundColor: l.id === highlightId ? C.codeOk : 'transparent',
              borderWidth: l.id === highlightId ? 2 : 0,
              borderColor: C.success,
            }}
          >
            <Text style={{ width: 22, color: C.codeDim, fontFamily: MONO, fontSize: 11 }} accessibilityElementsHidden>
              {i + 1}
            </Text>
            <Colored text={l.text} />
            {l.id === highlightId ? (
              <Text style={{ marginLeft: 8, color: C.codeText, fontWeight: '800', fontSize: 12 }} accessibilityElementsHidden>
                pode trocar
              </Text>
            ) : null}
          </View>
        ))}
      </View>
    </CodeFrame>
  )
}

function TapLines({ lines, onTap, foundId, wrongId, disabled }) {
  return (
    <View style={{ paddingVertical: 8 }}>
      {lines.map((l, i) => {
        const isFound = foundId === l.id
        const isWrong = !foundId && wrongId === l.id
        return (
          <Pressable
            key={l.id}
            onPress={() => onTap(l.id)}
            disabled={disabled || !!foundId}
            accessibilityRole="button"
            accessibilityLabel={`Linha ${i + 1}: ${l.text.trim()}${isFound ? ', é a causa do erro' : isWrong ? ', não é esta' : ''}`}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              minHeight: 44,
              marginHorizontal: 8,
              paddingHorizontal: 8,
              backgroundColor: isFound ? C.codeOk : isWrong ? C.codeBad : 'transparent',
              borderWidth: isFound || isWrong ? 2 : 0,
              borderColor: isFound ? C.success : C.error,
            }}
          >
            <Text style={{ width: 22, color: C.codeDim, fontFamily: MONO, fontSize: 11 }} accessibilityElementsHidden>
              {i + 1}
            </Text>
            <Colored text={l.text} />
          </Pressable>
        )
      })}
    </View>
  )
}

function PredictView({ item, state, dispatch, disabled }) {
  return (
    <View>
      <ProgramLines lines={item.program} title={item.title} />
      <Text style={{ color: C.ink, fontWeight: '800', fontSize: 15, marginTop: 12, marginBottom: 6 }}>Qual será a saída?</Text>
      <ResponseMC
        options={item.options}
        value={state.answer}
        disabled={disabled}
        onChange={(id) => dispatch({ type: 'select', id })}
      />
    </View>
  )
}

function ModifyView({ item, state, dispatch, disabled }) {
  return (
    <View>
      <Text style={{ color: C.inkSoft, fontWeight: '700', fontSize: 14, marginBottom: 8 }}>
        Saída pedida: {(item.expectOutput || []).join(' / ')}
      </Text>
      <ProgramLines lines={item.program} highlightId={item.slotId} title={item.title} />
      <Text style={{ color: C.muted, fontWeight: '600', fontSize: 13, marginTop: 8, marginBottom: 6 }}>
        A linha destacada é a que pode ser trocada.
      </Text>
      <ResponseMC
        options={item.options}
        value={state.answer}
        mono
        disabled={disabled}
        onChange={(id) => dispatch({ type: 'select', id })}
      />
    </View>
  )
}

function DebugView({ item, state, dispatch, disabled }) {
  const expected = (item.expectOutput || []).join(' / ')
  const wrongText = state.phase === 'find' && state.lastWrong ? item.feedback?.lines?.[state.lastWrong] || item.feedback?.wrong : null
  if (state.phase === 'find') {
    return (
      <View>
        <ShakeBox trigger={state.wrongs}>
          <TapLines
            lines={item.program}
            onTap={(id) => dispatch({ type: 'tap', id })}
            foundId={state.found}
            wrongId={state.lastWrong}
            disabled={disabled}
          />
        </ShakeBox>
        <Text style={{ color: C.inkSoft, fontWeight: '700', fontSize: 14, marginTop: 8 }}>Saída esperada: {expected}</Text>
        {wrongText ? <Msg tone="orange" text={wrongText} /> : null}
      </View>
    )
  }
  const bugNumber = item.program.findIndex((l) => l.id === state.found) + 1
  return (
    <View>
      <Msg tone="green" text={`Linha ${bugNumber} encontrada. Agora escolha a correção.`} />
      <ResponseMC
        options={item.options}
        value={state.fix}
        mono
        disabled={disabled}
        onChange={(id) => dispatch({ type: 'pick', id })}
      />
      <Pressable
        onPress={() => dispatch({ type: 'back' })}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel="Voltar e escolher outra linha"
        style={{ alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, marginTop: 8 }}
      >
        <Text style={{ color: C.phaseAccentDark, fontWeight: '800' }}>Voltar: escolher outra linha</Text>
      </Pressable>
    </View>
  )
}


function BuildView({ item, state, dispatch, disabled }) {
  const byId = new Map((item.pool || []).map((p) => [p.id, p]))
  const used = new Set(state.seq)
  return (
    <View>
      <ShakeBox trigger={state.wrongs}>
        <CodeFrame title="programa montado">
          <View style={{ paddingVertical: 8, minHeight: 56 }}>
            {state.seq.length === 0 ? (
              <Text style={{ color: C.codeDim, fontFamily: MONO, fontSize: 12, marginHorizontal: 12 }}>
                Toque numa peça para começar.
              </Text>
            ) : (
              state.seq.map((id, i) => (
                <View key={id} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 36, marginHorizontal: 8, paddingHorizontal: 8 }}>
                  <Text style={{ width: 22, color: C.codeDim, fontFamily: MONO, fontSize: 11 }} accessibilityElementsHidden>
                    {i + 1}
                  </Text>
                  <Colored text={byId.get(id)?.text || ''} />
                </View>
              ))
            )}
          </View>
        </CodeFrame>
      </ShakeBox>
      {state.lastReason ? <Msg tone="orange" text={state.lastReason} /> : null}
      <Text style={{ color: C.ink, fontWeight: '800', fontSize: 15, marginTop: 12, marginBottom: 6 }}>Peças</Text>
      {(item.pool || []).map((p) => {
        const isUsed = used.has(p.id)
        const off = disabled || isUsed
        return (
          <Pressable
            key={p.id}
            onPress={() => dispatch({ type: 'tap', id: p.id })}
            disabled={off}
            accessibilityRole="button"
            accessibilityState={{ disabled: off }}
            accessibilityLabel={`${p.text.trim()}${isUsed ? ', já colocada no programa' : ''}`}
            style={{
              minHeight: 44,
              justifyContent: 'center',
              paddingHorizontal: 12,
              marginBottom: 6,
              borderWidth: 2,
              borderColor: isUsed ? C.line : C.codeEdge,
              backgroundColor: isUsed ? C.card : C.code,
              opacity: isUsed ? 0.5 : 1,
            }}
          >
            <Colored text={p.text} />
          </Pressable>
        )
      })}
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
        <Pressable
          onPress={() => dispatch({ type: 'undo' })}
          disabled={disabled || state.seq.length === 0}
          accessibilityRole="button"
          accessibilityLabel="Desfazer a última peça"
          style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 }}
        >
          <Text style={{ color: C.phaseAccentDark, fontWeight: '800' }}>Desfazer</Text>
        </Pressable>
        <Pressable
          onPress={() => dispatch({ type: 'reset' })}
          disabled={disabled || state.seq.length === 0}
          accessibilityRole="button"
          accessibilityLabel="Recomeçar o programa"
          style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 }}
        >
          <Text style={{ color: C.phaseAccentDark, fontWeight: '800' }}>Recomeçar</Text>
        </Pressable>
      </View>
    </View>
  )
}


export default function Interaction({ item, state, dispatch, disabled = false, allowModeToggle = true }) {
  if (!item || !state) return null
  if (item.type === 'mc') {
    return (
      <ResponseMC
        options={item.options}
        value={state.answer}
        disabled={disabled}
        onChange={(id) => dispatch({ type: 'select', id })}
      />
    )
  }

  if (item.type === 'teach_match') {
    return (
      <View>
        {(item.matches || []).map((m) => (
          <View key={m.id} style={{ marginBottom: 12 }}>
            <Text style={{ color: C.ink, fontWeight: '800', fontSize: 15, marginBottom: 6 }}>{m.prompt}</Text>
            <ResponseMC
              options={item.options}
              value={state.matches[m.id]}
              mono
              disabled={disabled}
              onChange={(optionId) => dispatch({ type: 'match', matchId: m.id, optionId })}
            />
          </View>
        ))}
      </View>
    )
  }

  if (item.type === 'order') {
    return (
      <ResponseOrder
        items={item.lines}
        order={state.order}
        disabled={disabled}
        onChangeOrder={(o) => dispatch({ type: 'move', order: o })}
      />
    )
  }

  if (item.type === 'fill') {
    return <FillView item={item} state={state} dispatch={dispatch} disabled={disabled} />
  }

  if (item.type === 'investigate') {
    return <InvestigateView item={item} state={state} dispatch={dispatch} disabled={disabled} />
  }

  if (item.type === 'write') {
    return <WriteView item={item} state={state} dispatch={dispatch} disabled={disabled} />
  }

  if (item.type === 'predict') return <PredictView item={item} state={state} dispatch={dispatch} disabled={disabled} />
  if (item.type === 'modify') return <ModifyView item={item} state={state} dispatch={dispatch} disabled={disabled} />
  if (item.type === 'debug') return <DebugView item={item} state={state} dispatch={dispatch} disabled={disabled} />
  if (item.type === 'build') return <BuildView item={item} state={state} dispatch={dispatch} disabled={disabled} />

  const buttons = state.mode === 'buttons'
  return (
    <View>
      {allowModeToggle ? (
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
          <ModeChip label="Ligar peças" selected={!buttons} disabled={disabled} onPress={() => dispatch({ type: 'mode', mode: 'link' })} />
          <ModeChip label="Ordenar com botões ↑↓" selected={buttons} disabled={disabled} onPress={() => dispatch({ type: 'mode', mode: 'buttons' })} />
        </View>
      ) : null}
      {buttons ? (
        <ResponseOrder
          items={item.lines}
          order={state.order}
          disabled={disabled}
          onChangeOrder={(o) => dispatch({ type: 'move', order: o })}
        />
      ) : (
        <LinkBoard
          lines={item.lines}
          displayOrder={item.initialOrder || item.correctOrder}
          path={state.path}
          wrongs={state.wrongs}
          lastWrong={state.lastWrong}
          complete={state.path.length === item.correctOrder.length}
          disabled={disabled}
          onTap={(id) => dispatch({ type: 'tap', id })}
          onUndo={() => dispatch({ type: 'undo' })}
          onReset={() => dispatch({ type: 'reset' })}
        />
      )}
    </View>
  )
}


export function announceFor(outcome, text) {
  switch (outcome) {
    case 'start':
    case 'link':
    case 'done':
      return outcome === 'done' ? `Ligada: ${text}. Programa completo.` : `Ligada: ${text}.`
    case 'duplicate':
      return 'Essa peça já está ligada.'
    case 'wrong':
      return `${text} não encaixa agora. Tente outra peça.`
    case 'select':
      return 'Lacuna selecionada. Escolha uma peça.'
    case 'answer':
      return `Resposta escolhida: ${text}.`
    case 'fix_chosen':
      return `Correção escolhida: ${text}.`
    case 'not_cause':
      return `${text} não é a causa. Tente outra linha.`
    case 'back':
      return 'Voltou: escolha outra linha com erro.'
    case 'undo':
      return 'Última peça removida.'
    case 'reset':
      return 'Programa recomeçado.'
    case 'all_filled':
      return 'Todas as lacunas preenchidas. Toque em Verificar.'
    case 'correct_blank':
      return `Peça colocada: ${text}. Falta outra lacuna.`
    case 'found':
      return `Causa encontrada: ${text}.`
    default:
      return null
  }
}


export function ExecutionPanel({ output = [], runErrors = [], predicted = null }) {
  const hasOutput = Array.isArray(output) && output.length > 0
  const failed = Array.isArray(runErrors) && runErrors.length > 0
  const predictedList = Array.isArray(predicted) ? predicted : null
  const match = predictedList ? predictedList.length === output.length && predictedList.every((l, i) => l === output[i]) : null
  const real = failed ? `erro: ${runErrors[0].message || 'falha na execução'}` : hasOutput ? output.join(' / ') : 'nada aparece na tela'
  const summary = [
    predictedList ? `Sua previsão: ${predictedList.length ? predictedList.join(' / ') : 'nada aparece'}.` : null,
    `Execução real: ${real}.`,
    match === null ? null : match ? 'A previsão bateu com a execução.' : 'A previsão não bateu com a execução.',
  ]
    .filter(Boolean)
    .join(' ')
  return (
    <View accessible accessibilityLabel={summary} style={{ marginTop: 12 }}>
      <CodeFrame title="execução real (ABC)">
        <View style={{ paddingVertical: 8, paddingHorizontal: 12 }}>
          {predictedList ? (
            <Text style={{ color: C.codeText, fontFamily: MONO, fontSize: 12, marginBottom: 6 }} accessibilityElementsHidden>
              Sua previsão: {predictedList.length ? predictedList.join(' / ') : 'nada aparece'}
            </Text>
          ) : null}
          {failed ? (
            <Text style={{ color: C.codeText, fontFamily: MONO, fontSize: 12, fontWeight: '700' }} accessibilityElementsHidden>
              ✖ {real}
            </Text>
          ) : hasOutput ? (
            output.map((line, i) => (
              <Text key={i} style={{ color: C.codeText, fontFamily: MONO, fontSize: 13, lineHeight: 20 }} accessibilityElementsHidden>
                {line}
              </Text>
            ))
          ) : (
            <Text style={{ color: C.codeDim, fontFamily: MONO, fontSize: 12 }} accessibilityElementsHidden>
              nada aparece na tela
            </Text>
          )}
          {match !== null ? (
            <Text style={{ color: C.codeText, fontWeight: '800', fontSize: 13, marginTop: 8 }} accessibilityElementsHidden>
              {match ? '✔ Sua previsão bateu.' : '✖ Sua previsão não bateu. Compare com a execução acima.'}
            </Text>
          ) : null}
        </View>
      </CodeFrame>
    </View>
  )
}
