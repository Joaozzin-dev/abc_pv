
const OPENAI_URL = 'https://api.openai.com/v1/chat/completions'
const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions'
function stripSecrets(obj) {
  const s = JSON.stringify(obj)
  return s.replace(/sk-[a-zA-Z0-9_\-]+/g, '[REDACTED]').replace(/gsk_[a-zA-Z0-9]+/g, '[REDACTED]')
}
async function chatCompletions(url, apiKey, model, messages, { timeoutMs = 20000 } = {}) {
  if (!apiKey) { const err = new Error('API key ausente'); err.code = 'NO_KEY'; throw err }
  const controller = new AbortController()
  const t = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + apiKey },
      body: JSON.stringify({ model, messages, temperature: 0.4, response_format: { type: 'json_object' } }),
      signal: controller.signal,
    })
    const text = await res.text()
    let data; try { data = JSON.parse(text) } catch { data = { raw: text.slice(0, 500) } }
    if (!res.ok) { const err = new Error('provider_http_' + res.status); err.code = 'HTTP_' + res.status; throw err }
    const content = data?.choices?.[0]?.message?.content
    if (!content) { const err = new Error('resposta vazia'); err.code = 'EMPTY'; throw err }
    return { content, usage: data.usage || null, model }
  } finally { clearTimeout(t) }
}
async function openaiGenerate({ messages, model }) {
  return chatCompletions('https://api.openai.com/v1/chat/completions', process.env.OPENAI_API_KEY, model || process.env.OPENAI_MODEL || 'gpt-4o-mini', messages)
}
async function groqGenerate({ messages, model }) {
  return chatCompletions('https://api.groq.com/openai/v1/chat/completions', process.env.GROQ_API_KEY, model || process.env.GROQ_MODEL || 'llama-3.1-8b-instant', messages)
}
async function generateWithFallback(messages, { prefer = 'openai' } = {}) {
  const order = prefer === 'groq' ? ['groq', 'openai'] : ['openai', 'groq']
  const errors = []
  for (const p of order) {
    try {
      if (p === 'openai') return { ok: true, provider: 'openai', ...(await openaiGenerate({ messages })) }
      return { ok: true, provider: 'groq', ...(await groqGenerate({ messages })) }
    } catch (e) { errors.push({ provider: p, code: e.code || 'ERR', message: e.message }) }
  }
  return { ok: false, errors }
}
module.exports = { openaiGenerate, groqGenerate, generateWithFallback }
'@ | Set-Content -Encoding utf8 "server\ai\adapters.cjs"


function parseAndValidateQuestion(content) {
  let data
  try { data = typeof content === 'string' ? JSON.parse(content) : content } catch { return { ok: false, errors: ['JSON inválido'] } }
  const errors = []
  if (!data.id) errors.push('id')
  if (!data.objectiveId) errors.push('objectiveId')
  if (!data.type || !['mc', 'order', 'teach_match'].includes(data.type)) errors.push('type')
  if (!data.prompt) errors.push('prompt')
  if (!data.characterId) errors.push('characterId')
  if (!data.evidenceOnSuccess || !data.evidenceOnSuccess.claimedLevel) errors.push('evidenceOnSuccess')
  const allowed = ['obj-m1-structure-order','obj-m1-structure-roles','obj-m1-structure-diagnose','obj-m1-structure-apply','obj-m1-structure-transfer']
  if (data.objectiveId && !allowed.includes(data.objectiveId)) errors.push('objectiveId fora do currículo')
  return { ok: errors.length === 0, errors, item: data }
}
module.exports = { parseAndValidateQuestion }
'@ | Set-Content -Encoding utf8 "server\ai\validateGenerated.cjs"

const http = require('http')
const { generateWithFallback } = require('./adapters.cjs')
const { parseAndValidateQuestion } = require('./validateGenerated.cjs')
const PORT = Number(process.env.AI_PROXY_PORT || 8787)
const HOST = process.env.AI_PROXY_HOST || '127.0.0.1'
const SYSTEM = 'Voce gera UMA questao de estrutura Portugol Fase1. Responda SOMENTE JSON com id, objectiveId, type, characterId, prompt, options/correctId ou lines/correctOrder, hints, feedback, evidenceOnSuccess. objectiveId em obj-m1-structure-order|roles|diagnose|apply|transfer. Loja do Tonho. PT-BR.'
function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    req.on('data', (c) => chunks.push(c))
    req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')) } catch (e) { reject(e) } })
    req.on('error', reject)
  })
}
function send(res, status, obj) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS, GET', 'Access-Control-Allow-Headers': 'Content-Type' })
  res.end(JSON.stringify(obj))
}
const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') return send(res, 204, {})
  if (req.method === 'GET' && req.url === '/health') {
    return send(res, 200, { ok: true, openai: Boolean(process.env.OPENAI_API_KEY), groq: Boolean(process.env.GROQ_API_KEY) })
  }
  if (req.method === 'POST' && req.url === '/v1/generate-question') {
    try {
      const body = await readBody(req)
      const messages = [
        { role: 'system', content: SYSTEM },
        { role: 'user', content: JSON.stringify({ objectiveId: body.objectiveId || 'obj-m1-structure-order', difficulty: body.difficulty || 2 }) },
      ]
      const result = await generateWithFallback(messages, { prefer: body.prefer || 'openai' })
      if (!result.ok) return send(res, 503, { ok: false, error: 'providers_failed', details: result.errors })
      const validated = parseAndValidateQuestion(result.content)
      if (!validated.ok) return send(res, 422, { ok: false, error: 'validation_failed', details: validated.errors })
      return send(res, 200, { ok: true, provider: result.provider, model: result.model, item: validated.item, usage: result.usage })
    } catch (e) {
      console.error('[ai-proxy]', e.message)
      return send(res, 500, { ok: false, error: 'server_error' })
    }
  }
  send(res, 404, { ok: false, error: 'not_found' })
})
server.listen(PORT, HOST, () => {
  console.log('[ai-proxy] listening http://' + HOST + ':' + PORT)
  console.log('[ai-proxy] keys:', { openai: Boolean(process.env.OPENAI_API_KEY), groq: Boolean(process.env.GROQ_API_KEY) })
})
