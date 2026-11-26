
import { test, describe, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createGuardedStorage } from '../src/lib/guardedStorage.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const TMP = path.join(ROOT, '.tmp-persist-test')
const FILE = path.join(TMP, 'storage.json')
const STORE_KEY = 'loja-tonho-store'
const CHILD = 'test/fixtures/reopen-child.mjs'

let useStore, createFase1Session, pickNextItem, recordItemAttempt, FASE1_ITEMS, claimedLevelFor

function readFile() {
  return fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {}
}
function writeFileRaw(obj) {
  fs.mkdirSync(TMP, { recursive: true })
  fs.writeFileSync(FILE, JSON.stringify(obj))
}
function reopen(extraEnv = {}) {
  const r = spawnSync(process.execPath, ['--experimental-default-type=module', '--import', './test/register.mjs', CHILD], {
    cwd: ROOT,
    env: { ...process.env, ABC_TEST_STORAGE_FILE: FILE, ...extraEnv },
    encoding: 'utf8',
  })
  if (r.status !== 0) throw new Error('processo filho falhou: ' + r.stderr)
  return JSON.parse(r.stdout)
}
const settle = () => new Promise((r) => setTimeout(r, 40))

function okEvent(item, comprehension = true) {
  return {
    ok: true,
    code: 'ok',
    claimedLevel: claimedLevelFor(item, { clean: true }),
    wrongAttempts: 0,
    usedRevealHint: false,
  }
}

before(async () => {
  fs.rmSync(TMP, { recursive: true, force: true })
  fs.mkdirSync(TMP, { recursive: true })
  process.env.ABC_TEST_STORAGE_FILE = FILE
  ;({ useStore } = await import('../src/store/useStore.js'))
  ;({ createFase1Session, pickNextItem, recordItemAttempt } = await import('../src/fase1/session.js'))
  ;({ FASE1_ITEMS } = await import('../src/fase1/bank/items.js'))
  ;({ claimedLevelFor } = await import('../src/fase1/mechanics/index.js'))
})
after(() => fs.rmSync(TMP, { recursive: true, force: true }))

describe('fechar e reabrir · evidência e decisão sobrevivem', () => {
  let parentSession
  let parentNext

  test('processo A: três atividades autônomas são gravadas na store', async () => {
    let s = createFase1Session(null)
    for (let i = 0; i < 3; i++) {
      const move = pickNextItem(s)
      if (move.action !== 'item') break
      const item = FASE1_ITEMS.find((x) => x.id === move.itemId)
      s = recordItemAttempt(s, item, okEvent(item), 0)
    }
    assert.ok(s.learner.attempts.length >= 1, 'pelo menos uma tentativa')
    useStore.getState().setLearnerAdaptive(s.learner)
    await settle()
    const stored = JSON.parse(readFile()[STORE_KEY])
    assert.equal(stored.state.learnerAdaptive.attempts.length, s.learner.attempts.length)
    parentSession = s
    parentNext = pickNextItem(createFase1Session(s.learner))
  })

  test('processo B (novo): recupera as mesmas tentativas, sem duplicar nem inventar', () => {
    const child = reopen()
    assert.deepEqual(child.attemptIds, parentSession.learner.attempts.map((a) => a.id))
    assert.deepEqual(child.conceptKeys, Object.keys(parentSession.learner.concepts).sort())
  })

  test('processo B: a decisão da próxima atividade é a mesma após reabrir', () => {
    const child = reopen()
    assert.equal(child.nextFromRestoredSession.itemId, parentNext.itemId)
    assert.equal(child.nextFromRestoredSession.action, parentNext.action)
  })

  test('processo B grava nova tentativa e processo C vê as duas (sem apagar a anterior)', async () => {
    const restored = reopen().attemptIds.length
    assert.ok(restored >= 1)
    const script = `
      import { useStore } from '../../src/store/useStore.js'
      import { createFase1Session, pickNextItem, recordItemAttempt } from '../../src/fase1/session.js'
      import { FASE1_ITEMS } from '../../src/fase1/bank/items.js'
      import { claimedLevelFor } from '../../src/fase1/mechanics/index.js'
      await new Promise((r) => setTimeout(r, 30))
      const s0 = createFase1Session(useStore.getState().learnerAdaptive)
      // uma atividade ainda não respondida (teste de persistência, não de planejamento)
      const done = new Set(s0.learner.attempts.map((a) => a.activityId))
      const item = FASE1_ITEMS.find((x) => !done.has(x.id))
      const s1 = recordItemAttempt(s0, item, { ok: true, code: 'ok', claimedLevel: claimedLevelFor(item, { clean: true }), wrongAttempts: 0, usedRevealHint: false }, 0)
      useStore.getState().setLearnerAdaptive(s1.learner)
      await new Promise((r) => setTimeout(r, 60))
      process.exit(0)
    `
    fs.writeFileSync(path.join(ROOT, 'test/fixtures/_append-child.mjs'), script)
    const r = spawnSync(process.execPath, ['--experimental-default-type=module', '--import', './test/register.mjs', 'test/fixtures/_append-child.mjs'], {
      cwd: ROOT,
      env: { ...process.env, ABC_TEST_STORAGE_FILE: FILE },
      encoding: 'utf8',
    })
    fs.rmSync(path.join(ROOT, 'test/fixtures/_append-child.mjs'), { force: true })
    assert.equal(r.status, 0, r.stderr)
    assert.equal(reopen().attemptIds.length, restored + 1)
  })
})

