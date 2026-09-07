---
name: mastra-ai-sdk
description: Panduan membangun UI untuk Agent/Workflow/Network Mastra menggunakan AI SDK UI (@mastra/ai-sdk + @ai-sdk/react + ai). Mencakup chatRoute/workflowRoute/networkRoute, handleChatStream (framework-agnostic), hook useChat/useCompletion/useObject, Generative/Custom UI (tool parts, data parts, writer.custom, nested agent stream, workflow text stream), memory, suspend/resume, transport, error handling, serta AI Elements. Baca ini saat mengerjakan frontend/UI Mastra agent.
version: 1.0.0
license: MIT
---

# Mastra AI SDK — Skill (UI Development)

Panduan untuk membangun UI chatbot/agent berbasis Mastra dengan **AI SDK UI**. Sumber: https://mastra.ai/integrations/agentic-ui/ai-sdk-ui + https://ai-sdk.dev/docs/ai-sdk-ui/overview + https://elements.ai-sdk.dev/docs

## Skill Terkait

- [`mastra-general`](mastra-general.md) — fondasi Mastra (agent, tool, server, custom route). Baca ini dulu bila belum paham dasar.
- [`mastra-agent`](mastra-agent.md) — definisi Agent yang akan disambungkan ke UI.
- [`mastra-workflow`](mastra-workflow.md) — workflow (dipakai `workflowRoute()` + data parts `data-workflow`).
- [`mastra-memory`](mastra-memory.md) — memory (dipakai saat UI perlu thread/resource multi-user).

## ⚠️ Versi & Kompatibilitas (Penting!)

`@mastra/ai-sdk` **default stream AI SDK v5**. Dokumen AI SDK di ai-sdk.dev sudah **v7**. Jangan campur.

| Komponen | Versi | Catatan |
|---|---|---|
| `ai` | v5 | cocok `@mastra/ai-sdk` default |
| `@ai-sdk/react` | v2 | hook `useChat`/`useCompletion`/`useObject` |
| `@mastra/ai-sdk` | latest | `chatRoute`, `handleChatStream`, types |

- **v6/v7:** `handleChatStream({ version: 'v7' })` dan `toAISdkStream(stream, { from: 'agent', version: 'v6' })`.
- **v4:** pakai `toAISdkV4Messages()` untuk `initialMessages`.
- API generatif UI v5: part type `tool-{toolKey}` (bukan `tool-invocation`). Hook `useChat` v5 pakai `transport: new DefaultChatTransport({ api })`, bukan `api` langsung (beberapa helper `is*UIPart` ada di `ai`).

> **Aturan:** pastikan `npm ls ai @ai-sdk/react @mastra/ai-sdk` konsisten. Bila frontend pakai v5, jangan salin contoh v7 mentah-mentah.

## Arsitektur & Alur Data

```
[Frontend React] useChat / useCompletion / useObject
        │  POST (UIMessage / prompt)  ▲ stream (SSE: text + data parts)
        ▼                              │
[Mastra] chatRoute/workflowRoute/networkRoute  ATAU handle*Stream (Next/Express/Hono)
        │
        ▼
Agent.generate/stream · Workflow · Network ──► @mastra/ai-sdk ubah jadi AI SDK-compatible stream
```

`@mastra/ai-sdk` menyediakan: route handler custom (`chatRoute`, `workflowRoute`, `networkRoute`) + utilitas framework-agnostic (`handleChatStream`, `handleWorkflowStream`, `handleNetworkStream`) + exported types (`WorkflowDataPart`, `NetworkDataPart`, `AgentDataPart`, `AgentStepDataPart`, dll).

**AI SDK UI bersifat framework-agnostic** — hook tersedia untuk React (`@ai-sdk/react`), Vue (`@ai-sdk/vue`), Svelte (`@ai-sdk/svelte`), Angular (`@ai-sdk/angular`), dan SolidJS (komunitas). Proyek ini pakai React.

## 1. Backend — Routes (Mastra Server)

Daftarkan di `new Mastra({ server: { apiRoutes: [...] } })`:

