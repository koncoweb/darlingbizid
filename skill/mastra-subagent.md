---
name: mastra-subagent
description: Panduan membangun sistem multi-agent dengan subagent/supervisor di Mastra (Open Source). Mencakup delegasi, delegation hooks, message filtering, memory isolation, tool approval propagation, cancellation, task completion scoring (rubric), dan background subagent. Gunakan saat satu agent perlu mendelegasikan tugas ke agent spesialis.
version: 1.0.0
license: MIT
---

# Mastra Subagent — Skill

Panduan membangun **subagent / supervisor (multi-agent)** di Mastra. Sumber: https://mastra.ai/docs/subagents

> **Added in:** `@mastra/core@1.8.0`

## Konsep

Subagent adalah agent spesialis yang didelegasikan tugas oleh agent lain (parent/supervisor). Parent memakai `instructions`-nya + `description` tiap subagent untuk memutuskan kapan & bagaimana mendelegasikan.

**Kapan pakai:** tugas butuh beberapa keahlian berbeda yang bekerja sama — riset+writing, multi-step dengan expertise beda, kontrol delegasi granular.

## Quickstart

```typescript
import { Agent } from '@mastra/core/agent'
import { Memory } from '@mastra/memory'
import { LibSQLStore } from '@mastra/libsql'

const researchAgent = new Agent({
  id: 'research-agent',
  description: 'Gathers factual information and returns bullet-point summaries.',
  model: 'openai/gpt-5-mini',
})

const writingAgent = new Agent({
  id: 'writing-agent',
  description: 'Transforms research into well-structured articles.',
  model: 'openai/gpt-5-mini',
})

const parentAgent = new Agent({
  id: 'parent-agent',
  instructions: `You coordinate research and writing. Delegate to research-agent for facts, then writing-agent for content.`,
  model: 'openai/gpt-5.6-sol',
  agents: { researchAgent, writingAgent },
  memory: new Memory({ storage: new LibSQLStore({ id: 'storage', url: 'file:mastra.db' }) }),
})

const stream = await parentAgent.stream('Research AI in education and write an article', { maxSteps: 10 })
```

> **Kunci:** beri `description` jelas pada tiap subagent — parent memakainya untuk keputusan delegasi.

### Routing Agent (Supervisor + Workflows)

Supervisor bisa sekaligus mendelegasikan ke **subagent** (`agents`) dan **workflow** (`workflows`). Workflow terdaftar jadi tool `workflow-<key>`:

```typescript
export const routingAgent = new Agent({
  id: 'routing-agent',
  instructions: `Route query ke agent/workflow yang tepat.
  Available agents: weatherAgent, ghibliAgent
  Available workflows: activitiesWorkflow`,
  model: 'mastra/openai/gpt-5-mini',
  agents: { weatherAgent, ghibliAgent },
  workflows: { activitiesWorkflow },
  tools: { weatherTool, ghibliFilms },
})
```

### Delegasi Eksplisit via Tool (handoff terlihat di UI)

Alternatif dari `agents` map: buat tool yang memanggil agent lain langsung, agar handoff eksplisit & output-nya tampil sebagai tool result.

```typescript
const delegateResearch = createTool({
  id: 'delegate_research',
  description: 'Hand topic to Research Agent',
  inputSchema: z.object({ topic: z.string() }),
  outputSchema: z.object({ agent: z.string(), findings: z.string() }),
  execute: async ({ topic }) => ({
    agent: 'Research Agent',
    findings: await runAgent(researchSubAgent, topic),
  }),
})

async function runAgent(agent: Agent, prompt: string): Promise<string> {
  const res = await agent.generate(prompt)
  return typeof res?.text === 'string' ? res.text : String(res?.text ?? '')
}
```

> Pola ini berguna saat ingin kontrol penuh atas prompt/format handoff, alih-alih delegasi otomatis lewat `agents` map.

## Delegation Hooks

Konfigurasi di `delegation` option (di `defaultOptions` atau per-call).

### `onDelegationStart` — intercept/modifikasi/tolak delegasi

```typescript
delegation: {
  onDelegationStart: async context => {
    if (context.primitiveId === 'research-agent') {
      return { proceed: true, modifiedPrompt: `${context.prompt}\n\nFocus on 2024-2025 data.`, modifiedMaxSteps: 5 }
    }
    if (context.iteration > 8) {
      return { proceed: false, rejectionReason: 'Max iterations reached.' }
    }
    return { proceed: true }
  },
}
```

Return value: `proceed: true` (default) / `proceed: false` + `rejectionReason` / `modifiedPrompt` / `modifiedMaxSteps`.

Context: `primitiveId`, `prompt`, `iteration`, `requestContext`.

> Set request context di boundary: `context.requestContext.set('audience', 'technical')` — nilai shallow-copy dari parent, dipakai subagent di tools/dynamic config.

