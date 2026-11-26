
import M1Estrutura01 from './runners/m1Estrutura01'
import M1Estrutura02 from './runners/m1Estrutura02'
import M1Aplicar from './runners/m1Aplicar'
import M1Transferir from './runners/m1Transferir'
import M1Ensinar from './runners/m1Ensinar'
import M1Construir from './runners/m1Construir'

export const ACTIVITIES = {
  'm1-estrutura-ensinar-01': {
    id: 'm1-estrutura-ensinar-01',
    module: 'M1',
    title: 'Como um programa se organiza',
    short: 'Ensino guiado + associação de funções',
    Component: M1Ensinar,
  },
  'piloto-m1-estrutura-01': {
    id: 'piloto-m1-estrutura-01',
    module: 'M1',
    title: 'Estrutura do programa',
    short: 'Ordem + função de inicio',
    Component: M1Estrutura01,
  },
  'piloto-m1-estrutura-02': {
    id: 'piloto-m1-estrutura-02',
    module: 'M1',
    title: 'Fim e estrutura',
    short: 'Diagnóstico de fim antes do comando',
    Component: M1Estrutura02,
  },
  'm1-estrutura-construir-01': {
    id: 'm1-estrutura-construir-01',
    module: 'M1',
    title: 'Completar e corrigir o placar',
    short: 'Construção + depuração estrutural',
    Component: M1Construir,
  },
  'm1-estrutura-aplicar-01': {
    id: 'm1-estrutura-aplicar-01',
    module: 'M1',
    title: 'Montar programa do estoque',
    short: 'Aplicação: construir a estrutura',
    Component: M1Aplicar,
  },
  'm1-estrutura-transferir-01': {
    id: 'm1-estrutura-transferir-01',
    module: 'M1',
    title: 'Fila do caixa',
    short: 'Transferência: outro contexto',
    Component: M1Transferir,
  },
}

export const TRAIL_M1_ORDER = [
  'm1-estrutura-ensinar-01',
  'piloto-m1-estrutura-01',
  'piloto-m1-estrutura-02',
  'm1-estrutura-construir-01',
  'm1-estrutura-aplicar-01',
  'm1-estrutura-transferir-01',
]

export function getActivity(id) {
  return ACTIVITIES[id] || null
}

export function listTrailM1() {
  return TRAIL_M1_ORDER.map((id) => ACTIVITIES[id]).filter(Boolean)
}

export function listTrailM1Ids() {
  return TRAIL_M1_ORDER.slice()
}
