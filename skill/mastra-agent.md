---
name: mastra-agent
description: Panduan membuat, mendaftarkan, dan menggunakan Agent di Mastra (Open Source). Mencakup constructor Agent, format model router, generate/stream, subagent, multi-agent, dan kapan memakai agent vs workflow. Gunakan saat membuat atau mengedit definisi agent.
version: 1.0.0
license: MIT
---

# Mastra Agent — Skill

Panduan membuat agent di **Mastra**. Sumber: https://mastra.ai/docs/agents/overview

## Konsep

Agent menggunakan LLM + tools untuk menyelesaikan tugas **open-ended** (langkah tidak diketahui di awal). Agent memutuskan sendiri tool mana yang dipanggil, berapa kali loop, dan kapan berhenti.

> **Agent vs Workflow:** pakai **Agent** untuk tugas terbuka; pakai **Workflow** untuk proses multi-langkah yang sudah ditentukan alurnya.

## Membuat Agent

Instansiasi `Agent` dari `@mastra/core/agent` dengan properti wajib `id`, `name`, `instructions`, `model`.

```typescript
import { Agent } from '@mastra/core/agent'

export const testAgent = new Agent({
  id: 'test-agent',
  name: 'Test Agent',
  instructions: 'You are a helpful assistant.',
  model: 'openai/gpt-5.6-sol',
})
```

- `instructions` — system prompt; menentukan perilaku, persona, dan keahlian.
- `model` — string format `provider/model` (model router). **Jangan** impor objek provider.

### Model Router Format

| Provider | Contoh | Env var |
|---|---|---|
| OpenAI | `openai/gpt-5.6-sol`, `openai/gpt-5-mini` | `OPENAI_API_KEY` |
| Anthropic | `anthropic/claude-sonnet-4-6`, `claude-opus-4-7`, `claude-haiku-4-5` | `ANTHROPIC_API_KEY` |
| Google | `google/gemini-2.5-flash` | `GOOGLE_API_KEY` |
| OpenRouter | `openrouter/<model>:free` | `OPENROUTER_API_KEY` |

Mastra otomatis mencari API key dari environment berdasarkan provider. Daftar lengkap: https://mastra.ai/models

### Model Gateway & Reasoning

Prefix `mastra/` merutekan lewat Mastra gateway (observability); tanpa prefix = akses provider langsung.

```typescript
model: 'openai/gpt-5-mini'          // provider langsung
model: 'mastra/openai/gpt-5-mini'   // lewat gateway (observability)
model: 'mastra/openai/o4-mini'      // model reasoning
```

> Untuk self-host/Open Source, prefix `mastra/` **tidak wajib** — pakai `provider/model` langsung.

### defaultOptions (maxSteps & reasoning providerOptions)

```typescript
const agent = new Agent({
  id: 'planner',
  name: 'Planner',
  instructions: '...',
  model: 'mastra/openai/o4-mini',
  defaultOptions: {
    maxSteps: 20,                    // batasi loop tool agar tak infinite
    providerOptions: {
      openai: { reasoningEffort: 'medium', reasoningSummary: 'detailed' },
    },
  },
})
```

- `reasoningEffort`: `'low' | 'medium' | 'high'`; `reasoningSummary`: `'concise' | 'detailed'`.
- `maxSteps` penting untuk agent dengan tool — cegah loop tak berujung.

## Mendaftarkan Agent

Daftarkan di Mastra instance (`src/mastra/index.ts`) agar bisa dipakai di seluruh aplikasi:

```typescript
import { Mastra } from '@mastra/core'
import { testAgent } from './agents/test-agent'

export const mastra = new Mastra({
  agents: { testAgent },
})
```

Setelah terdaftar, agent bisa dipanggil dari workflow, tool, agent lain, dan punya akses ke resource bersama (memory, logging, observability).

> **Gunakan `mastra.getAgentById()`** saat mereferensikan agent dari instance Mastra, agar agent mendapat akses storage/logging/registry bersama. Agent yang diimpor langsung tetap bisa dipakai dengan konfigurasi lokalnya, tapi tanpa akses resource bersama.

## Menggunakan Agent

### `.generate()` — respons penuh

```typescript
const agent = mastra.getAgentById('test-agent')
const response = await agent.generate('Help me organize my day')
console.log(response.text)
```

Mengembalikan `text`, `toolCalls`, `toolResults`, `steps`, dan `usage`.

### `.stream()` — token real-time

```typescript
const agent = mastra.getAgentById('test-agent')
const stream = await agent.stream('Help me organize my day')

for await (const chunk of stream.textStream) {
  process.stdout.write(chunk)
}
```

Mengekspos `textStream` untuk output inkremental, plus promise `toolCalls`/`toolResults`/`steps`/`usage` yang resolve saat stream selesai.

## Menambah Tool

```typescript
import { Agent } from '@mastra/core/agent'
import { weatherTool } from '../tools/weather-tool.ts'

export const weatherAgent = new Agent({
  id: 'weather-agent',
  name: 'Weather Agent',
  instructions: `...Gunakan weatherTool untuk mengambil data cuaca.`,
  model: 'openai/gpt-5.6-sol',
  tools: { weatherTool },
})
```

> Tool **wajib** `createTool()` — objek biasa gagal diam-diam. Detail lihat skill `mastra-general`.

## Subagent & Multi-Agent

Multi-agent = memecah tugas besar jadi beberapa agent fokus, dengan koordinator yang menggabungkan hasil.

```typescript
const writer = new Agent({
  id: 'writer',
  name: 'Writer',
  description: 'Drafts and edits written content',   // penting agar supervisor tahu kapan delegasi
  instructions: 'You are a skilled writer.',
  model: 'openai/gpt-5.6-sol',
})

export const supervisor = new Agent({
  id: 'supervisor',
  name: 'Supervisor',
  instructions: 'Coordinate the writer to produce content.',
  model: 'openai/gpt-5.6-sol',
  agents: { writer },   // subagent → jadi tool `agent-writer`
})
```

Subagent dikonversi jadi tool `agent-<key>`. Beri `description` pada tiap subagent.

## Expand Agent (Panduan Lanjut)

| Tujuan | Mulai dari |
|---|---|
| Beri tool | https://mastra.ai/docs/agents/tools |
| Ingat konteks lintas percakapan | https://mastra.ai/docs/memory/overview |
| Output terstruktur (typed) | https://mastra.ai/docs/agents/structured-output |
| Human-in-the-loop | https://mastra.ai/docs/agents/human-in-the-loop |
| Multi-agent | https://mastra.ai/docs/subagents |
| Processor (intercept/transform pesan) | https://mastra.ai/docs/agents/processors |
| Guardrails (keamanan) | https://mastra.ai/docs/agents/guardrails |

## Catatan Open Source

- `Agent` class adalah bagian dari `@mastra/core` (Open Source).
- Studio lokal untuk uji interaktif: `npm run dev` → `http://localhost:4111`.
- Hindari Agent Builder / Mastra Platform cloud kecuali diminta eksplisit — definisikan agent di TypeScript.

## Referensi

- Overview: https://mastra.ai/docs/agents/overview
- Agent reference: https://mastra.ai/reference/agents/agent
- `generate()`: https://mastra.ai/reference/agents/generate
- `MastraModelOutput` (stream): https://mastra.ai/reference/streaming/agents/MastraModelOutput
