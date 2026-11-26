
export const CLAIMED_LEVEL_BY_TYPE = {
  mc: 'recognition',
  teach_match: 'recognition',
  order: 'comprehension',
  connect_order: 'comprehension',
  investigate: 'comprehension',
  fill: 'application',
  predict: 'comprehension',
  modify: 'application',
  debug: 'application',
  build: 'application',
  write: 'application',
}
const LEVEL_RANK = ['none', 'recognition', 'comprehension', 'application', 'transfer', 'consistent_mastery']

export function claimedLevelFor(item, { clean = false } = {}) {
  if (!clean) return 'recognition'
  const ceiling = item.type === 'build' && item.transferContext ? 'transfer' : CLAIMED_LEVEL_BY_TYPE[item.type] || 'recognition'
  const declared = item.evidenceOnSuccess?.claimedLevel || ceiling
  return LEVEL_RANK.indexOf(declared) < LEVEL_RANK.indexOf(ceiling) ? declared : ceiling
}

