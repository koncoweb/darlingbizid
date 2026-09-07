---
name: mastra-streaming
description: Panduan streaming teks di Mastra: format chunk (ChunkType), smoothStream (smoothing output), MastraModelOutput (stream + promise), Agent.stream / streamLegacy / streamUntilIdle, serta Workflow stream (Run.stream / observeStream / resumeStream / timeTravelStream). Baca ini saat membangun/memproses output streaming agent & workflow.
version: 1.0.0
license: MIT
---

# Mastra Streaming — Skill

Panduan **streaming** di Mastra. Sumber: https://mastra.ai/reference/streaming/... (ChunkType, smoothStream, agents/stream, agents/MastraModelOutput, agents/streamLegacy, agents/streamUntilIdle, workflows/stream, workflows/observeStream, workflows/resumeStream, workflows/timeTravelStream).

## Skill Terkait

- [`mastra-agent`](mastra-agent.md) — definisi Agent (pemilik `agent.stream()`).
- [`mastra-workflow`](mastra-workflow.md) — definisi Workflow (pemilik `run.stream()`, suspend/resume).
- [`mastra-ai-sdk`](mastra-ai-sdk.md) — konversi stream Mastra ke AI SDK UI.
- [`mastra-memory`](mastra-memory.md) — memory (dibutuhkan `streamUntilIdle`/`untilIdle`).

## ⚠️ Model V1 vs V2 (Penting)

| Model | Method | Catatan |
|---|---|---|
| **V2** | `agent.stream()` | API standar sekarang |
| **V1** | `agent.streamLegacy()` | Deprecated, hanya untuk model V1 |

Framework **auto-deteksi** versi model dan melempar error bila salah method. Default semua model baru = V2 → pakai `.stream()`.

## 1. ChunkType — Format Chunk Stream

Semua chunk punya properti dasar: `type` (string identifier), `runId` (ID run), `from` (`'AGENT' | 'USER' | 'SYSTEM' | 'WORKFLOW'`).

| Kategori | `type` | Keterangan |
|---|---|---|
| **Text** | `text-start` / `text-delta` / `text-end` | Awal / delta teks / akhir teks (`payload.text` pada delta) |
| **Reasoning** | `reasoning-start` / `reasoning-delta` / `reasoning-end` / `reasoning-signature` | Alur reasoning model berpikir |
| **Tool** | `tool-call` / `tool-result` / `tool-call-input-streaming-start` / `tool-call-delta` / `tool-call-input-streaming-end` / `tool-error` | Pemanggilan & hasil tool |
| **File/Source** | `source` / `file` / `reasoning-file` | Sumber & data file |
| **Control** | `start` / `step-start` / `step-finish` / `raw` / `finish` / `error` / `abort` / `custom` | Kontrol siklus stream |
| **Object/Output** | `object` / `tool-output` / `step-output` | Structured output & output nested |
| **Background task** | `background-task-started` / `-running` / `-progress` / `-output` / `-completed` / `-failed` / `-suspended` / `-resumed` / `-cancelled` | Emit saat tool dispatch sebagai background task + `streamUntilIdle()` |
| **Metadata** | `response-metadata` / `watch` / `goal` / `tripwire` | Metadata provider, observability, evaluasi goal, blokir konten |

Pola konsumsi umum:

```typescript
const stream = await agent.stream('Hello')

for await (const chunk of stream.fullStream) {
  switch (chunk.type) {
    case 'text-delta':
      console.log(chunk.payload.text)
      break
    case 'tool-call':
      console.log('Calling:', chunk.payload.toolName)
      break
    case 'tool-result':
      console.log('Result:', chunk.payload.result)
      break
    case 'finish':
      console.log('Reason:', chunk.payload.stepResult.reason)   // 'error' = run gagal
      console.log('Usage:', chunk.payload.output.usage)
      break
    case 'error':
      console.error(chunk.payload.error)
      break
  }
}
```

