# AI Proxy (Fase 1)

Servidor mínimo que mantém OPENAI_API_KEY e GROQ_API_KEY **fora do app**.

## Configuração

```bash
export OPENAI_API_KEY=...   # só no shell/CI do servidor
export GROQ_API_KEY=...
node server/ai/proxy.js
```

Cliente Expo: `EXPO_PUBLIC_AI_PROXY_URL=http://127.0.0.1:8787` (apenas URL).

## Segurança

- Nunca coloque chaves no código React Native.
- Nunca use EXPO_PUBLIC_ para secrets.
- Se uma chave foi colada em chat ou commit, **revogue e gere outra**.

## Endpoints

- `GET /health`
- `POST /v1/generate-question` body: `{ objectiveId, difficulty?, prefer? }`