```typescript
import { Mastra } from '@mastra/core'
import { chatRoute, workflowRoute, networkRoute } from '@mastra/ai-sdk'

export const mastra = new Mastra({
  agents: { weatherAgent },
  workflows: { activitiesWorkflow },
  server: {
    apiRoutes: [
      chatRoute({ path: '/chat', agent: 'weatherAgent' }),              // atau path: '/chat/:agentId' (dynamic)
      workflowRoute({ path: '/workflow', workflow: 'activitiesWorkflow' }),
      networkRoute({ path: '/network', agent: 'routingAgent' }),
    ],
  },
})
```

- Semua route mendukung **dynamic routing** (`:agentId`, `:workflowId`) — lihat reference masing-masing.
- **Path custom route jangan diawali `/api`** (dicadangkan Mastra). Catatan: default path `workflowRoute()` adalah `/api/workflows/:workflowId/stream`, jadi selalu set `path` eksplisit.
- Agent streaming di dalam workflow step yang `pipeTo(writer)` ikut ter-stream ke UI secara real-time.

**Opsi `chatRoute()` / `networkRoute()`:**
| Opsi | Keterangan |
|---|---|
| `version` | `'v5' \| 'v6' \| 'v7'` (default `v5`) |
| `path` | `/chat`, `/chat/:agentId` (default `/chat/:agentId`) |
| `agent` | ID agent (wajib bila path tanpa `:agentId`) |
| `agentVersion` | `{ versionId }` / `{ status: 'draft'\|'published' }` (butuh Editor) |
| `defaultOptions` | default `AgentExecutionOptions` (instructions, memory, maxSteps) |
| `sendStart`/`sendFinish` | kirim event start/finish (default `true`) |
| `sendReasoning`/`sendSources` | sertakan reasoning/sumber (default `false`) |
| `heartbeatMs` | interval SSE heartbeat agar koneksi tak putus saat idle |

**Disconnect behavior:** `chatRoute()` meneruskan `AbortSignal` request ke `agent.stream()` — client disconnect ⇒ generasi di-abort. Bila ingin server lanjut & persist hasil setelah disconnect, bikin custom route dengan `agent.stream()` + `consumeStream()`.

**`workflowRoute()` opsi:** `version`, `path`, `workflow`, `includeTextStreamParts` (default `true` — teks stream real-time).

> **`networkRoute()` DEPRECATED** — agent networks akan dihapus. Migrasi ke **supervisor agents** (`agent.stream()`/`agent.generate()`). Lihat migration guide `network-to-supervisor`. Jangan pakai untuk kode baru.

## 2. Backend — Framework-Agnostic (Next.js/Express/Hono)

Bila tidak pakai Mastra server, gunakan `handle*Stream` + `createUIMessageStreamResponse`:

```typescript
import { handleChatStream } from '@mastra/ai-sdk'
import { createUIMessageStreamResponse } from 'ai'
import { mastra } from '@/src/mastra'

export async function POST(req: Request) {
  const params = await req.json()
  const stream = await handleChatStream({ mastra, agentId: 'weatherAgent', version: 'v7', params })
  return createUIMessageStreamResponse({ stream })
}
```

- `handleWorkflowStream({ mastra, workflowId, params })` dan `handleNetworkStream({ mastra, agentId, params })` sama polanya.
- Default handler = v5; beri `version` sesuai `ai` terpasang. Pass `messages` sebagai `UIMessage[]`.

**Opsi `handleChatStream()` (selain `mastra`/`agentId`/`version`/`params`):**

| Opsi | Keterangan |
|---|---|
| `params.messages` | `UIMessage[]` |
| `params.resumeData` + `params.runId` | resume eksekusi agent yang suspended (human-in-the-loop agent) |
| `params.providerOptions` | opsi provider per-model (mis. `{ openai: { reasoningEffort: 'high' } }`) |
| `params.requestContext` | `RequestContext` untuk tool |
| `defaultOptions` | default `AgentExecutionOptions`, di-merge dengan `params` |
| `sendStart`/`sendFinish`/`sendReasoning`/`sendSources` | sama seperti chatRoute |
| `onError` | `(error) => string` — sanitasi error sebelum sampai client |
| `messageMetadata` | `({ part }) => Record` — attach metadata ke start/finish chunk |

