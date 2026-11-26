

import { FASE1_ITEMS } from '../bank/items.js'
import { validateItem } from '../bank/validateItem.js'

export class OfflineItemProvider {
  constructor(seed = FASE1_ITEMS) {
    this.seed = seed.filter((it) => validateItem(it).ok)
  }


  async generateForObjective(objectiveId, ctx = {}) {
    const pool = this.seed.filter((i) => i.objectiveId === objectiveId)
    if (!pool.length) return { ok: false, reason: 'sem seed para objetivo', item: null }
    const idx = (ctx.attemptCount || 0) % pool.length
    const base = pool[idx]
    const item = {
      ...base,
      id: base.id + (ctx.variantSuffix || ''),
      source: 'local_seed',
      generatedAt: Date.now(),
    }
    const v = validateItem(item)
    if (!v.ok) return { ok: false, reason: v.errors.join('; '), item: null }
    return { ok: true, item, source: 'local_seed' }
  }

  async isAvailable() {
    return true
  }
}


export class RemoteItemProvider {
  constructor({ baseUrl } = {}) {
    this.baseUrl = baseUrl || null
  }

  async isAvailable() {
    return Boolean(this.baseUrl)
  }

  async generateForObjective() {
    if (!this.baseUrl) {
      return {
        ok: false,
        reason: 'RemoteItemProvider sem baseUrl — use OfflineItemProvider ou configure backend seguro',
        item: null,
      }
    }
    return {
      ok: false,
      reason: 'Backend de IA não configurado neste ambiente',
      item: null,
    }
  }
}

export function createDefaultProvider() {
  return new OfflineItemProvider()
}
