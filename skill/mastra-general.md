---
name: mastra-general
description: Panduan komprehensif mengembangkan aplikasi dengan framework Mastra (TypeScript, Open Source). Mencakup agent, tools, structured output, guardrails/processors, code mode, memory, workflows, server/API routes, integrasi AI SDK UI, serta strategi verifikasi docs dan troubleshooting. Fokus Open Source — hindari lock-in ke Mastra Platform/cloud.
version: 1.1.0
license: MIT
---

# Mastra General — Skill

Panduan kerja untuk AI agent yang mengembangkan aplikasi berbasis **Mastra** (framework AI/agent TypeScript). Berisi pola yang benar, gotcha, strategi verifikasi, dan referensi cepat. Sumber: https://mastra.ai/docs + https://github.com/mastra-ai/skills

## Skill Terkait

- [`mastra-agent`](mastra-agent.md) — panduan khusus membuat/mendaftarkan/menggunakan **Agent** (constructor, model router, generate/stream, subagent, multi-agent). Baca ini saat mengerjakan definisi agent.
- [`mastra-workflow`](mastra-workflow.md) — panduan khusus membangun **Workflow** (createStep, createWorkflow, control flow, state, start/stream/resume). Baca ini saat mengerjakan proses multi-langkah terstruktur.
- [`mastra-harness`](mastra-harness.md) — panduan khusus **AgentController** (harness) untuk aplikasi agent kolaboratif: Session, mode, tool approval, subagent, channels. Baca ini saat membangun sesi interaktif multi-mode.
- [`mastra-memory`](mastra-memory.md) — panduan khusus **Memory**: message history, Observational Memory, working memory, semantic recall, multi-user threads, scoping multi-agent. Baca ini saat membangun percakapan multi-turn yang perlu konteks lintas sesi.
- [`mastra-subagent`](mastra-subagent.md) — panduan khusus **Subagent/Supervisor** (multi-agent): delegasi, delegation hooks, message filtering, memory isolation, tool approval propagation, task completion scoring, background subagent. Baca ini saat membangun sistem multi-agent.
- [`mastra-skills`](mastra-skills.md) — panduan khusus **Agent Skills** (instruksi reusable): createSkill, inline/filesystem/dynamic skills, merging workspace skills, akses programatik. Baca ini saat mengajarkan agent tugas spesifik lewat instruksi reusable.
- [`mastra-sandbox`](mastra-sandbox.md) — panduan khusus **Sandbox, Filesystem & Code Mode** untuk agent yang **meng-generate/menjalankan kode**: LocalSandbox (native isolation), file tools (read/write/edit/grep), execute_command, createCodeMode, transport in-process, resolver per user/thread, background process, lifecycle/persistence. Baca ini saat agent perlu menulis, menjalankan, atau menguji kode secara aman.
- [`mastra-browser`](mastra-browser.md) — panduan khusus **Browser automation**: AgentBrowser (Playwright lokal), BrowserViewer (CLI lokal), screencast, recording, CDP URL. Baca ini saat agent perlu menavigasi web, isi form, atau ekstrak data — utamakan browser lokal daripada cloud.
- [`mastra-connections`](mastra-connections.md) — panduan khusus **Connections** ke sistem eksternal: MCP (MCPClient/MCPServer), A2A (A2AAgent + MastraClient), ACP (AcpAgent/createACPTool), SDK agents (Claude/Cursor/OpenAI). Baca ini saat agent perlu mendelegasikan kerja ke runtime lain atau memakai tool eksternal.
- [`mastra-storage`](mastra-storage.md) — panduan khusus **Storage/persistence**: libSQL/PostgreSQL/MongoDB, domain storage (memory/workflows/observability), instance vs agent-level, composite storage, retention/prune. Baca ini saat agent/memory perlu state yang bertahan lintas restart.

## ⚠️ Jangan Percaya Internal Knowledge

Mastra berevolusi sangat cepat. API yang kamu "ingat" dari training data kemungkinan besar **sudah usang/salah**. Jangan pernah mengandalkan ingatan — **selalu verifikasi ke dokumentasi saat ini** sebelum menulis kode.

Tanda-tanda pengetahuan usang:
- `Property X does not exist on type Y`
- `Cannot find module`
- Type mismatch / constructor parameter error

### Prioritas Verifikasi Docs