**Structured output di UI stream:** saat agent memakai `structuredOutput`, hasil final di-emit sebagai data part `data-structured-output` (`data.object`). Hanya objek final — partial chunk tidak di-stream.

**Keep-alive:** bungkus response dengan `withSseHeartbeat(createUIMessageStreamResponse({ stream }), 15000)` untuk emit SSE comment berkala (proxy/LB sering nutup koneksi idle saat reasoning lama / tool lambat).

## 3. Hook — `useChat`

```typescript
import { useChat } from '@ai-sdk/react'
import { DefaultChatTransport } from 'ai'

const { messages, sendMessage, status, error, stop, regenerate, setMessages, addToolOutput } = useChat({
  id: 'my-chat',
  transport: new DefaultChatTransport({ api: 'http://localhost:4111/chat/weatherAgent' }),
})

sendMessage({ text: input })   // v5: sendMessage({ text }) bukan handleSubmit
```

Return penting:

| Field | Keterangan |
|---|---|
| `messages` | array `UIMessage`; render via `message.parts` (bukan `.content`) |
| `status` | `submitted` \| `streaming` \| `ready` \| `error` |
| `sendMessage` | kirim pesan (v5), argumen ke-2 = request-level options |
| `stop` / `regenerate` | batalkan / ulang respons terakhir |
| `setMessages` | manipulasi state (delete, dsb) |
| `addToolOutput` | hasil tool client-side |
| `error` | objek error fetch |

- `onFinish({ message, messages, isAbort, isDisconnect, isError })`, `onError`, `onData` = event callbacks.
- `throttle: 50` (React) untuk batasi re-render.
- `initialMessages` untuk histori; konversi memory Mastra via `toAISdkV5Messages()`/`toAISdkV4Messages()`.

### Custom request — `prepareSendMessagesRequest`

```typescript
transport: new DefaultChatTransport({
  api: '...',
  prepareSendMessagesRequest: ({ id, messages, trigger, messageId }) => ({
    body: { ... }, headers: { ... },
  }),
})
```

- Headers/body/credentials bisa fungsi dinamis (untuk token).
- Request-level (param ke-2 `sendMessage`) menang atas hook-level.
- `trigger` untuk bedakan `submit-user-message` vs `regenerate-assistant-message`.

## 4. Hook — `useCompletion` & `useObject`

```typescript
// single-turn completion
import { useCompletion } from '@ai-sdk/react'
const { completion, input, handleInputChange, handleSubmit, isLoading, stop } =
  useCompletion({ api: '/api/completion' })
```

Backend: `registerApiRoute('/completion', { method: 'POST', handler: ... })` + `handleChatStream` dengan `params.messages` berupa `{ id, role: 'user', parts: [{ type: 'text', text: prompt }] }`.

```typescript
// streamed structured object
import { useObject } from '@ai-sdk/react'
const { object, submit, isLoading, stop, error } = useObject({ api: '/api/notifications', schema: z.object({...}) })
// submit(prompt) → object partial ter-stream; enum mode: schema { enum: z.enum([...]) }
```

## 5. Custom / Generative UI (Inti)

`@mastra/ai-sdk` mengubah stream Mastra menjadi **UI Message DataParts**. Render komponen React berdasar `part.type`.

### Tabel Data Part Types

| Part Type | Sumber | Deskripsi |
|---|---|---|
| `tool-{toolKey}` | AI SDK built-in | Tool invocation, states: `input-streaming`, `input-available`, `output-available`, `output-error` (+ `approval-*`, `output-denied` di v7) |
| `data-workflow` | `workflowRoute()` | Snapshot state workflow (step status + final output) |
| `data-workflow-step` | `workflowRoute()` | Delta step dengan payload penuh step yang berubah |
| `data-network` | `networkRoute()` | Eksekusi agent network (ordered steps + output) |
| `data-tool-agent` | Nested agent in tool | Snapshot kompak nested-agent saat running |
| `data-tool-agent-step` | Nested agent in tool | Payload penuh step nested saat selesai |
| `data-tool-workflow` | Nested workflow in tool | Output workflow dari `execute()` tool |
| `data-tool-network` | Nested network in tool | Output network dari `execute()` tool |
| `data-structured-output` | `structuredOutput` agent | Objek final structured output (`data.object`), hanya hasil akhir |
| `data-{custom}` | `writer.custom()` | Event custom (progress, status) |

