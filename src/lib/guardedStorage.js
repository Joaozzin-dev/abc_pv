
export function createGuardedStorage(base, { retryMs = 1000, maxRetries = 5 } = {}) {
  const blocked = new Set()
  const pending = new Map()
  const notes = []

  function clearPending(key) {
    const p = pending.get(key)
    if (p && p.timer) clearTimeout(p.timer)
    pending.delete(key)
  }

  function scheduleRetry(key) {
    const p = pending.get(key)
    if (!p || p.timer) return
    if (p.tries >= maxRetries) {
      notes.push({ key, kind: 'write-gave-up' })
      pending.delete(key)
      return
    }
    p.timer = setTimeout(async () => {
      p.timer = null
      p.tries += 1
      try {
        await base.setItem(key, p.value)
        if (pending.get(key) === p) pending.delete(key)
      } catch (_) {
        notes.push({ key, kind: 'write-retry-failed' })
        scheduleRetry(key)
      }
    }, retryMs * (p.tries + 1))
    if (p.timer && p.timer.unref) p.timer.unref()
  }

  return {
    notes,
    pendingCount: () => pending.size,
    async getItem(key) {
      let raw
      try {
        raw = await base.getItem(key)
      } catch (_) {
        blocked.add(key)
        notes.push({ key, kind: 'read-failed' })
        return null
      }
      if (raw == null) return null
      try {
        JSON.parse(raw)
        return raw
      } catch (_) {
        try {
          await base.setItem(`${key}.corrupt`, raw)
          notes.push({ key, kind: 'corrupt-backed-up' })
        } catch (_e) {
          blocked.add(key)
          notes.push({ key, kind: 'corrupt-backup-failed' })
        }
        return null
      }
    },
    async setItem(key, value) {
      if (blocked.has(key)) {
        notes.push({ key, kind: 'write-blocked' })
        return
      }
      try {
        await base.setItem(key, value)
        clearPending(key)
      } catch (_) {
        notes.push({ key, kind: 'write-failed' })
        clearPending(key)
        pending.set(key, { value, tries: 0, timer: null })
        scheduleRetry(key)
      }
    },
    async removeItem(key) {
      if (blocked.has(key)) return
      clearPending(key)
      try {
        await base.removeItem(key)
      } catch (_) {}
    },
  }
}