1. **Embedded docs dulu** (jika package terinstall) — sumber paling akurat, cocok dengan versi terpasang:
   ```bash
   ls node_modules/@mastra/                 # cek package terpasang
   ls node_modules/@mastra/core/dist/docs/  # daftar topic docs
   cat node_modules/@mastra/core/dist/docs/SKILL.md
   cat node_modules/@mastra/core/dist/docs/assets/SOURCE_MAP.json
   ```
2. **Source code kedua** — baca `.d.ts` / source di `node_modules` bila docs kurang jelas.
3. **Remote docs ketiga** (bila package belum terinstall) — `https://mastra.ai/llms.txt` untuk index halaman.

> **Model:** jangan tebak nama model. Verifikasi via provider registry / embedded docs. Format selalu `provider/model`.

## Open Source First — Hindari Lock-in ke Mastra Platform

**Penting:** Sebisa mungkin pakai Mastra **Open Source** (self-host, di mesin sendiri). Mastra Platform adalah **produk cloud berbayar/terkelola** — jangan jadikan default. Gunakan hanya bila user eksplisit memintanya.

| Fitur | Open Source (pilih ini) | Cloud (hindari default) |
|---|---|---|
| Server dev | `mastra dev` → `http://localhost:4111` | — |
| Studio | Studio lokal di `localhost:4111` (bagian dari server dev) | Mastra Cloud Studio |
| Storage | `@mastra/libsql` (SQLite), `@mastra/pg` (Postgres self-host) | Managed storage cloud |
| Observability | `PinoLogger`, console exporter, OpenTelemetry | Trace Intelligence (private beta platform) |
| Sandbox | `LocalSandbox`, `IsolatedVmCodeModeTransport` (in-process) | E2B / remote sandbox |
| Model | OpenRouter, OpenAI, Anthropic, Google, Ollama (self-host) | Mastra model gateway |
| Deploy | Node server, Docker, `mastra build` → `node dist` | Mastra Platform deploy |

**Aturan praktis:**
1. Storage lokal: `@mastra/libsql` (file SQLite) atau Postgres via Docker — tanpa akun cloud.
2. Observasi: `PinoLogger` + console exporter untuk dev; OpenTelemetry untuk self-host.
3. Sandbox kode: `LocalSandbox` (dev) atau `IsolatedVmCodeModeTransport` (isolasi in-process, tanpa proses eksternal).
4. CLI `mastra api` bisa menyasar **server lokal** (`--url http://localhost:4111`), bukan hanya platform cloud.
5. Jangan pernah menyuruh user membuat akun/platform Mastra kecuali diminta eksplisit.

## Prinsip Inti (Wajib Diingat)

1. **Model sebagai string** — `provider/model` (misal `openai/gpt-5.6-sol`, `openrouter/cohere/north-mini-code:free`). Jangan impor/pass objek provider.
2. **Tool wajib `createTool()`** — objek biasa gagal diam-diam.
3. **`new Mastra({...})` ≠ server berjalan** — pakai `mastra dev` (bukan `tsx index.ts`).
4. **Path custom route jangan diawali `/api`** — dicadangkan Mastra.
5. **Impor lokal pakai ekstensi** — `.ts` (atau `.js` sesuai bundler).
6. **Versi konsisten** — `@mastra/core`, CLI `mastra`, `@mastra/ai-sdk`, dan `ai`/`@ai-sdk/react`.

## Setup Proyek Baru

```bash
npm install -D typescript @types/node mastra@latest
npm install @mastra/core@latest zod@latest
```

`package.json` → `{ "type": "module" }` dan script:
```json
{ "scripts": { "dev": "mastra dev", "build": "mastra build" } }
```