> `tool-{toolKey}`: `toolKey` = **object key** saat register (`tools: { weatherTool }` → `tool-weatherTool`), bukan `id` tool.

### Render tool output (contoh)

```tsx
if (part.type === 'tool-weatherTool') {
  switch (part.state) {
    case 'input-available': return <Loader />
    case 'output-available': return <WeatherCard {...part.output} />
    case 'output-error': return <div>Error: {part.errorText}</div>
    default: return null
  }
}
```

Tool **wajib punya `outputSchema`** (Zod) agar frontend tahu shape data. Tambah state `approval-requested`/`approval-responded`/`output-denied` bila pakai approval.

### Render workflow data

```tsx
import type { WorkflowDataPart, WorkflowStepDataPart } from '@mastra/ai-sdk'
type WorkflowData = WorkflowDataPart['data']
// part.type === 'data-workflow' → Object.values(workflowData.steps) → { name, status, output }
// part.type === 'data-workflow-step' → stepData.step (payload step yang baru berubah)
```

### Render network data

```tsx
import type { NetworkDataPart } from '@mastra/ai-sdk'
type NetworkData = NetworkDataPart['data']
// part.type === 'data-network' → networkData.steps[] → { name, status, input, output }
```

### Custom events — `writer.custom()`

Di `execute()` tool, emit event custom (type **wajib** awalan `data-`):

```typescript
execute: async (inputData, context) => {
  await context?.writer?.custom({ type: 'data-tool-progress', data: { status: 'in-progress', message: '...' } })
  // kerja...
  await context?.writer?.custom({ type: 'data-tool-progress', data: { status: 'done', message: '...' } })
  return { ... }
}
```

- **Wajib `await`** `writer.custom()`, jika tidak → error `WritableStream is locked`.
- Frontend filter `part.type === 'data-tool-progress'`; gunakan `useMemo` untuk ambil event terakhir. Untuk branching workflow, sertakan identifier (mis. `stage`) di `data` lalu grup di frontend.

### Nested agent stream dalam tool

```typescript
const agent = context?.mastra?.getAgent('weatherAgent')
const stream = await agent.stream(`Analyze ${inputData.city}`)
await stream.fullStream.pipeTo(context!.writer!)   // → emit data-tool-agent
return { summary: (await stream.text) ?? '' }
```

Frontend: `data-tool-agent` (snapshot, `part.id` + `data.text`) dan `data-tool-agent-step` (payload penuh, `data.stepIndex`).

### Streaming agent text dari workflow step

```typescript
execute: async ({ inputData, writer }) => {
  const response = await weatherAgent.stream(`Analyze ${inputData.location}`)
  await response.fullStream.pipeTo(writer)   // writer dari argumen step (bukan context)
  return { analysis: await response.text, location: inputData.location }
}
```

`workflowRoute` default `includeTextStreamParts: true` → teks stream real-time berdampingan dengan `data-workflow`.

### Tool streaming (lower-level)

`context.writer.write()` untuk kontrol lebih rendah; atau pipe stream agent langsung ke writer tool.

## 6. Recipes

### Memory (kirim hanya pesan baru)

```typescript
prepareSendMessagesRequest({ messages }) {
  return {
    body: {
      messages: [messages[messages.length - 1]],
      memory: { thread: 'user-thread-123', resource: 'user-123' },
    },
  }
}
```
Kirim history penuh = redundant + bisa bug urutan (timestamp client vs DB). `chatRoute`/`handleChatStream` sudah support memory.

### Passing data tambahan → RequestContext

```typescript
sendMessage({ text: input }, { body: { data: { userId: 'user123', preferences: {...} } } })
```
Backend: middleware server baca `body.data` → `requestContext.set(key, value)` (Next.js: `new RequestContext()` + set + pass ke `params.requestContext`). Akses di tool via param `requestContext`.

### Workflow suspend/resume (human-in-the-loop)