- `finish.payload.stepResult.rawReason` = finish reason asli provider; `reason` = reason ternormalisasi.
- Chunk `raw` hanya muncul bila `includeRawChunks` diaktifkan (tidak semua provider).

## 2. smoothStream() — Haluskan Output Teks

`TransformStream` eksperimental yang **buffer** delta text/reasoning lalu emit dalam chunk konsisten — membuat respons tampil lebih stabil saat model emit delta tidak rata. Chunk non-teks lolos tanpa perubahan; konten ter-buffer di-flush sebelum chunk tool/control/finish.

```typescript
import { smoothStream } from '@mastra/core/stream'   // TransformStream, untuk pipeThrough()

const result = await agent.stream('Explain how rainbows form')

const stream = result.fullStream.pipeThrough(
  smoothStream({ delayInMs: 20, chunking: 'word' }),
)

for await (const chunk of stream) {
  if (chunk.type === 'text-delta') process.stdout.write(chunk.payload.text)
}
```

- Hanya mengubah stream yang di-pipe. Promise & callback pada `MastraModelOutput` asli (`result.text`, `onChunk`) tetap pakai timing asli.
- Import dari `@mastra/ai-sdk` mengembalikan **factory reusable** (fresh `TransformStream` tiap request) — untuk route AI SDK. Import `@mastra/core/stream` mengembalikan `TransformStream` langsung untuk `pipeThrough()`.

```typescript
import { handleChatStream, smoothStream } from '@mastra/ai-sdk'
// lewat experimentalTransform ke handleChatStream:
const stream = await handleChatStream({
  mastra, agentId: 'weatherAgent', params,
  experimentalTransform: smoothStream({ delayInMs: 20, chunking: 'word' }),
})
// atau langsung ke agent.stream():
const result = await agent.stream('...', {
  experimentalTransform: smoothStream({ delayInMs: 20 }),
})
```

**Opsi:**

| Opsi | Nilai | Keterangan |
|---|---|---|
| `delayInMs` | `number \| null` | Delay setelah tiap chunk; `null` = matikan delay |
| `chunking` | `'word' \| 'line' \| RegExp \| Intl.Segmenter \| SmoothStreamChunkDetector` | Cara membagi buffer jadi chunk |

`chunking`:
- `'word'` — kata utuh + trailing whitespace.
- `'line'` — per baris (newline).
- `RegExp` — melalui match pertama, mis. `/[^,]*,\s*/`.
- `Intl.Segmenter` — segmentasi locale-aware (bahasa tanpa spasi), mis. `new Intl.Segmenter('ja', { granularity: 'word' })`.
- `SmoothStreamChunkDetector` — fungsi `(buffer) => prefix | null`; return non-empty prefix untuk emit, `null`/`undefined` untuk menunggu lebih banyak. Nilai balik **harus prefix dari buffer**.

## 3. MastraModelOutput — Objek Hasil Stream

Dikembalikan oleh `agent.stream()`. Akses real-time (streaming) + promise-based (final).

### Properti streaming

| Properti | Tipe | Isi |
|---|---|---|
| `fullStream` | `ReadableStream<ChunkType<OUTPUT>>` | Semua chunk (teks, tool, reasoning, metadata, control) |
| `textStream` | `ReadableStream<string>` | Hanya delta teks |
| `objectStream` | `ReadableStream<Partial<OUTPUT>>` | Update parsial objek structured output |
| `elementStream` | `ReadableStream<T>` | Elemen array individual (bila output schema berupa array) |

### Properti promise (final)

