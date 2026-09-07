---
name: mastra-workflow
description: Panduan membuat, mendaftarkan, dan menjalankan Workflow di Mastra (Open Source). Mencakup createStep, createWorkflow, control flow, workflow state, workflow as step, start/stream, resume, dan result type. Gunakan saat membangun proses multi-langkah yang alurnya sudah ditentukan.
version: 1.0.0
license: MIT
---

# Mastra Workflow — Skill

Panduan membangun **Workflow** di Mastra. Sumber: https://mastra.ai/docs/workflows/overview

## Kapan Memakai Workflow

Pakai **Workflow** untuk tugas yang alurnya sudah jelas di awal, multi-langkah, dengan urutan eksekusi spesifik. Workflow memberi kontrol penuh atas aliran data antar langkah.

> **Workflow vs Agent:** Workflow = proses terstruktur yang ditentukan; Agent = tugas terbuka. (Lihat skill `mastra-agent`.)

## Prinsip Inti

1. Definisikan **step** dengan `createStep` (input/output schema + logika).
2. Susun **step** dengan `createWorkflow`.
3. Jalankan **workflow** — dengan dukungan suspend, resume, dan streaming.

## Membuat Step

```typescript
import { createStep } from '@mastra/core/workflows'
import { z } from 'zod'

const step1 = createStep({
  id: 'step-1',
  inputSchema: z.object({ message: z.string() }),
  outputSchema: z.object({ formatted: z.string() }),
  execute: async ({ inputData }) => {
    const { message } = inputData
    return { formatted: message.toUpperCase() }
  },
})
```

- `execute` menerima `{ inputData, ... }`; `inputData` sudah tervalidasi `inputSchema`.
- Schema: Zod, Valibot (`toStandardJsonSchema`), ArkType, atau JSON Schema.
- Step bisa memanggil fungsi, API eksternal, agent (`mastra.getAgent(...)`), atau tool.

## Membuat Workflow

```typescript
import { createWorkflow, createStep } from '@mastra/core/workflows'
import { z } from 'zod'

const step1 = createStep({ /* ... */ })

export const testWorkflow = createWorkflow({
  id: 'test-workflow',
  inputSchema: z.object({ message: z.string() }),
  outputSchema: z.object({ output: z.string() }),
})
  .then(step1)
  .commit()   // WAJIB — tanpa .commit() workflow gagal
```

## Control Flow

Metode komposisi menentukan struktur schema tiap step:

- `.then(step)` — jalankan berurutan.
- `.parallel([stepA, stepB])` — jalankan paralel.
- `.map(fn)` — transform hasil branch.
- `.branch(...)`, `.dountil(...)`, `.dowhile(...)`, `.foreach(...)`, `.sleep(...)`.

> Detail lengkap: https://mastra.ai/docs/workflows/control-flow

## Workflow State

State berbagi nilai lintas step tanpa meneruskannya lewat `inputSchema`/`outputSchema` tiap step:

```typescript
const step1 = createStep({
  id: 'step-1',
  inputSchema: z.object({ message: z.string() }),
  outputSchema: z.object({ formatted: z.string() }),
  stateSchema: z.object({ counter: z.number() }),
  execute: async ({ inputData, state, setState }) => {
    console.log(state.counter)              // baca
    setState({ ...state, counter: state.counter + 1 })  // tulis
    return { formatted: inputData.message.toUpperCase() }
  },
})
```

> Detail: https://mastra.ai/docs/workflows/workflow-state

## Workflow sebagai Step

Reuse logika workflow di komposisi lebih besar:

```typescript
const childWorkflow = createWorkflow({ /* ... */ }).then(step1).then(step2).commit()

export const parent = createWorkflow({ /* ... */ })
  .then(childWorkflow)   // pakai workflow sebagai step
  .commit()
```

Clone workflow dengan `cloneWorkflow(wf, { id: 'cloned' })` untuk reuse logika dengan ID terpisah (masing-masing tampil beda di logs/observability).

## Mendaftarkan Workflow

```typescript
import { Mastra } from '@mastra/core'
import { testWorkflow } from './workflows/test-workflow'

export const mastra = new Mastra({ workflows: { testWorkflow } })
```

## Mereferensikan Workflow

```typescript
const wf = mastra.getWorkflow('testWorkflow')   // pakai registration key
```

> **`getWorkflow()` lebih disarankan** daripada import langsung: (1) akses config instance (logger, storage, agent terdaftar), (2) type inference penuh. `getWorkflowById()` ada tapi tanpa type inference penuh.

## Menjalankan Workflow

### `.start()` — tunggu semua step selesai