- Backend step: `suspendSchema`/`resumeSchema` + `suspend()`/`resumeData`/`bail()`. **Storage wajib** untuk persist state.
- Frontend: deteksi `data-workflow.status === 'suspended'`; resume kirim body `{ runId, step: '<stepId>', resumeData }`. Suspend payload di `step.suspendPayload`.

### Agent suspend/resume

`handleChatStream`/`chatRoute` juga dukung resume eksekusi agent yang suspended: kirim `params.resumeData` + `params.runId` (runId wajib saat ada resumeData).

### Stream transformations & histori

```typescript
import { toAISdkStream, toAISdkV5Messages } from '@mastra/ai-sdk'
const v5Stream = toAISdkStream(mastraStream, { from: 'agent' })
const v6Stream = toAISdkStream(mastraStream, { from: 'agent', version: 'v6' })
// histori memory → useChat initialMessages
const initial = toAISdkV5Messages(memoryMessages)
```

`toAISdkStream(stream, opts)` — `opts.from` = `'agent' | 'network' | 'workflow'`; opsi agent: `lastMessageId`, `sendStart`, `sendFinish`, `sendReasoning`, `sendSources`, `messageMetadata`, `onError`; opsi workflow: `includeTextStreamParts`.

> **Hindari pesan asisten dobel:** saat pakai `toAISdkStream` manual, pass `originalMessages: messages` ke `createUIMessageStream()` agar pesan asisten tidak terduplikasi di UI.

> **Client-side (`@mastra/client-js`):** bisa konversi stream client SDK ke AI SDK format via `toAISdkStream` setelah `response.processDataStream({ onChunk })`.

## 7. Transport & Konfigurasi Request

- `DefaultChatTransport({ api, headers, body, credentials, prepareSendMessagesRequest })` — HTTP POST standar.
- `DirectChatTransport({ agent })` — panggil `agent.stream()` langsung in-process (SSR, testing, single-process). Tidak support reconnect.
- `WorkflowChatTransport` (dari `@ai-sdk/workflow`) — auto-reconnect resume stream. Endpoint resume: `GET {api}/{runId}/stream?startIndex=<n>` (runId dari header `x-workflow-run-id` pada POST awal; `startIndex` negatif resolve ke tail, header balasan `x-workflow-stream-tail-index`). Opsi: `maxConsecutiveErrors`, `onChatEnd`, `onChatSendMessage`.
- Headers/body/credentials bisa `() => ({...})` (dinamis).
- `sendMessage(msg, { headers, body, metadata })` — request-level, menang atas hook-level.

**Helper stream (server):** `createUIMessageStream({ execute })`, `createUIMessageStreamResponse({ stream })`, dan `pipeUIMessageStreamToResponse({ stream, response })` (untuk Node `http` server non-Web-standard). Dalam `execute` bisa `writer.write({ type: 'start' })`, `writer.write({ type: 'data-custom', data })`, lalu `writer.merge(toUIMessageStream({ stream, sendStart: false, onError }))`.

## 7b. Message Persistence (Storage Custom, Bukan Mastra Memory)

Untuk menyimpan/load chat sendiri (DB/file), simpan dalam **format `UIMessage`** (format `useChat`, punya `id`+`createdAt`):

- **Load + validasi:** validasi pesan dari storage (yang mengandung tool/metadata/data parts) via `validateUIMessages({ messages, tools, dataPartsSchema, metadataSchema })` sebelum ke model. Tangani `TypeValidationError` (mis. schema berubah) dengan fallback history kosong.
- **Simpan:** `toUIMessageStream({ stream, originalMessages, onEnd: ({ messages }) => saveChat({ chatId, messages }) })` — `onEnd` menerima pesan lengkap termasuk respons AI baru.
- **ID pesan:** default client-side (user) + server-side (AI). Untuk persistensi, ID harus stabil sebelum disimpan — `generateMessageId: createIdGenerator({ prefix, size })` di `toUIMessageStream`, atau `useChat({ generateId: createIdGenerator(...) })`.
- **Kirim hanya pesan terakhir:** `prepareSendMessagesRequest({ messages, id }) => ({ body: { message: messages.at(-1), id } })` lalu server load history + append.
- **Client disconnect:** `result.consumeStream()` (tanpa await) menghapus backpressure sehingga stream tetap selesai & `onEnd` tetap jalan meski client sudah putus. (Catatan: ini beda dari `consumeStream()` Mastra di `MastraModelOutput`.)

