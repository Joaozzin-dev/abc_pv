
import { View, Text } from '../../lib/themedRN'
import { C } from '../../lib/colors'
import { LEVEL_LABELS } from '../progressStates'
import { evidenceReport } from '../evidenceBridge'

const CONCEPT_LABELS = {
  'concept-program-structure': 'Estrutura do programa',
  'concept-inicio-role': 'Papel de inicio',
  'concept-fim-role': 'Papel de fim',
  'concept-commands-between': 'Comandos entre inicio e fim',
}

export default function EvidenceCard({ learner, compact = false }) {
  const report = evidenceReport(learner)
  if (!report.totalAttempts) {
    return (
      <View
        style={{
          backgroundColor: C.card,
          borderRadius: 12,
          padding: 12,
          borderWidth: 1,
          borderColor: C.line,
          marginBottom: 12,
        }}
      >
        <Text style={{ color: C.ink, fontWeight: '800', fontSize: 14, marginBottom: 4 }}>Evidências de estrutura</Text>
        <Text style={{ color: C.muted, fontSize: 13, lineHeight: 18 }}>
          Ainda não há tentativas registradas. Ao praticar na Fase 1 (ou no Sem rede, em questões de estrutura), o que você fizer aparece aqui.
        </Text>
      </View>
    )
  }

  const concepts = Object.entries(report.byConcept)

  return (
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
      accessibilityLabel={`Evidências: ${report.autonomous} acertos autônomos, ${report.fails} erros, ${report.guided} com ajuda`}
    >
      <Text style={{ color: C.ink, fontWeight: '800', fontSize: 14, marginBottom: 6 }}>Evidências de estrutura</Text>
      <Text style={{ color: C.muted, fontSize: 12, lineHeight: 17, marginBottom: 8 }}>
        {report.autonomous} acerto{report.autonomous === 1 ? '' : 's'} autônomo{report.autonomous === 1 ? '' : 's'}
        {' · '}
        {report.guided} com ajuda
        {' · '}
        {report.fails} erro{report.fails === 1 ? '' : 's'}
        {!compact && report.sources.semrede
          ? ` · ${report.sources.semrede} do Sem rede`
          : ''}
      </Text>
      {concepts.length === 0 ? (
        <Text style={{ color: C.muted, fontSize: 13 }}>Ainda sem acerto autônomo por conceito.</Text>
      ) : (
        concepts.map(([id, s]) => (
          <View key={id} style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
            <Text style={{ color: C.ink, fontSize: 13, flex: 1 }}>{CONCEPT_LABELS[id] || id}</Text>
            <Text style={{ color: C.phaseAccentDark || C.ink, fontWeight: '800', fontSize: 12 }}>
              {LEVEL_LABELS[s.best] || s.best}
            </Text>
          </View>
        ))
      )}
      {!compact ? (
        <Text style={{ color: C.muted, fontSize: 11, marginTop: 8, lineHeight: 16 }}>
          Domínio exige aplicação e transferência em momentos distintos, com pouca ajuda — não se declara só por terminar a fase.
        </Text>
      ) : null}
    </View>
  )
}