```typescript
const run = await testWorkflow.createRun()
const result = await run.start({ inputData: { message: 'Hello world' } })

if (result.status === 'success') {
  console.log(result.result)
}
```

### `.stream()` — pantau progres / trigger aksi per step

```typescript
const run = await testWorkflow.createRun()
const stream = run.stream({ inputData: { message: 'Hello world' } })

for await (const chunk of stream.fullStream) {
  console.log(chunk)
}

const result = await stream.result
```

## Workflow Result Type

`run.start()` dan `stream.result` mengembalikan discriminated union berdasarkan `status`:

| Status | Properti unik | Deskripsi |
|---|---|---|
| `success` | `result` | Output workflow |
| `failed` | `error` | Error penyebab gagal |
| `tripwire` | `tripwire` | `{ reason, retry?, metadata?, processorId? }` |
| `suspended` | `suspendPayload`, `suspended` | Data suspend + step yang ditangguhkan |
| `paused` | _(tidak ada)_ | Hanya properti umum |

Selalu aman akses `result.status`, `result.input`, `result.steps`, `result.state` apa pun statusnya. Akses properti spesifik setelah cek `status`.

```typescript
if (result.status === 'success') console.log(result.result)
else if (result.status === 'failed') console.log(result.error.message)
else if (result.status === 'suspended') console.log(result.suspendPayload)
```

## Streaming & Resume

- **Inspect chunk**: iterasi stream untuk akses event/value intermediate.
- **Resume stream terputus**: `run.resumeStream()` mengembalikan `ReadableStream` baru.
- **Suspend → resume**: jika `status === 'suspended'`, `run.resumeStream({ resumeData: {...} })`.

### Workflow memakai agent (stream output agent)

Pipe `textStream` agent ke `writer` step:

```typescript
const testStep = createStep({
  execute: async ({ inputData, mastra, writer }) => {
    const agent = mastra?.getAgent('testAgent')
    const stream = await agent?.stream(`What is the weather in ${inputData.city}?`)
    await stream!.textStream.pipeTo(writer!)
    return { value: await stream!.text }
  },
})
```

### HITL Step (suspend → resume / bail)

Step bisa menangguhkan eksekusi untuk menunggu input user (approval) via `suspend`/`resumeData`/`bail`:

```typescript
const approvalStep = createStep({
  id: 'approval',
  suspendSchema: z.object({ message: z.string(), requestId: z.string() }),
  resumeSchema: z.object({ approved: z.boolean(), approverName: z.string().optional() }),
  execute: async ({ inputData, resumeData, suspend, bail }) => {
    if (resumeData?.approved === false) {
      return bail({ message: 'Request rejected.' })   // hentikan run sebagai gagal
    }
    if (resumeData?.approved) {
      return { approved: true, requestId: inputData.requestId }
    }
    return await suspend({ message: 'Please review...', requestId: inputData.requestId })
  },
})
```

- `suspend()` → run berstatus `suspended` (lihat Workflow Result Type); resume via `run.resumeStream({ resumeData })`.
- `bail()` → run `failed` dengan message.
- **Storage wajib** agar suspend/resume persist lintas proses.

## Restart Run Aktif

- `run.restart()` — lanjut dari step aktif terakhir.
- `workflow.restartAllActiveWorkflowRuns()` — restart semua run aktif.
- `workflow.listActiveWorkflowRuns()` — identifikasi run aktif (`running`/`waiting`).

> Di server lokal, run aktif otomatis direstart saat server start.

## RequestContext

Akses nilai per-request untuk menyesuaikan perilaku:

```typescript
const step1 = createStep({
  execute: async ({ requestContext }) => {
    const userTier = requestContext.get('user-tier')
    return { maxResults: userTier === 'enterprise' ? 1000 : 50 }
  },
})
```

## Catatan Open Source

- `createStep`/`createWorkflow` bagian dari `@mastra/core` (Open Source).
- Execution engine bawaan berjalan lokal; managed infrastructure (Inngest) opsional.
- Jalankan via `npx mastra dev` → Studio di `http://localhost:4111` (tab Workflows: graph view, input form, live status, time travel).
- Hindari workflow runners / platform cloud kecuali diminta eksplisit.

## Referensi

- Overview: https://mastra.ai/docs/workflows/overview
- Control Flow: https://mastra.ai/docs/workflows/control-flow
- Workflow State: https://mastra.ai/docs/workflows/workflow-state
- Suspend & Resume: https://mastra.ai/docs/workflows/suspend-and-resume
- Error Handling: https://mastra.ai/docs/workflows/error-handling
- `createStep`: https://mastra.ai/reference/workflows/step
- `createWorkflow`: https://mastra.ai/reference/workflows/workflow