`tsconfig.json` (WAJIB — CommonJS akan gagal):
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ES2022",
    "moduleResolution": "bundler",
    "esModuleInterop": true,
    "strict": true,
    "skipLibCheck": true,
    "noEmit": true,
    "allowImportingTsExtensions": true,
    "outDir": "dist"
  },
  "include": ["src/**/*"]
}
```

Struktur standar:
```
src/mastra/
├── index.ts          # Mastra instance: daftar agent + route
├── agents/*.ts
└── tools/*.ts
```

## Agent

```typescript
import { Agent } from '@mastra/core/agent'

export const myAgent = new Agent({
  id: 'my-agent',           // unik, dipakai di URL / getAgentById
  name: 'My Agent',
  instructions: `System prompt / persona`,
  model: 'openai/gpt-5.6-sol',   // provider/model
  tools: { myTool },
  // opsional: agents (subagent), workflows, memory, inputProcessors, outputProcessors, errorProcessors
})
```

- `generate(prompt)` → hasil penuh (`text`, `toolCalls`, `toolResults`, `steps`, `usage`).
- `stream(prompt)` → `textStream` + `fullStream`.
- Subagent: `agents: { writer }` → jadi tool `agent-writer`; beri `description`.
- Workflow as tool: `workflows: { wf }` → tool `workflow-<key>`.

### Model Router Format — Provider Non-OpenAI

Mastra mendukung **7000+ model dari 199 provider** via satu interface. Cukup tulis model sebagai string `provider/model`; Mastra membaca env var yang sesuai dan merutekan request. **Tidak perlu import objek provider** — ini kunci agar tidak terkunci ke satu vendor.

> **Keadaan aplikasi ini:** memakai **OpenRouter** dengan model gratis (`openrouter/...:free`) + env var `OPENROUTER_API_KEY`. Lihat contoh OpenRouter di bawah.

| Provider | Format contoh | Env var |
|---|---|---|
| OpenAI | `openai/gpt-5.6-sol`, `openai/gpt-5-mini` | `OPENAI_API_KEY` |
| Anthropic | `anthropic/claude-sonnet-4-6`, `anthropic/claude-opus-4-7`, `anthropic/claude-haiku-4-5` | `ANTHROPIC_API_KEY` |
| Google | `google/gemini-2.5-flash`, `google/gemini-2.5-pro` | `GOOGLE_API_KEY` / `GOOGLE_GENERATIVE_AI_API_KEY` |
| xAI | `xai/grok-4.3` | `XAI_API_KEY` |
| Mistral | `mistral/mistral-large-latest` | `MISTRAL_API_KEY` |
| DeepSeek | `deepseek/deepseek-chat` | `DEEPSEEK_API_KEY` |
| Groq | `groq/llama-3.3-70b-versatile` | `GROQ_API_KEY` |
| Together AI | `togetherai/meta-llama/...` | `TOGETHER_API_KEY` |
| Fireworks | `fireworks-ai/...` | `FIREWORKS_API_KEY` |
| Hugging Face | `huggingface/...` | `HF_TOKEN` |
| Nvidia | `nvidia/nemotron-...` | `NVIDIA_API_KEY` |
| **OpenRouter** (gateway) | `openrouter/<provider>/<model>` | `OPENROUTER_API_KEY` |
| Ollama (self-host) | `ollama/<model>` | — (local) |
| LM Studio (self-host) | `lmstudio/<model>` + `url` | — (local) |

Daftar lengkap provider + env var: https://mastra.ai/models/environment-variables

### Contoh Provider Non-OpenAI (dari Mastra docs)

**Anthropic:**
```typescript
const agent = new Agent({ model: 'anthropic/claude-sonnet-4-6', /* ... */ })
```

**Google Gemini:**
```typescript
const agent = new Agent({ model: 'google/gemini-2.5-flash', /* ... */ })
```

**xAI:**
```typescript
const agent = new Agent({ model: 'xai/grok-4.3', /* ... */ })
```

**OpenRouter (gateway — seperti aplikasi ini):**
```typescript
const agent = new Agent({
  model: 'openrouter/anthropic/claude-haiku-4.5',
  // atau model gratis: 'openrouter/cohere/north-mini-code:free'
})
```

### Mix & Match Model

Pakai model berbeda untuk tugas berbeda, tanpa vendor lock-in:

```typescript
const documentProcessor = new Agent({ model: 'openai/gpt-5.6-sol' })      // murah, konteks besar
const reasoningAgent   = new Agent({ model: 'anthropic/claude-opus-4-7' }) // reasoning kuat
```

### Model Fallbacks (Wajib untuk Model Gratis)

OpenRouter `:free` sering rate-limited / overloaded. Fallback otomatis pindah ke provider lain saat error 429/500/timeout:

```typescript
const agent = new Agent({
  model: [
    { model: 'openrouter/cohere/north-mini-code:free', maxRetries: 2 },
    { model: 'openai/gpt-5-mini', maxRetries: 2 },
    { model: 'anthropic/claude-haiku-4-5', maxRetries: 2 },
  ],
})
```

> Tiap entry fallback bisa punya `modelSettings`, `providerOptions`, dan `headers` sendiri.

### Dynamic Model Selection

Model adalah string, bisa dipilih dinamis via request context:

```typescript
const agent = new Agent({
  model: ({ requestContext }) => {
    const provider = requestContext.get('provider-id')
    const model = requestContext.get('model-id')
    return `${provider}/${model}`
  },
})
```

### Model Lokal (Self-host, Open Source)

OpenAI-compatible endpoint (LMStudio, Ollama, vLLM):

```typescript
const agent = new Agent({
  model: {
    id: 'lmstudio/qwen/qwen3-30b-a3b-2507',
    url: 'http://localhost:1234/v1',
  },
})
```

- Remote = direct provider → `provider/model` (bare model name).
- Remote = gateway → `gateway/provider/model`.

### Model Gateway (Observability)

Prefix `mastra/` pada model string merutekan request lewat **Mastra gateway** untuk observability ekstra (tracing/platform). Tanpa prefix = akses provider langsung.

```typescript
model: 'openai/gpt-5-mini'          // provider langsung
model: 'mastra/openai/gpt-5-mini'   // lewat gateway (observability)
model: 'mastra/openai/o4-mini'      // model reasoning
```

> Untuk Open Source/self-host, prefix `mastra/` **tidak wajib** — pakai string `provider/model` langsung. Gateway relevan bila integrasi Mastra Platform/observability.

### Provider Options & Custom Headers

```typescript
// providerOptions (agent level, via defaultOptions)
const planner = new Agent({
  model: 'mastra/openai/o4-mini',   // reasoning model
  defaultOptions: {
    providerOptions: {
      openai: { reasoningEffort: 'medium', reasoningSummary: 'detailed' },
    },
  },
})