| Properti | Tipe | Isi |
|---|---|---|
| `text` | `Promise<string>` | Teks lengkap |
| `object` | `Promise<OUTPUT>` | Objek structured output tervalidasi (reject bila gagal) |
| `reasoning` | `Promise<string>` | Reasoning lengkap (`''` bila model tanpa reasoning) |
| `reasoningText` | `Promise<string \| undefined>` | Alternatif reasoning (`undefined` bila tak didukung) |
| `toolCalls` | `Promise<ToolCallChunk[]>` | Semua chunk tool-call |
| `toolResults` | `Promise<ToolResultChunk[]>` | Semua chunk tool-result |
| `usage` | `Promise<LanguageModelUsage>` | `inputTokens` / `outputTokens` / `totalTokens` / `reasoningTokens` / `cachedInputTokens` |
| `finishReason` | `Promise<string \| undefined>` | `'stop'` / `'length'` / `'tool_calls'` / `'content_filter'` |
| `response` | `Promise<Response>` | Metadata & message provider (`.uiMessages` = pesan format UI + metadata output processor) |
| `error` | `string \| Error \| { message; stack } \| undefined` | Error bila stream gagal |

### Metode

- `getFullOutput()` → `Promise<FullOutput>`: semua hasil sekaligus (`text`, `object`, `toolCalls`, `toolResults`, `usage`, `reasoning`, `finishReason`, `response`).
- `consumeStream({ onError })` → konsumsi stream tanpa proses chunk (hanya butuh hasil promise, atau lepas backpressure).

```typescript
const stream = await agent.stream('Analyze this data')
const output = await stream.getFullOutput()
console.log({ text: output.text, usage: output.usage, finishReason: output.finishReason })
```

## 4. Agent.stream() — Streaming (V2)

```typescript
const stream = await agent.stream('message for agent')
for await (const text of stream.textStream) process.stdout.write(text)
const fullText = await stream.text
```

**Params:** `messages` (`string | string[] | CoreMessage[] | AiMessageType[] | UIMessageWithMetadata[]`) + `options` (`AgentExecutionOptions`).

Opsi penting (sebagian; daftar lengkap lihat reference):

| Opsi | Keterangan |
|---|---|
| `maxSteps` | Maks. step eksekusi |
| `modelSettings` | `temperature`, `maxOutputTokens`, `topP`, `topK`, `presencePenalty`, `frequencyPenalty`, `stopSequences`, `maxRetries`, `timeout` |
| `modelSettings.timeout` | `{ totalMs, stepMs }` — budget total run vs per-call. Exceed → `MastraTimeoutError` (`timeoutType: 'total'\|'step'`). `totalMs` menghentikan run tanpa fallback; `stepMs` maju ke model fallback berikutnya |
| `structuredOutput` | `{ schema, model?, errorStrategy?('strict'\|'warn'\|'fallback'), fallbackValue?, instructions?, providerOptions? }` |
| `memory` | `{ thread, resource, options }` |
| `outputProcessors` / `inputProcessors` | Override processor agent |
| `onChunk` / `onError` / `onAbort` / `onFinish` / `onStepFinish` | Callbacks (kini top-level) |
| `onIterationComplete` | Callback tiap iterasi; bisa `{ continue: false }` hentikan / `{ feedback }` arahkan |
| `abortSignal` | Abort eksekusi |
| `toolChoice` | `'auto'\|'none'\|'required'\|{ type:'tool', toolName }` |
| `activeTools` | Daftar tool aktif |
| `toolsets` / `clientTools` / `hooks` | Tool tambahan & hook |
| `requireToolApproval` | Tool butuh approval → emit chunk approval |
| `includeRawChunks` | Sertakan chunk `raw` |
| `instructions` / `system` | Override instruksi / system message |
| `runId` / `requestContext` / `tracingContext` / `tracingOptions` | Tracking & DI |
| `providerOptions` | `{ providerName: { key: value } }` |
| `untilIdle` | `boolean \| { maxIdleMs? }` — ganti `streamUntilIdle()` |

### Structured output

```typescript
const stream = await agent.stream('Generate user data', {
  structuredOutput: { schema: z.object({ name: z.string(), age: z.number() }) },
})
for await (const partial of stream.objectStream) console.log(partial)
const user = await stream.object   // final tervalidasi
```

### AI SDK v5+ conversion

```typescript
import { toAISdkStream } from '@mastra/ai-sdk'
import { createUIMessageStreamResponse } from 'ai'
return createUIMessageStreamResponse({ stream: toAISdkStream(stream, { from: 'agent' }) })
```

