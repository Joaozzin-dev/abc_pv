function parseAndValidateQuestion(content) {
  let data
  try {
    data = typeof content === 'string' ? JSON.parse(content) : content
  } catch {
    return { ok: false, errors: ['JSON inválido'] }
  }
  const errors = []
  if (!data.id) errors.push('id')
  if (!data.objectiveId) errors.push('objectiveId')
  if (!data.type || !['mc', 'order', 'teach_match'].includes(data.type)) errors.push('type')
  if (!data.prompt) errors.push('prompt')
  if (!data.characterId) errors.push('characterId')
  if (!data.evidenceOnSuccess?.claimedLevel) errors.push('evidenceOnSuccess')
  if (data.type === 'mc') {
    if (!data.correctId || !Array.isArray(data.options)) errors.push('mc fields')
  }
  if (data.type === 'order') {
    if (!Array.isArray(data.correctOrder) || !Array.isArray(data.lines)) errors.push('order fields')
  }
  const allowed = [
    'obj-m1-structure-order',
    'obj-m1-structure-roles',
    'obj-m1-structure-diagnose',
    'obj-m1-structure-apply',
    'obj-m1-structure-transfer',
  ]
  if (data.objectiveId && !allowed.includes(data.objectiveId)) {
    errors.push('objectiveId fora do currículo Fase 1')
  }
  return { ok: errors.length === 0, errors, item: data }
}

module.exports = { parseAndValidateQuestion }