// reasoning options OpenAI: reasoningEffort 'low'|'medium'|'high', reasoningSummary 'concise'|'detailed'

// providerOptions di instructions (per-system-prompt)
const agent2 = new Agent({
  model: 'openai/gpt-5.6-sol',
  instructions: { role: 'system', content: '...', providerOptions: { openai: { reasoningEffort: 'low' } } },
})

// custom headers (org id, dll.)
const agent3 = new Agent({
  model: { id: 'openai/gpt-5.6-sol', apiKey: process.env.OPENAI_API_KEY, headers: { 'OpenAI-Organization': 'org-abc123' } },
})
```

> **AI SDK provider** juga bisa dipakai: `model: groq('gemma2-9b-it')` (import dari `@ai-sdk/groq`), tapi format string `provider/model` lebih disarankan.

## Tool

```typescript
import { createTool } from '@mastra/core/tools'
import { z } from 'zod'

export const myTool = createTool({
  id: 'my-tool',
  description: 'Jelas & fokus: kapan tool dipakai',
  inputSchema: z.object({ ... }),
  outputSchema: z.object({ ... }),
  execute: async (input, context) => {
    // input = validated inputSchema; context = { requestContext, tracingContext, abortSignal, ... }
    return { ... }  // sesuai outputSchema
  },
  toModelOutput: (output) => ({ type: 'content', value: [{ type: 'text', text: '...' }] }),
})
```

- Schema: Zod (recommended), Valibot, ArkType, atau JSON Schema.
- `toolName` di stream = **object key** di `tools`, bukan `id`.
- Control runtime: `agent.generate(prompt, { toolChoice: 'required', activeTools: ['x'] })`.

### Tool HITL (suspend/resume)

```typescript
export const approvalTool = createTool({
  id: 'approval-tool',
  description: 'Minta persetujuan user sebelum lanjut.',
  inputSchema: z.object({ message: z.string() }),
  suspendSchema: z.object({ message: z.string() }),
  resumeSchema: z.object({ approved: z.boolean() }),
  execute: async (inputData, context) => {
    if (!context?.agent?.resumeData) {
      return context?.agent?.suspend?.({ message: 'Approve?' })
    }
    return { approved: context.agent.resumeData.approved }
  },
})
```

- `suspendSchema`/`resumeSchema` = payload yang di-validate saat suspend/resume.
- Resume lewat `agent.resume({ runId, resumeData })` atau di UI (AI SDK: `addToolOutput` / resumeData).

### Tool Background

```typescript
createTool({
  id: 'long-job',
  background: { enabled: true, waitTimeoutMs: 60_000 },
  execute: async (input) => { /* kerja lama, tak block respons */ },
})
```

- `background.enabled` — jalankan tool tanpa block stream utama; hasil dikirim saat selesai.

### Progress Event (untuk UI)

```typescript
execute: async (inputData, context) => {
  await context?.writer?.custom({ type: 'data-tool-progress', data: { status: 'in-progress' } })
  // kerja...
  await context?.writer?.custom({ type: 'data-tool-progress', data: { status: 'done' } })
  return result
}
```

> Wajib `await`; detail render frontend lihat skill `mastra-ai-sdk`.

## Structured Output

```typescript
const res = await agent.generate('...', { structuredOutput: { schema: z.object({ ... }) } })
console.log(res.object)
```

- Model lemah structuring: tambah `structuredOutput.model` (2 call LLM).
- Tools + structured output tak didukung sebagian model → `jsonPromptInjection: 'auto'` atau `prepareStep`.
- `errorStrategy`: `'strict'`, `'warn'`, `'fallback'` (+ `fallbackValue`).

## Guardrails & Processors

```typescript
import { ModerationProcessor } from '@mastra/core/processors'
const agent = new Agent({
  inputProcessors: [ new ModerationProcessor({ model: 'openai/gpt-5-nano', strategy: 'block' }) ],
})
```

Built-in penting: `PromptInjectionDetector`, `ModerationProcessor`, `PIIDetector`, `SystemPromptScrubber`, `UnicodeNormalizer`, `LanguageDetector`, `BatchPartsProcessor`, `TokenLimiter`, `ResponseCache`, `ToolCallFilter`, `ToolSearchProcessor`, `CostGuardProcessor`, `ProviderHistoryCompat`.

- Strategi: `block`, `warn`, `detect`, `redact`, `rewrite`, `translate`.
- Custom processor implement interface `Processor` (`processInput`, `processInputStep`, `processLLMRequest`, `processLLMResponse`, `processOutputStream`, `processOutputStep`, `processOutputResult`, `processAPIError`).
- Blocked → `result.tripwire` (generate) / chunk `tripwire` (stream).

## Code Mode (Beta)

```typescript
import { createCodeMode } from '@mastra/core/tools'
import { LocalSandbox } from '@mastra/core/workspace'
const { tool, instructions } = createCodeMode({ tools, sandbox: new LocalSandbox() })
```

- `LocalSandbox` (host/dev) dan `IsolatedVmCodeModeTransport` (in-process, tanpa sandbox eksternal) = Open Source. `E2BSandbox` = remote/cloud.
- Detail lengkap (file tools, execute_command, mounts, transport, keamanan) → skill [`mastra-sandbox`](mastra-sandbox.md).

## Memory & Storage (Open Source)

- `memory: new Memory({ storage })` untuk riwayat percakapan. **Storage WAJIB** untuk memory persisten.
- Storage Open Source: `@mastra/libsql` (SQLite file), `@mastra/pg` (Postgres self-host via Docker).
- Multi-user: set `threadId` (percakapan) & `resourceId` (user) konsisten per request.
- Semantic recall butuh vector store + embedder.

```typescript
import { Memory } from '@mastra/memory'
import { LibSQLStore } from '@mastra/libsql'