## 7c. Membaca UI Message Stream di Luar Chat

`readUIMessageStream({ stream: toUIMessageStream({...}), message })` mengubah `UIMessageChunk` → `AsyncIterableStream<UIMessage>` untuk TUI, proses stream custom, atau RSC. `message` opsional untuk resume dari state pesan sebelumnya.

## 8. Error Handling & Warnings

- Hook return `error` → tampilkan pesan generik ("Something went wrong") agar tak bocor info server. `regenerate()` untuk retry.
- `onError` callback di hook.
- Error server masked by default; expose via `onError` di `toUIMessageStream`/`createUIMessageResponse`.
- Warning console prefix `AI SDK Warning:`; matikan via `globalThis.AI_SDK_LOG_WARNINGS = false` atau beri custom handler.
- `setMessages` bisa dipakai ganti pesan gagal (hapus partial assistant + user message).

## 9. AI Elements (Component Library)

Library komponen Vercel di atas **shadcn/ui** untuk UI AI-native (conversation, message, dsb). Lisensi Apache 2.0.

> **Proyek ini:** komponen di-**vendor** manual ke `ui/src/components/ai-elements/` (Vite + React 19 + Tailwind 4 + shadcn; markdown via `react-markdown`, bukan `streamdown`). Sudah di-vendor: `message`, `conversation`, `reasoning`, `chain-of-thought`, `plan`, `task`, `shimmer`, `checkpoint`, `prompt-input`, `suggestion`.

> **Dokumentasi lengkap per komponen** (katalog + status vendor + pola + gotcha + cara vendor): lihat skill **`ai-elements`** (`skill/ai-elements.md`).

## 10. Pola Proyek Ini (Sudah Ada)

- Frontend `ui/`: `ai@5` + `@ai-sdk/react@2`, Vite proxy `/chat` → `http://localhost:4111` (hindari CORS).
- `ChatWindow.tsx` pakai `useChat({ id: agentId, transport: new DefaultChatTransport({ api: \`/chat/${agentId}\` }) })` + dynamic agent switch.
- Helper `ai` v5: `isTextUIPart`, `isReasoningUIPart`, `isToolOrDynamicToolUIPart`, `isDataUIPart`, `getToolOrDynamicToolName`.
- Generative UI sudah ada: `ToolRenderer` (generic tool card) + `ToolCardShell` + card khusus (`SpreadsheetBuilderCard`).
- Ikuti pola ini saat menambah agent/tool baru — daftarkan agent di `index.ts` + route `chatRoute({ path: '/chat/:agentId' })`.

## 10b. Alternatif Integrasi UI (bukan AI SDK)

Mastra juga bisa disambung ke runtime UI lain. Proyek ini pakai **AI SDK v5**; bagian ini hanya referensi bila ingin ganti stack.

### Assistant UI (`@assistant-ui/react`)

```typescript
import { useExternalStoreRuntime } from '@assistant-ui/react'

export function ChatComponent() {
  const thread = useExternalStoreRuntime({
    onRunCreated(run) {
      mastra.getAgent('ghibliAgent').stream(run.messages)
    },
  })
  return <Thread runtime={thread} />
}
```

### CopilotKit (v2)

Mastra mengekspos route runtime CopilotKit; semua agent terdaftar jadi tersedia untuk chat/tool/Generative UI.

```typescript
// Frontend
import { useCopilotChat } from '@copilotkit/react-core'
const { visibleMessages } = useCopilotChat({ agent: 'ck_agentic_chat' })
```

Route `/copilotkit` (method ALL) menangani protocol CopilotKit v2: pesan, tool execution, file attachments, custom frontend tool calls.

> Contoh hidup integrasi ini: **UI Dojo** https://ui-dojo.mastra.ai/ (AI SDK + Assistant UI + CopilotKit, `src/pages/<framework>`).

## Troubleshooting

