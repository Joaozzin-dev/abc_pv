
export const DOT_STATES = ['done', 'help', 'missed', 'current', 'todo']

export function dotStates(itemIds = [], attempts = [], currentId = null) {
  const last = new Map()
  for (const a of attempts) last.set(a.activityId, a)
  return itemIds.map((id) => {
    if (id === currentId) return { id, state: 'current' }
    const a = last.get(id)
    if (!a) return { id, state: 'todo' }
    if (!a.success) return { id, state: 'missed' }
    return { id, state: a.usedRevealHint ? 'help' : 'done' }
  })
}

export function progressSummary(states) {
  const count = (s) => states.filter((x) => x.state === s).length
  const total = states.length
  const parts = [`${count('done') + count('help')} de ${total} concluídas`]
  if (count('help')) parts.push(`${count('help')} com ajuda`)
  if (count('missed')) parts.push(`${count('missed')} para rever`)
  return parts.join(', ')
}