### `onDelegationComplete` — inspeksi hasil / stop

```typescript
delegation: {
  onDelegationComplete: async context => {
    if (context.error) {
      context.bail()  // stop loop parent
      return { feedback: `Delegation failed: ${context.error}` }
    }
  },
}
```

Return: `context.bail()` (stop), `{ feedback }` (tersimpan ke memory parent), `{ resultText }` (ganti teks hasil yang dilihat parent, segera).

### Hook Error Strategy

Default: hook yang throw → delegasi lanjut (proceed original / fallback unfiltered / keep original result). Set `hookErrorStrategy: 'throw'` untuk gagalkan delegasi. Semua hook error tercatat di `requestContext` key `__mastra_delegationHookErrors`.

## Message Filtering

Kontrol pesan apa yang dibagikan ke subagent (hapus data sensitif / batasi konteks):

```typescript
delegation: {
  messageFilter: ({ messages, primitiveId, prompt }) => {
    return messages
      .filter(m => !String(m.content).includes('confidential'))
      .slice(-10)
  },
}
```

## Subagent Result Context

Default: parent hanya menerima teks respons subagent (bukan nested tool calls/metadata). Untuk menyertakan full result ke konteks model:

```typescript
delegation: { includeSubAgentToolResultsInModelContext: true }
```

## Iteration Monitoring (`onIterationComplete`)

```typescript
onIterationComplete: async context => {
  if (!context.text.includes('recommendations')) {
    return { continue: true, feedback: 'Please include specific recommendations.' }
  }
  if (context.text.length > 1000 && context.finishReason === 'stop') {
    return { continue: false }
  }
  return { continue: true }
}
```

## Memory Isolation

Subagent menerima konteks penuh untuk keputusan, tapi **hanya prompt delegasi + responsnya** yang tersimpan ke memory subagent. Setiap delegasi pakai thread ID unik.

- Resource ID subagent = `{parentResourceId}-{agentName}` (stabil lintas delegasi).
- Detail: lihat skill `mastra-memory`.

## Tool Approval Propagation

Approval tool (`requireApproval: true`) atau `suspend()` di subagent → muncul di stream parent sebagai chunk `tool-call-approval`.

## Cancellation

`abortSignal` di parent diteruskan ke subagent; `AbortController.abort()` membatalkan subagent in-flight.

```typescript
const controller = new AbortController()
const stream = await parentAgent.stream('...', { abortSignal: controller.signal })
controller.abort()
```

## Task Completion Scoring

Validasi output setelah tiap iterasi; bila gagal, parent lanjut iterasi dengan feedback.

```typescript
import { createRubricScorer } from '@mastra/evals/scorers/prebuilt'

const rubricScorer = createRubricScorer({
  model: 'openai/gpt-5-mini',
  criteria: [
    { description: 'The response includes an analysis section' },
    { description: 'The response includes concrete recommendations' },
  ],
})

const stream = await parentAgent.stream('Research AI in education', {
  maxSteps: 10,
  isTaskComplete: { scorers: [rubricScorer], strategy: 'all' },
})
```

Custom scorer via `createScorer({ ... }).generateScore(...)` (return 0/1). Rubric scorer = LLM-as-judge.

## Background Subagents

Delegasi subagent = tool call → bisa jadi background task (tidak block respons parent). Pakai `streamUntilIdle()`.

```typescript
const parentAgent = new Agent({
  agents: { researchAgent, writingAgent },
  backgroundTasks: {
    tools: {
      researchAgent: { enabled: true, timeoutMs: 900_000 },
      writingAgent: { enabled: true, timeoutMs: 900_000 },
    },
  },
})

const stream = await parentAgent.streamUntilIdle('Research and write an article', {
  memory: { thread: 't1', resource: 'u1' },
})
```

> `backgroundTasks.tools` juga bisa disingkat `tools: 'all'` (semua subagent jadi background) atau `tools: ['researchAgent']` (daftar nama).

## Writing Effective Instructions

- Parent `instructions`: sebut resource tersedia + strategi delegasi + kriteria sukses.
- Tiap subagent `description`: jelaskan tujuan + format return + kapan dipakai.

## Catatan Open Source

- Subagent/supervisor murni `@mastra/core` (Open Source). Storage `@mastra/libsql`.
- Subagent versioning (editor) = fitur cloud/editor; hindari kecuali diminta. Delegasi dasar tidak butuh platform.

## Referensi

- Overview: https://mastra.ai/docs/subagents
- Background tasks: https://mastra.ai/docs/harness/background-tasks
- Memory multi-agent: https://mastra.ai/docs/memory/overview
- Rubric scorer: https://mastra.ai/reference/evals/rubric
- Multi-agent concepts: https://mastra.ai/docs/guides/multi-agent-systems
