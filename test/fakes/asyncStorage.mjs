import fs from 'node:fs'

function file() {
  const f = process.env.ABC_TEST_STORAGE_FILE
  if (!f) throw new Error('ABC_TEST_STORAGE_FILE não definido')
  return f
}
function load() {
  try {
    return JSON.parse(fs.readFileSync(file(), 'utf8'))
  } catch (err) {
    if (err.code === 'ENOENT') return {}
    if (err instanceof SyntaxError) return {}
    throw err
  }
}
function save(d) {
  fs.writeFileSync(file(), JSON.stringify(d))
}

const AsyncStorage = {
  async getItem(key) {
    if (process.env.ABC_TEST_STORAGE_FAIL_READ) throw new Error('falha de leitura simulada')
    const d = load()
    return key in d ? d[key] : null
  },
  async setItem(key, value) {
    if (process.env.ABC_TEST_STORAGE_FAIL_WRITE) throw new Error('falha de gravação simulada')
    const d = load()
    d[key] = value
    save(d)
  },
  async removeItem(key) {
    const d = load()
    delete d[key]
    save(d)
  },
}

export default AsyncStorage
