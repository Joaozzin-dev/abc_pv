
import { createDefaultProvider } from './provider.js'
import { validateItem } from '../bank/validateItem.js'

const offline = createDefaultProvider()

function proxyUrl() {
  try {
    if (typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_AI_PROXY_URL) {
      return process.env.EXPO_PUBLIC_AI_PROXY_URL
    }
  } catch (_) {}
  return null
}

export async function requestGeneratedQuestion({ objectiveId, difficulty, prefer } = {}) {
  const base = proxyUrl()
  if (!base) {
    const local = await offline.generateForObjective(objectiveId, { attemptCount: difficulty || 0 })
    return { ...local, source: local.ok ? 'local_seed' : 'unavailable' }
  }
  try {
    const res = await fetch(String(base).replace(/\/$/, '') + '/v1/generate-question', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ objectiveId, difficulty, prefer }),
    })
    const data = await res.json()
    if (!res.ok || !data.ok || !data.item) {
      const local = await offline.generateForObjective(objectiveId)
      return { ...local, source: 'local_seed_fallback', remoteError: data?.error || res.status }
    }
    const v = validateItem(data.item)
    if (!v.ok) {
      const local = await offline.generateForObjective(objectiveId)
      return { ...local, source: 'local_seed_fallback', remoteError: 'client_validation' }
    }
    return { ok: true, item: data.item, source: 'remote_' + (data.provider || 'ai') }
  } catch (e) {
    const local = await offline.generateForObjective(objectiveId)
    return { ...local, source: 'local_seed_fallback', remoteError: 'network' }
  }
}

export async function proxyHealth() {
  const base = proxyUrl()
  if (!base) return { ok: false, reason: 'no_proxy_url' }
  try {
    const res = await fetch(String(base).replace(/\/$/, '') + '/health')
    return await res.json()
  } catch {
    return { ok: false, reason: 'unreachable' }
  }
}
