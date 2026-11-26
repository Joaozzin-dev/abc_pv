
const KEY = 'abc.fase1.tutorial.v2'

export function createTutorialProgress(storage) {
  let cache = null

  async function load() {
    if (cache) return cache
    try {
      const raw = storage ? await storage.getItem(KEY) : null
      cache = raw ? JSON.parse(raw) || {} : {}
    } catch (_) {
      cache = {}
    }
    return cache
  }

  async function markDone(key) {
    const data = { ...(await load()), [key]: true }
    cache = data
    try {
      if (storage) await storage.setItem(KEY, JSON.stringify(data))
    } catch (_) {}
  }

  async function isDone(key) {
    return !!(await load())[key]
  }

  return { isDone, markDone }
}

function memoryStorage() {
  const mem = {}
  return {
    getItem: async (k) => (k in mem ? mem[k] : null),
    setItem: async (k, v) => {
      mem[k] = v
    },
  }
}

let Storage = null
try {
  Storage = require('@react-native-async-storage/async-storage').default
} catch (_) {
  Storage = null
}

export const tutorialProgress = createTutorialProgress(Storage || memoryStorage())
