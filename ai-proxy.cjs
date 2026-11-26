const http = require("http");

const OPENAI_URL = "https://api.openai.com/v1/chat/completions";
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const PORT = Number(process.env.AI_PROXY_PORT || 8787);
const HOST = process.env.AI_PROXY_HOST || "127.0.0.1";

async function chat(url, key, model, messages) {
  if (!key) throw Object.assign(new Error("API key ausente"), { code: "NO_KEY" });
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + key },
    body: JSON.stringify({ model, messages, temperature: 0.4, response_format: { type: "json_object" } }),
  });
  const data = await res.json();
  if (!res.ok) throw Object.assign(new Error("http_" + res.status), { code: "HTTP" });
  const content = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
  if (!content) throw Object.assign(new Error("vazio"), { code: "EMPTY" });
  return { content, model, usage: data.usage || null };
}

async function generate(messages, prefer) {
  const order = prefer === "groq" ? ["groq", "openai"] : ["openai", "groq"];
  const errors = [];
  for (const p of order) {
    try {
      if (p === "openai") {
        const r = await chat(OPENAI_URL, process.env.OPENAI_API_KEY, process.env.OPENAI_MODEL || "gpt-4o-mini", messages);
        return { ok: true, provider: "openai", ...r };
      }
      const r = await chat(GROQ_URL, process.env.GROQ_API_KEY, process.env.GROQ_MODEL || "llama-3.1-8b-instant", messages);
      return { ok: true, provider: "groq", ...r };
    } catch (e) {
      errors.push({ provider: p, message: e.message });
    }
  }
  return { ok: false, errors };
}

function send(res, status, obj) {
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  });
  res.end(JSON.stringify(obj));
}

const SYSTEM = "Gere UMA questao JSON de estrutura Portugol (Fase1 AB.c). Campos: id, objectiveId, type (mc|order), characterId, prompt, options, correctId, hints, feedback, evidenceOnSuccess. objectiveId: obj-m1-structure-order|roles|diagnose|apply|transfer. PT-BR.";

http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") return send(res, 204, {});
  if (req.method === "GET" && req.url === "/health") {
    return send(res, 200, { ok: true, openai: !!process.env.OPENAI_API_KEY, groq: !!process.env.GROQ_API_KEY });
  }
  if (req.method === "POST" && req.url === "/v1/generate-question") {
    let body = "";
    for await (const chunk of req) body += chunk;
    let json = {};
    try { json = JSON.parse(body || "{}"); } catch (_) {}
    const messages = [
      { role: "system", content: SYSTEM },
      { role: "user", content: JSON.stringify({ objectiveId: json.objectiveId || "obj-m1-structure-order" }) },
    ];
    const result = await generate(messages, json.prefer || "openai");
    if (!result.ok) return send(res, 503, { ok: false, error: "providers_failed", details: result.errors });
    let item;
    try { item = JSON.parse(result.content); } catch (_) {
      return send(res, 422, { ok: false, error: "invalid_json" });
    }
    return send(res, 200, { ok: true, provider: result.provider, item, usage: result.usage });
  }
  send(res, 404, { ok: false });
}).listen(PORT, HOST, () => {
  console.log("[ai-proxy] http://" + HOST + ":" + PORT);
  console.log("[ai-proxy] openai=", !!process.env.OPENAI_API_KEY, "groq=", !!process.env.GROQ_API_KEY);
});