const storage = new LibSQLStore({ url: 'file:./mastra.db' })
const agent = new Agent({ id: 'chat', memory: new Memory({ storage }) })
```

## Workflows

```typescript
import { createWorkflow, createStep } from '@mastra/core/workflows'
export const wf = createWorkflow({ id: 'wf', inputSchema, outputSchema })
  .then(stepA)
  .parallel([stepB, stepC])
  .commit()   // WAJIB
```

- Control flow: `.then()`, `.parallel()`, `.map()`, `.branch()`, `.dountil()`, `.dowhile()`, `.foreach()`, `.sleep()`.
- Suspend/resume: `suspend()` + `resumeData`; butuh storage.
- Step pakai `setState` untuk update state lintas step.

## Server & API Routes

`mastra.config.ts`:
```typescript
import { defineConfig } from '@mastra/core'
export default defineConfig({ server: { port: 4111, host: '0.0.0.0', cors: { origin: '*' } } })
```

Custom route (jangan `/api` prefix):
```typescript
import { chatRoute } from '@mastra/ai-sdk'
new Mastra({ server: { apiRoutes: [ chatRoute({ path: '/chat/:agentId' }) ] } })
```

- `chatRoute` / `workflowRoute` / `networkRoute` untuk streaming AI SDK.
- Framework-agnostic: `handleChatStream()` dll untuk route handler sendiri (Next.js/Express/Hono).

### Server Middleware

```typescript
new Mastra({
  server: {
    middleware: [errorLoggingMiddleware, authMiddleware],
  },
})
```

### Observability & Background Tasks (level instance)

```typescript
import { Observability } from '@mastra/core/observability'

