
import { View, Text, Pressable, ScrollView, Ionicons } from '../lib/themedRN'
import { C } from '../lib/colors'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { PixelBox, Checker } from '../lib/pixel'
import { useStore } from '../store/useStore'
import { listTrailM1, listTrailM1Ids } from './registry'
import { createEmptyLearnerState, selectNext } from './adaptive/index.js'
import { realTotals } from '../fase1/planner.js'
import { summarizeSession, formatSessionSummaryText } from './adaptive/observability.js'
import { resetLearnerAdaptiveSession } from './adaptive/record.js'
import { ChunkyButton, SectionLabel } from './ui'

export default function TrailHubScreen({ onClose }) {
  const insets = useSafeAreaInsets()
  const setScreen = useStore((s) => s.setScreen)
  const setActivityId = useStore((s) => s.setActivityId)
  const learnerAdaptive = useStore((s) => s.learnerAdaptive)
  const finishPhase = useStore((s) => s.finishPhase)
  const progress = useStore((s) => s.progress) || {}

  const state = learnerAdaptive || createEmptyLearnerState('local')
  const items = listTrailM1()
  const recommendation = selectNext(state, {
    phase: 'fase1',
    availableActivityIds: listTrailM1Ids(),
  })
  const sessionSummary = summarizeSession(state)
  const sessionText = formatSessionSummaryText(sessionSummary, recommendation)

  const recommended = items.find((a) => a.id === recommendation.activityId)

  function openActivity(id) {
    if (setActivityId) setActivityId(id)
    if (setScreen) setScreen('activity')
  }

  function back() {
    if (onClose) onClose()
    else if (setScreen) setScreen('jornada')
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 8 }}>
        <Pressable
          onPress={back}
          accessibilityRole="button"
          accessibilityLabel="Voltar à Jornada"
          style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}
        >
          <Ionicons name="close" size={24} color={C.muted} />
        </Pressable>
        <Text style={{ flex: 1, textAlign: 'center', fontWeight: '900', fontSize: 16, color: C.ink }}>Fase 1 · Estrutura</Text>
        <View style={{ width: 40 }} />
      </View>
      <Checker tint={C.primary} n={26} h={8} />

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 + insets.bottom }}>
        <Text style={{ color: C.ink, fontWeight: '900', fontSize: 20, marginBottom: 6 }}>Jornada · Fase 1</Text>
        <Text style={{ color: C.inkSoft, fontWeight: '600', fontSize: 13, lineHeight: 19, marginBottom: 8 }}>
          Primeiros programas (contexto e estrutura). A quantidade de atividades depende das evidências — não há lista
          fixa obrigatória. XP e estrelas não contam como domínio.
        </Text>
        <Text style={{ color: C.muted, fontWeight: '600', fontSize: 12, lineHeight: 18, marginBottom: 16 }}>
          Variáveis, leia/escreval e preços (missões antigas 2–4 da Fase 1) entram no segmento seguinte (Dados da loja),
          não aqui.
        </Text>

        <SectionLabel>PRÓXIMA RECOMENDAÇÃO</SectionLabel>
        {recommendation.action === 'assign_activity' && recommended ? (
          <Pressable
            onPress={() => openActivity(recommended.id)}
            accessibilityRole="button"
            accessibilityLabel={'Abrir atividade recomendada: ' + recommended.title}
            style={{ marginBottom: 16 }}
          >
            {({ pressed }) => (
              <PixelBox fill={C.card} edge={C.primary} shadow={C.primaryDark || C.primary} pad={14} pressed={pressed}>
                <Text style={{ color: C.primary, fontWeight: '900', fontSize: 11, letterSpacing: 0.8 }}>SUGERIDA AGORA</Text>
                <Text style={{ color: C.ink, fontWeight: '900', fontSize: 16, marginTop: 4 }}>{recommended.title}</Text>
                <Text style={{ color: C.inkSoft, fontWeight: '600', fontSize: 13, marginTop: 4 }}>{recommendation.reason}</Text>
                <Text style={{ color: C.muted, fontSize: 12, marginTop: 8, fontWeight: '700' }}>Toque para abrir</Text>
              </PixelBox>
            )}
          </Pressable>
        ) : null}

        {recommendation.action === 'catalog_gap' ? (
          <PixelBox fill={C.orangeSoft || C.card} edge={C.orange || C.line} shadow={C.orange || C.line} pad={14} style={{ marginBottom: 16 }}>
            <Text style={{ color: C.ink, fontWeight: '900', fontSize: 15 }}>Conteúdo ainda indisponível</Text>
            <Text style={{ color: C.inkSoft, fontWeight: '600', fontSize: 13, marginTop: 6, lineHeight: 19 }}>
              O diagnóstico indica necessidade de apoio, mas o catálogo ainda não tem uma atividade alternativa adequada.
              Não avançamos o objetivo automaticamente.
            </Text>
            <Text style={{ color: C.muted, fontSize: 12, marginTop: 8, fontWeight: '600' }}>{recommendation.reason}</Text>
          </PixelBox>
        ) : null}

        {recommendation.action === 'phase_objectives_satisfied' ? (
          <PixelBox fill={C.successSoft || C.card} edge={C.success || C.line} shadow={C.success || C.line} pad={14} style={{ marginBottom: 16 }}>
            <Text style={{ color: C.ink, fontWeight: '900', fontSize: 15 }}>Objetivos da Fase 1 com evidências no modelo atual</Text>
            <Text style={{ color: C.inkSoft, fontWeight: '600', fontSize: 13, marginTop: 6, lineHeight: 19 }}>
              {recommendation.reason} Isso não é certificado de domínio permanente — só indica que o modelo atual está
              satisfeito com as evidências desta sessão.
            </Text>
            {!progress.fase1?.done && recommendation.mapUnlockOk ? (
              <ChunkyButton
                label="Desbloquear próximo trecho no mapa"
                tone="green"
                onPress={() => {
                  if (finishPhase) finishPhase('fase1', realTotals(state))
                  if (setScreen) setScreen('jornada')
                }}
                accessibilityLabel="Registrar progresso no mapa da jornada. Não é prova de domínio conceitual."
              />
            ) : (
              <Text style={{ color: C.muted, fontSize: 12, marginTop: 8, fontWeight: '700' }}>
                Trecho já desbloqueado no mapa da jornada.
              </Text>
            )}
          </PixelBox>
        ) : null}

        <SectionLabel>OBSERVABILIDADE DA SESSÃO</SectionLabel>
        <Text style={{ color: C.muted, fontSize: 12, fontWeight: '600', marginBottom: 8 }}>
          Apenas memória desta execução. Não grava no aparelho. Não prova domínio. Uso: observador na validação humana.
        </Text>
        <PixelBox fill={C.card} edge={C.line} shadow={C.line} pad={12} style={{ marginBottom: 12 }}>
          <Text style={{ color: C.inkSoft, fontSize: 12, fontWeight: '600', lineHeight: 18 }} accessible>
            {sessionText}
          </Text>
        </PixelBox>
        <ChunkyButton
          label="Limpar evidências desta sessão"
          tone="ghost"
          onPress={() => {
            resetLearnerAdaptiveSession()
          }}
          accessibilityLabel="Limpar evidências adaptativas desta sessão e recomeçar observação"
        />

        <SectionLabel>CATÁLOGO (REFERÊNCIA)</SectionLabel>
        <Text style={{ color: C.muted, fontSize: 12, marginBottom: 10, fontWeight: '600' }}>
          Lista completa para consulta. A progressão usa a recomendação acima, não a ordem fixa desta lista.
        </Text>
        {items.map((a, i) => (
          <Pressable
            key={a.id}
            onPress={() => openActivity(a.id)}
            accessibilityRole="button"
            accessibilityLabel={`Abrir ${a.title}`}
            style={{ marginBottom: 10 }}
          >
            {({ pressed }) => (
              <PixelBox fill={C.card} edge={C.line} shadow={C.line} pad={12} pressed={pressed}>
                <Text style={{ color: C.primary, fontWeight: '900', fontSize: 11 }}>
                  Fase 1 · {i + 1}/{items.length}
                </Text>
                <Text style={{ color: C.ink, fontWeight: '900', fontSize: 15, marginTop: 2 }}>{a.title}</Text>
                <Text style={{ color: C.inkSoft, fontWeight: '600', fontSize: 12, marginTop: 2 }}>{a.short}</Text>
              </PixelBox>
            )}
          </Pressable>
        ))}

        <ChunkyButton
          label="Abrir Fase 1 antiga (legado)"
          tone="ghost"
          onPress={() => {
            if (setScreen) setScreen('fase1_legacy')
          }}
          accessibilityLabel="Abrir versão legada da Fase 1 para comparação"
        />
        <ChunkyButton label="Voltar à Jornada" tone="ghost" onPress={back} />
      </ScrollView>
    </View>
  )
}