### Responses WebSocket transport (opsional)

```typescript
const stream = await agent.stream('Hello', {
  providerOptions: { openai: { transport: 'websocket', websocket: { closeOnFinish: true } } },
})
stream.transport?.close()   // tutup manual bila closeOnFinish: false
```

## 5. Agent.streamLegacy() — Streaming (V1, Deprecated)

Hanya untuk **model V1**; sudah deprecated → migrasi ke `.stream()`.

Perbedaan utama dari `.stream()`: `temperature`/`maxTokens`/`topP` top-level (bukan `modelSettings`), `output`/`experimental_output` untuk structured output, `threadId`/`resourceId` (deprecated → `memory.thread`/`memory.resource`).

**Migrasi cepat:**

```typescript
// Before
const result = await agent.streamLegacy('message', { temperature: 0.7, maxSteps: 3 })
// After
const result = await agent.stream('message', { modelSettings: { temperature: 0.7 }, maxSteps: 3 })
```

## 6. Agent.streamUntilIdle() — Background Task (Deprecated)

> **Deprecated** — pakai `stream()` + opsi `untilIdle`:
> ```typescript
> const result = await agent.stream('Research solana for me', {
>   untilIdle: true,
>   memory: { thread: 't1', resource: 'u1' },
> })
> ```

Menjaga stream tetap terbuka sampai **semua background task** selesai. Saat task selesai, hasil ditulis ke memory dan loop agentic re-entry otomatis agar LLM merespons. Stream tutup saat tak ada task running & tak ada completion antri.

- **Butuh** `BackgroundTaskManager` + memory backend; tanpa keduanya, fallback ke `agent.stream()` biasa.
- Opsi: semua opsi `agent.stream()` + `maxIdleMs` (default 5 menit, timer hanya jalan antar-turn).
- **Caveat aggregate:** `streamUntilIdle()` mengembalikan proxy `MastraModelOutput` turn pertama. Hanya `fullStream` digabung lintas kontinuasi; properti lain (`text`, `toolCalls`, `getFullOutput()`) resolve terhadap **turn pertama** saja. Untuk agregat lintas kontinuasi, akumulasi manual dari `fullStream`.

```typescript
const stream = await agent.streamUntilIdle('Kick off the long jobs', {
  memory: { thread: 't1', resource: 'u1' },
  maxIdleMs: 60_000,
})
for await (const chunk of stream.fullStream) {
  if (chunk.type === 'background-task-completed') console.log(chunk.payload.taskId)
}
```

Chunk background task (`background-task-*`) hanya muncul bila tool dispatch sebagai background task dan dipakai `streamUntilIdle()`/`untilIdle`.

## 7. Workflow Streaming

### `run.stream()` — stream eksekusi workflow

```typescript
const run = await workflow.createRun()
const stream = run.stream({ inputData: { value: 'initial data' } })

for await (const chunk of stream) console.log(chunk)        // atau stream.fullStream
const result = await stream.result
const usage = await stream.usage
console.log(stream.status)   // 'running' | 'suspended' | 'success' | 'failed' | 'canceled' | 'tripwire'
```

**Params:** `inputData`, `requestContext`, `tracingContext`, `tracingOptions`, `closeOnSuspend` (default `true` — tutup stream saat suspend; `false` = tetap buka sampai selesai/success/error).

**Returns:** `WorkflowRunOutput` (async iterable) + `fullStream`, `result`, `status`, `usage`.

**Stream events:**

| Event | Keterangan |
|---|---|
| `workflow-start` | Eksekusi dimulai |
| `workflow-step-start` | Step mulai |
| `workflow-step-output` | Output custom dari step |
| `workflow-step-progress` | Progres per-iterasi `.foreach()` (`completedCount`, `totalCount`, `currentIndex`, `iterationStatus`, `iterationOutput`) |
| `workflow-step-result` | Step selesai |
| `workflow-finish` | Selesai + usage; `payload.finalWorkflowResult` = hasil final |

