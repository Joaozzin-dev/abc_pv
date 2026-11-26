
export const PRIMM_STAGES = ['prever', 'executar', 'investigar', 'modificar', 'criar']

export const PRIMM_BY_TYPE = {
  predict: 'prever',
  order: 'executar',
  connect_order: 'executar',
  investigate: 'investigar',
  debug: 'investigar',
  modify: 'modificar',
  fill: 'modificar',
  build: 'criar',
}

export function primmOf(item) {
  if (!item) return null
  if (item.primm) return item.primm
  return PRIMM_BY_TYPE[item.type] || null
}

export const BEFORE_CREATE = ['prever', 'executar', 'investigar', 'modificar']