| Gejala | Penyebab | Solusi |
|---|---|---|
| `part.type === 'tool-invocation'` tak cocok | v7 vs v5 | v5 pakai `tool-{toolKey}` |
| `WritableStream is locked` | `writer.custom()` tak di-await | `await context.writer.custom(...)` |
| Suspend/resume tak persisten | Tanpa storage | Pakai `@mastra/libsql`/`@mastra/pg` |
| Urutan pesan kacau dengan memory | Kirim history penuh | Kirim hanya pesan baru + `memory.thread/resource` |
| Tool part tak render output | Tool tanpa `outputSchema` | Tambah `outputSchema` (Zod) |
| CORS error saat fetch | Frontend akses 4111 langsung | Proxy Vite `/chat` → 4111 |
| `sendMessage` type error | pakai `handleSubmit` (v4) | v5: `sendMessage({ text })` |
| Type `string not assignable to '"a"|"b"'` di onToolCall | tool dynamic | cek `if (toolCall.dynamic) return` dulu |
| Pesan asisten muncul dobel | `toAISdkStream` manual tanpa `originalMessages` | Pass `originalMessages: messages` ke `createUIMessageStream()` |
| Koneksi terputus saat reasoning lama / tool lambat | Proxy/LB nutup idle connection | `heartbeatMs` (route) / `withSseHeartbeat()` (handler) |
| Generasi abort saat client disconnect | `chatRoute` meneruskan `AbortSignal` | custom route + `consumeStream()` bila ingin lanjut |
| Reason/sumber tak muncul di UI | default `sendReasoning`/`sendSources` = `false` | Aktifkan `sendReasoning: true` / `sendSources: true` |
| `networkRoute` undefined/deprecated | Agent networks deprecated | Pakai supervisor agents + `agent.stream()`/`generate()` |
| Structured output tak ada di stream | partial chunk tak di-emit | Baca `data-structured-output` (hanya objek final) |
| Pesan dari DB tak cocok schema saat load | schema tool/metadata berubah | `validateUIMessages({ messages, tools, dataPartsSchema, metadataSchema })` + tangani `TypeValidationError` |
| ID pesan bentrok setelah restore | ID client-side tak stabil lintas sesi | `generateMessageId: createIdGenerator({ prefix, size })` (server) / `generateId` (client) |

## Referensi Cepat

- Integrasi: https://mastra.ai/integrations/agentic-ui/ai-sdk-ui
- Reference `@mastra/ai-sdk`: https://mastra.ai/reference/ai-sdk/chat-route (chat-route, workflow-route, network-route, handle-chat-stream, handle-workflow-stream, handle-network-stream, to-ai-sdk-stream, to-ai-sdk-v5-messages, with-sse-heartbeat)
- Migrasi network→supervisor: https://mastra.ai/reference/migrations/network-to-supervisor
- Migrasi AI SDK v4→v5: https://mastra.ai/reference/migrations/ai-sdk-v4-to-v5
- AI SDK UI overview: https://ai-sdk.dev/docs/ai-sdk-ui/overview
- useChat/chatbot: https://ai-sdk.dev/docs/ai-sdk-ui/chatbot
- Generative UI: https://ai-sdk.dev/docs/ai-sdk-ui/generative-user-interfaces
- Tool usage: https://ai-sdk.dev/docs/ai-sdk-ui/chatbot-tool-usage
- Message persistence: https://ai-sdk.dev/docs/ai-sdk-ui/chatbot-message-persistence
- Reading streams: https://ai-sdk.dev/docs/ai-sdk-ui/reading-ui-message-streams
- Streaming data: https://ai-sdk.dev/docs/ai-sdk-ui/streaming-data
- Transport: https://ai-sdk.dev/docs/ai-sdk-ui/transport
- Completion / Object: https://ai-sdk.dev/docs/ai-sdk-ui/completion · /object-generation
- Error handling: https://ai-sdk.dev/docs/ai-sdk-ui/error-handling
- AI Elements: https://elements.ai-sdk.dev/docs
- AI Elements usage/benefits/philosophy: https://elements.ai-sdk.dev/docs/usage · /benefits · /philosophy
- UI Dojo (contoh hidup): https://ui-dojo.mastra.ai/