### `run.observeStream()` — amati run yang sedang berjalan

Buka `ReadableStream` baru ke run aktif bila stream asli sudah tidak tersedia.

```typescript
const run = await workflow.createRun()
run.stream({ inputData: { value: 'initial data' } })

const stream = await run.observeStream()
for await (const chunk of stream) console.log(chunk)
```

**Returns:** `ReadableStream<ChunkType>` — event sama dengan `run.stream()`.

### `run.resumeStream()` — resume run suspended

Lanjutkan run workflow yang suspended + amati stream event.

```typescript
const stream = run.stream({ inputData: { value: 'initial data' } })
const result = await stream.result

if (result!.status === 'suspended') {
  const resumed = await run.resumeStream({ resumeData: { value: 'resume data' } })
}
```

**Params:** `resumeData` (`z.infer<TInput>`), `requestContext`, `step` (resume dari step tertentu), `forEachIndex` (target iterasi `.foreach()` zero-based — hanya resume iterasi itu), `tracingOptions`.

**Returns:** `MastraWorkflowStream<ChunkType>` (extends `ReadableStream`) + `status`, `result`, `usage`.

### `run.timeTravelStream()` — time travel dengan streaming

Re-eksekusi workflow dari step tertentu dengan event streaming real-time.

```typescript
const run = await workflow.createRun()
const output = run.timeTravelStream({ step: 'step2', inputData: { value: 10 } })

for await (const event of output.fullStream) console.log(event.type, event.payload)
const result = await output.result
```

**Params:** sama dengan `Run.timeTravel()` — `step`, `inputData`, `context`, `nestedStepsContext` (nested workflow).

**Returns:** `WorkflowRunOutput` + `fullStream`, `result`, `traceId`.

**Events:** `workflow-step-start` / `workflow-step-finish` / `workflow-step-error` / `workflow-step-suspended` + event lain sesuai step (agents, tools).

- **Storage wajib** — time travel bergantung snapshot workflow yang di-persist.

## Troubleshooting

| Gejala | Penyebab | Solusi |
|---|---|---|
| Error saat `agent.stream()` dengan model V1 | Salah method | Pakai `streamLegacy()` untuk V1 |
| `streamLegacy()` error dengan model V2 | Deprecated untuk V2 | Pakai `stream()` + `modelSettings` |
| `streamUntilIdle` tak kontinuasi | Tanpa memory / BackgroundTaskManager | Konfigurasi memory + background task |
| Aggregate `text` tak mencakup kontinuasi | Properti proxy turn pertama | Akumulasi manual dari `fullStream` |
| Chunk `raw` tak muncul | `includeRawChunks` belum aktif | Set `includeRawChunks: true` |
| Teks stream tersendat/berlompat | Delta provider tidak rata | `smoothStream({ delayInMs, chunking })` |
| Run suspend tapi stream tutup | `closeOnSuspend` default `true` | Set `closeOnSuspend: false` |
| Time travel gagal | Storage tak terkonfigurasi | Konfigurasi storage (persist snapshot) |

## Referensi

- ChunkType: https://mastra.ai/reference/streaming/ChunkType
- smoothStream: https://mastra.ai/reference/streaming/smoothStream
- MastraModelOutput: https://mastra.ai/reference/streaming/agents/MastraModelOutput
- Agent.stream: https://mastra.ai/reference/streaming/agents/stream
- Agent.streamLegacy: https://mastra.ai/reference/streaming/agents/streamLegacy
- Agent.streamUntilIdle: https://mastra.ai/reference/streaming/agents/streamUntilIdle
- Run.stream: https://mastra.ai/reference/streaming/workflows/stream
- Run.observeStream: https://mastra.ai/reference/streaming/workflows/observeStream
- Run.resumeStream: https://mastra.ai/reference/streaming/workflows/resumeStream
- Run.timeTravelStream: https://mastra.ai/reference/streaming/workflows/timeTravelStream
- Background tasks: https://mastra.ai/docs/harness/background-tasks
