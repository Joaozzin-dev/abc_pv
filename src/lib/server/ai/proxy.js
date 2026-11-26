
import http from 'http'
import { generateWithFallback } from './adapters.js'
import { parseAndValidateQuestion } from './validateGenerated.js'

const PORT = Number(process.env.AI_PROXY_PORT || 8787)
const HOST = process.env.AI_PROXY_HOST || '127.0.0.1'

const SYSTEM = `Você gera UMA questão de estrutura de programa em Portugol (AB.c Fase 1).
Responda SOMENTE JSON válido com campos:
id, objectiveId, conceptIds, difficulty (1-5), type (mc|order), characterId (tonho|catia|marcos|sarue),
title, prompt, options (se mc), correctId (se mc), lines e correctOrder (se order),
hints (array level 1-3 com text e reveals boolean), feedback { ok, wrong ou errors },
evidenceOnSuccess { claimedLevel: recognition|comprehension|application|transfer }.
objectiveId deve ser um de: obj-m1-structure-order, obj-m1-structure-roles, obj-m1-structure-diagnose, obj-m1-structure-apply, obj-m1-structure-transfer.
Contexto: Loja do Tonho. Sem variáveis, sem leia, sem C. Português do Brasil.`

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    req.on('data', (c) => chunks.push(c))
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'))
      } catch (e) {
        reject(e)
      }
    })
    req.on('error', reject)
  })
}

function send(res, status, obj) {
  const body = JSON.stringify(obj)
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS, GET',
    'Access-Control-Allow-Headers': 'Content-Type',
  })
  res.end(body)
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    return send(res, 204, {})
  }
  if (req.method === 'GET' && req.url === '/health') {
    return send(res, 200, {
      ok: true,
      openai: Boolean(process.env.OPENAI_API_KEY),
      groq: Boolean(process.env.GROQ_API_KEY),
    })
  }
  if (req.method === 'POST' && req.url === '/v1/generate-question') {
    try {
      const body = await readBody(req)
      const objectiveId = body.objectiveId || 'obj-m1-structure-order'
      const prefer = body.prefer || 'openai'
      const messages = [
        { role: 'system', content: SYSTEM },
        {
          role: 'user',
          content: JSON.stringify({
            objectiveId,
            difficulty: body.difficulty || 2,
            context: body.context || 'loja do Tonho',
          }),
        },
      ]
      const result = await generateWithFallback(messages, { prefer })
      if (!result.ok) {
        return send(res, 503, { ok: false, error: 'providers_failed', details: result.errors })
      }
      const validated = parseAndValidateQuestion(result.content)
      if (!validated.ok) {
        return send(res, 422, { ok: false, error: 'validation_failed', details: validated.errors })
      }
      return send(res, 200, {
        ok: true,
        provider: result.provider,
        model: result.model,
        item: validated.item,
        usage: result.usage,
      })
    } catch (e) {
      console.error('[ai-proxy]', e.code || '', e.message)
      return send(res, 500, { ok: false, error: 'server_error' })
    }
  }
  send(res, 404, { ok: false, error: 'not_found' })
})

server.listen(PORT, HOST, () => {
  console.log(`[ai-proxy] listening http://${HOST}:${PORT}`)
  console.log('[ai-proxy] keys configured:', {
    openai: Boolean(process.env.OPENAI_API_KEY),
    groq: Boolean(process.env.GROQ_API_KEY),
  })
})
