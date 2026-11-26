
import { View, Text, ScrollView } from '../../lib/themedRN'
import { C } from '../../lib/colors'

const VERDICT_TONE = {
  sem_evidencia: C.muted,
  precisa_reforco: C.orange || C.phaseAccent,
  progresso_parcial: C.blue || C.phaseAccent,
  pronto_para_seguir: C.success,
}

function Section({ title, children }) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={{ color: C.ink, fontWeight: '800', fontSize: 14, marginBottom: 6 }}>{title}</Text>
      {children}
    </View>
  )
}

function Row({ label, value, ok }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4, gap: 8 }}>
      <Text style={{ color: C.ink, fontSize: 13, flex: 1 }}>{label}</Text>
      <Text
        style={{
          color: ok === true ? C.success : ok === false ? C.error : C.muted,
          fontWeight: '800',
          fontSize: 12,
        }}
      >
        {value}
      </Text>
    </View>
  )
}

export default function FinalEvidenceReportView({ report, compact = false }) {
  if (!report) return null
  const tone = VERDICT_TONE[report.verdict] || C.ink

  return (
    <ScrollView style={{ maxHeight: compact ? 280 : 420 }} contentContainerStyle={{ paddingBottom: 8 }}>
      <View
        style={{
          backgroundColor: C.card,
          borderRadius: 12,
          padding: 12,
          borderWidth: 1,
          borderColor: C.line,
          marginBottom: 12,
        }}
        accessible
        accessibilityLabel={report.summaryText}
      >
        <Text style={{ color: tone, fontWeight: '800', fontSize: 15, marginBottom: 6 }}>
          {report.verdict === 'pronto_para_seguir'
            ? 'Pode seguir no mapa'
            : report.verdict === 'progresso_parcial'
              ? 'Progresso parcial'
              : report.verdict === 'precisa_reforco'
                ? 'Ainda precisa de reforço'
                : 'Sem evidência suficiente'}
        </Text>
        <Text style={{ color: C.muted, fontSize: 13, lineHeight: 19, marginBottom: 8 }}>{report.verdictDetail}</Text>
        <Text style={{ color: C.muted, fontSize: 12 }}>
          Piso: {report.levelFloorLabel} · Melhor evidência: {report.levelBestLabel}
          {report.sessionStars > 0 ? ` · Estrelas (esforço): ${report.sessionStars}/5` : ''}
        </Text>
      </View>

      <Section title="O que as evidências mostram">
        <Row label={report.skills.recognize.label} value={report.skills.recognize.ok ? `Sim (${report.skills.recognize.count})` : 'Ainda não'} ok={report.skills.recognize.ok} />
        <Row label={report.skills.comprehend.label} value={report.skills.comprehend.ok ? `Sim (${report.skills.comprehend.count})` : 'Ainda não'} ok={report.skills.comprehend.ok} />
        <Row label={report.skills.apply.label} value={report.skills.apply.ok ? `Sim (${report.skills.apply.count})` : 'Ainda não'} ok={report.skills.apply.ok} />
        <Row label={report.skills.transfer.label} value={report.skills.transfer.ok ? `Sim (${report.skills.transfer.count})` : 'Ainda não'} ok={report.skills.transfer.ok} />
        <Text style={{ color: C.muted, fontSize: 11, marginTop: 4, lineHeight: 16 }}>
          Conta só acerto autônomo (sem dica reveladora e sem guia por tentativas). Domínio entre dias não é declarado aqui.
        </Text>
      </Section>

      <Section title="Por objetivo">
        {report.objectives.map((o) => (
          <View key={o.id} style={{ marginBottom: 8 }}>
            <Row
              label={`${o.label} (${o.skillLabel})`}
              value={o.satisfied ? 'Evidência ok' : 'Pendente'}
              ok={o.satisfied}
            />
            <Text style={{ color: C.muted, fontSize: 11, lineHeight: 15, marginLeft: 0 }}>{o.justification}</Text>
          </View>
        ))}
      </Section>

      {!compact ? (
        <Section title="Por conceito">
          {report.concepts.map((c) => (
            <Row
              key={c.id}
              label={c.label}
              value={`${c.bestLabel}${c.auto ? ` · ${c.auto} aut.` : ''}${c.fails ? ` · ${c.fails} erro(s)` : ''}`}
              ok={c.auto > 0}
            />
          ))}
        </Section>
      ) : null}

      {report.toResume.length > 0 ? (
        <Section title="O que retomar depois">
          {report.toResume.slice(0, compact ? 3 : 8).map((r) => (
            <View key={`${r.kind}-${r.id}`} style={{ marginBottom: 6 }}>
              <Text style={{ color: C.ink, fontWeight: '700', fontSize: 12 }}>{r.label}</Text>
              <Text style={{ color: C.muted, fontSize: 11, lineHeight: 15 }}>{r.reason}</Text>
            </View>
          ))}
        </Section>
      ) : (
        <Section title="Retomada">
          <Text style={{ color: C.muted, fontSize: 12, lineHeight: 17 }}>
            Nenhum ponto crítico pendente nesta amostragem. Mesmo assim, domínio só se confirma com aplicação e transferência em outro dia, com pouca ajuda.
          </Text>
        </Section>
      )}

      <Text style={{ color: C.muted, fontSize: 11, lineHeight: 16, marginTop: 4 }}>
        Totais: {report.totals.autonomous} autônomo(s), {report.totals.guided} com ajuda, {report.totals.fails} erro(s)
        {report.totals.fromSemRede ? `, ${report.totals.fromSemRede} do Sem rede` : ''}.
      </Text>
    </ScrollView>
  )
}
