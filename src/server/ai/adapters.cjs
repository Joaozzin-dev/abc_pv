const OPENAI_URL = 'https://api.openai.com/v1/chat/completions'
const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions'

function stripSecrets(obj) {
  const s = JSON.stringify(obj)
  return s.replace(/sk-[a-zA-Z0-9_\-]+/g, '[REDACTED]').replace(/gsk_[a-zA-Z0-9]+/g, '[REDACTED]')
}

async function chatCompletions(url, apiKey, model, messages, { timeoutMs = 20000 } = {}) {
  if (!apiKey) {
    const err = new Error('API key ausente no ambiente do servidor')
    err.code = 'NO_KEY'
    throw err
  }
  const controller = new AbortController()
  const t = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + apiKey,
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.4,
        response_format: { type: 'json_object' },
      }),
      signal: controller.signal,
    })
    const text = await res.text()
    let data
    try {
      data = JSON.parse(text)
    } catch {
      data = { raw: text.slice(0, 500) }
    }
    if (!res.ok) {
      const err = new Error('provider_http_' + res.status)
      err.code = 'HTTP_' + res.status
      err.detail = stripSecrets(data)
      throw err
    }
    const content = data?.choices?.[0]?.message?.content
    if (!content) {
      const err = new Error('resposta vazia do provedor')
      err.code = 'EMPTY'
      throw err
    }
    return { content, usage: data.usage || null, model }
  } finally {
    clearTimeout(t)
  }
}

async function openaiGenerate({ messages, model }) {
  const key = process.env.OPENAI_API_KEY
  const m = model || process.env.OPENAI_MODEL || 'gpt-4o-mini'
  return chatCompletions(OPENAI_URL, key, m, messages)
}

async function groqGenerate({ messages, model }) {
  const key = process.env.GROQ_API_KEY
  const m = model || process.env.GROQ_MODEL || 'llama-3.1-8b-instant'
  return chatCompletions(GROQ_URL, key, m, messages)
}

async function generateWithFallback(messages, { prefer = 'openai' } = {}) {
  const order = prefer === 'groq' ? ['groq', 'openai'] : ['openai', 'groq']
  const errors = []
  for (const p of order) {
    try {
      if (p === 'openai') {
        const r = await openaiGenerate({ messages })
        return { ok: true, provider: 'openai', ...r }
      }
      const r = await groqGenerate({ messages })
      return { ok: true, provider: 'groq', ...r }
    } catch (e) {
      errors.push({ provider: p, code: e.code || 'ERR', message: e.message })
    }
  }
  return { ok: false, errors }
}

module.exports = { openaiGenerate, groqGenerate, generateWithFallback }