describe('armazenamento corrompido ou ilegível nunca apaga evidência', () => {
  test('JSON inválido: o conteúdo original é preservado em backup antes de qualquer escrita', () => {
    const garbage = '{"state": {"learnerAdaptive": {"attempts": [ISTO-NAO-E-JSON'
    writeFileRaw({ [STORE_KEY]: garbage })
    const child = reopen()
    assert.equal(child.attemptIds.length, 0, 'o app abre com estado vazio, sem travar')
    assert.equal(readFile()[`${STORE_KEY}.corrupt`], garbage, 'original preservado')
  })

  test('falha de leitura: a escrita fica bloqueada e o arquivo não é sobrescrito', () => {
    const original = JSON.stringify({ state: { learnerAdaptive: { attempts: [{ id: 'antigo' }] } }, version: 0 })
    writeFileRaw({ [STORE_KEY]: original })
    const child = reopen({ ABC_TEST_STORAGE_FAIL_READ: '1' })
    assert.equal(child.attemptIds.length, 0)
    assert.equal(readFile()[STORE_KEY], original, 'nada foi sobrescrito')
  })
})

describe('gravação protegida · unidade (base simulada)', () => {
  test('gravação que falha é repetida e concluída quando a base volta', async () => {
    const stored = {}
    let failures = 2
    const base = {
      getItem: async (k) => (k in stored ? stored[k] : null),
      setItem: async (k, v) => {
        if (failures > 0) {
          failures -= 1
          throw new Error('quota')
        }
        stored[k] = v
      },
      removeItem: async () => {},
    }
    const g = createGuardedStorage(base, { retryMs: 5, maxRetries: 5 })
    await g.setItem('k', '{"x":1}')
    assert.equal(stored.k, undefined, 'primeira tentativa falhou')
    await new Promise((r) => setTimeout(r, 120))
    assert.equal(stored.k, '{"x":1}', 'repetição gravou')
    assert.equal(g.pendingCount(), 0)
  })

  test('uma escrita posterior bem-sucedida substitui a pendente (não regrava valor antigo)', async () => {
    const stored = {}
    let failNext = true
    const base = {
      getItem: async (k) => (k in stored ? stored[k] : null),
      setItem: async (k, v) => {
        if (failNext) {
          failNext = false
          throw new Error('quota')
        }
        stored[k] = v
      },
      removeItem: async () => {},
    }
    const g = createGuardedStorage(base, { retryMs: 5, maxRetries: 5 })
    await g.setItem('k', 'antigo')
    await g.setItem('k', 'novo')
    await new Promise((r) => setTimeout(r, 80))
    assert.equal(stored.k, 'novo')
  })

  test('leitura que falha bloqueia escritas da chave', async () => {
    const calls = { set: 0 }
    const base = {
      getItem: async () => {
        throw new Error('io')
      },
      setItem: async () => {
        calls.set += 1
      },
      removeItem: async () => {},
    }
    const g = createGuardedStorage(base)
    assert.equal(await g.getItem('k'), null)
    await g.setItem('k', 'x')
    assert.equal(calls.set, 0)
  })
})