new Mastra({
  agents: { /* ... */ },
  workflows: { /* ... */ },
  storage: getStorage(),
  backgroundTasks: { enabled: true },   // enable background tasks global
  observability: new Observability({
    configs: {
      default: {
        serviceName: 'mastra',
        exporters: [
          new MastraStorageExporter(),           // ke storage lokal
          // new MastraPlatformExporter(),        // cloud (hindari default)
        ],
        spanOutputProcessors: [new SensitiveDataFilter()],  // filter data sensitif
      },
    },
  }),
})
```

- Span otomatis dibuat untuk: workflow (parent), tiap step, agent call, dan tool call.
- Open Source: `MastraStorageExporter` (storage lokal) + `PinoLogger`. `MastraPlatformExporter`/Trace Intelligence = platform cloud, hindari default.

## Integrasi AI SDK UI

```typescript
import { useChat } from '@ai-sdk/react'
import { DefaultChatTransport } from 'ai'
const { messages, sendMessage } = useChat({
  transport: new DefaultChatTransport({ api: 'http://localhost:4111/chat/my-agent' }),
})
sendMessage({ text: 'Halo' })
```

- `@mastra/ai-sdk` default stream **v5** → pakai `ai@5` + `@ai-sdk/react@2`.
- Proxy Vite (`/chat` → 4111) untuk hindari CORS di dev.

## Troubleshooting (Common Errors)

| Gejala | Penyebab | Solusi |
|---|---|---|
| `Cannot find module` / `Cannot use import outside module` | CommonJS / tanpa `"type": "module"` | `tsconfig`: ES2022 + bundler; `package.json`: `"type": "module"` |
| `Property X does not exist on type Y` | API usang / versi tak cocok | Cek embedded docs + `npm list @mastra/core` |
| Agent tidak pakai tool | Tool tak terdaftar / tak di-pass | Daftarkan tool ke `Agent.tools` |
| Memory tidak persisten | Tanpa storage | Pakai `@mastra/libsql`/`@mastra/pg` + `threadId` konsisten |
| `Cannot read property 'then' of undefined` (workflow) | Lupa `.commit()` | Tambah `.commit()` |
| `Storage is required for Memory` | Memory tanpa storage | Pass `storage` saat buat Memory |
| `Tool validation failed` (ZodError) | Input tak cocok schema | Perbaiki `inputSchema` / input |
| API key not found | `.env` tak dimuat / nama salah | `import 'dotenv/config'` + cek nama var |
| Model not found | Format salah / model tak ada | Verifikasi `provider/model` via embedded docs |

### Debug Cepat

- Studio lokal: `npm run dev` → buka `http://localhost:4111` (uji interaktif).
- Verbose log: `new Mastra({ logger: new PinoLogger({ level: 'debug' }) })`.
- Cek versi: `npm list @mastra/core @mastra/memory`.
- Validasi TS: `npx tsc --showConfig`.

## Checklist Sebelum Selesai

1. Server hidup? Cek port (`Get-NetTCPConnection -LocalPort 4111 -State Listen`).
2. Versi konsisten? `npm ls mastra @mastra/core @mastra/ai-sdk`.
3. Path route tidak diawali `/api`?
4. `.env` punya API key provider yang benar?
5. Tool dibuat `createTool()`? Model format `provider/model`?
6. Frontend `ai` versi cocok (v5)?
7. Pakai storage Open Source (libsql/pg), bukan cloud, kecuali diminta?

## Referensi Cepat

- Docs index: https://mastra.ai/llms.txt
- Official skills: https://github.com/mastra-ai/skills
- Models: https://mastra.ai/models
- Agent: https://mastra.ai/docs/agents/overview
- Tools: https://mastra.ai/docs/agents/using-tools
- Structured output: https://mastra.ai/docs/agents/structured-output
- Guardrails: https://mastra.ai/docs/agents/guardrails
- Processors: https://mastra.ai/docs/agents/processors
- Code mode: https://mastra.ai/docs/agents/code-mode
- Memory: https://mastra.ai/docs/memory/overview
- Workflows: https://mastra.ai/docs/workflows/overview
- Storage (libsql/pg): https://mastra.ai/docs/storage
- AI SDK UI: https://mastra.ai/integrations/agentic-ui/ai-sdk-ui
