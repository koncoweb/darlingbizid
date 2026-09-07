---
name: mastra-harness
description: Panduan membangun aplikasi agent interaktif dengan AgentController (harness) di Mastra (Open Source). Mencakup controller, Session, thread, modes, model switching, tool approval, subagent, channels, dan koneksi UI. Gunakan untuk aplikasi agent kolaboratif (bukan one-shot endpoint). Fitur beta.
version: 1.0.0
license: MIT
---

# Mastra Harness (AgentController) — Skill

Panduan membangun aplikasi agent interaktif dengan **AgentController** di Mastra. Sumber: https://mastra.ai/docs/harness/overview

> **Beta:** API bisa berubah tanpa major version bump sampai stabil.

## Konsep

`AgentController` adalah runtime host bersama untuk aplikasi agent interaktif. Mengkoordinasikan modes, model, storage, workspace, tool approval, subagent, dan channels. Setiap user/tugas aktif bekerja lewat `Session` yang terisolasi.

**Kapan pakai AgentController** (bukan `Agent` biasa):
- Beberapa mode agent berbagi satu thread percakapan (plan → build → review).
- Butuh layer kontrol antara UI dan agent loop (model switching, state, thread).
- Tool approval / permission untuk human-in-the-loop.
- Subagent orchestration.
- Thread persisten + setting terpilih lintas restart.

> Pakai `Agent` class langsung untuk request-response sederhana; `AgentController` untuk model **sesi kolaboratif**.

## Runtime Model (Lifetime Berbeda)

| Entitas | Lifetime |
|---|---|
| **Controller** | Host bersama untuk konfigurasi & runtime. Init sekali, reuse. |
| **Session** | Live runtime terisolasi per user/task/scope. Memiliki mode aktif, model, state, event bus, run state, grants, thread binding. |
| **Thread** | Percakapan tersimpan (messages + settings). Bertahan lintas restart jika storage dikonfigurasi. |

> Session state, grant, approval pending, dan run aktif **tidak** otomatis bertahan lintas restart. Pesan thread & setting terpilih (mode, model) bisa persisten via storage.

## Quickstart

```typescript
import { Agent } from '@mastra/core/agent'
import { AgentController } from '@mastra/core/agent-controller'
import { LocalFilesystem, Workspace } from '@mastra/core/workspace'
import { LibSQLStore } from '@mastra/libsql'

const agent = new Agent({
  id: 'assistant',
  name: 'Assistant',
  instructions: 'Help the user plan and complete tasks.',
  model: 'openai/gpt-5.6-sol',
})

const controller = new AgentController({
  id: 'assistant-controller',
  agent,
  storage: new LibSQLStore({ id: 'agent-controller-storage', url: 'file:./mastra.db' }),
  workspace: new Workspace({ id: 'assistant-workspace', filesystem: new LocalFilesystem({ basePath: './workspace' }) }),
  modes: [
    { id: 'plan', name: 'Plan', metadata: { default: true }, instructions: 'Reason about the task.' },
    { id: 'build', name: 'Build', instructions: 'Implement the approved plan.' },
  ],
})

await controller.init()

const session = await controller.createSession({ resourceId: 'user-123' })

const unsubscribe = session.subscribe(event => {
  if (event.type === 'message_update') console.log(event.message)
})

await session.sendMessage({ content: 'Plan a small TypeScript CLI.' })
unsubscribe()
```

> Pakai controller yang sama untuk banyak Session. Jangan simpan Session "saat ini" di controller atau route pekerjaan lewat method controller-level.

## Session & Thread

`createSession()` adalah get-or-create berdasarkan `resourceId` + `scope` opsional:

```typescript
const webSession = await controller.createSession({ resourceId: 'user-123', scope: 'web' })
const workerSession = await controller.createSession({ resourceId: 'user-123', scope: 'background-worker' })
// webSession !== workerSession (scope berbeda → bus/state/model terpisah)
```

- Pass `threadId` untuk bind Session ke thread tertentu.
- `session.thread.create()` / `session.thread.switch()` untuk pindah percakapan.

## Mode & Model

Mode mengganti instructions/tools tanpa mengganti Session/thread:

```typescript
const modes = [
  {
    id: 'plan',
    name: 'Plan',
    metadata: { default: true },
    instructions: 'Investigate and propose a plan.',
    additionalTools: { searchDocs },
    availableTools: ['searchDocs', 'submit_plan'],
    transitionsTo: 'build',
  },
  { id: 'build', name: 'Build', instructions: 'Implement the approved plan.' },
]
```

- `tools` vs `additionalTools` mutual exclusive. `availableTools` membatasi nama tool yang diekspos.
- `await session.mode.switch({ modeId: 'build' })`; baca via `session.mode.get()` / `session.mode.resolve()`.
- `await session.model.switch({ modelId: 'anthropic/claude-sonnet-4-6', scope: 'thread' })` — `scope: 'thread'` (persist) vs `'global'` (in-memory).

## Thread & State

```typescript
const thread = await session.thread.create({ title: 'Release planning' })
const threads = await session.thread.list()
await session.thread.switch({ threadId: thread.id })

session.state.get()                          // snapshot
await session.state.set({ activeProject: 'docs-site' })  // validate + merge
```

- Definisikan `stateSchema` + `initialState` di controller untuk validasi/default.

## Tool Approval & Resume Suspension

Map tool ke kategori dengan `toolCategoryResolver`, lalu set policy:

```typescript
const controller = new AgentController({
  toolCategoryResolver: toolName => (toolName === 'delete_project' ? 'execute' : null),
})

await session.permissions.setForCategory({ category: 'execute', policy: 'ask' })
await session.permissions.setForTool({ toolName: 'delete_project', policy: 'deny' })
```

- Policy `ask` → subscribe event `tool_approval_required`, jawab via `session.respondToToolApproval({ toolCallId, decision: 'approve' })`.
- Tool interaktif (`ask_user`, `submit_plan`) → event `tool_suspended`, resume via `session.respondToToolSuspension({ toolCallId, resumeData })`.
- `submit_plan`: resume `{ action: 'approved' }` atau `{ action: 'rejected', feedback }`.

## Subagent

```typescript
const controller = new AgentController({
  tools: { searchDocs },
  subagents: [
    {
      id: 'code-reviewer',
      name: 'Code reviewer',
      description: 'Review a change for correctness and regressions.',
      instructions: 'Inspect the change and report actionable findings.',
      allowedControllerTools: ['searchDocs'],
      allowedWorkspaceTools: ['view', 'find_files'],
      defaultModelId: 'openai/gpt-5-mini',
    },
  ],
})
```

- `forked: true` → clone parent thread + instruksi/tools parent (butuh memory di controller).
- Model subagent: `session.subagents.model.set({ modelId })` / `.set({ agentType, modelId })`.

## Channels (Slack/Discord/dll.)

```typescript
import { Mastra } from '@mastra/core'
import { createSlackAdapter } from '@chat-adapter/slack'

const controller = new AgentController({
  channels: {
    adapters: { slack: createSlackAdapter() },
    resolveResourceId: ({ thread, message, defaultResourceId }) => thread.isDM ? message.author.userId : defaultResourceId,
    onSessionStart: async ({ session, thread }) => {
      const plan = await billing.planFor(thread.resourceId)
      await session.model.switch({ modelId: plan.modelId })
    },
  },
})

export const mastra = new Mastra({ agentControllers: { controller }, storage })
```

- Webhook route: `/api/agent-controllers/<CONTROLLER_ID>/channels/<PLATFORM>/webhook`.
- `resolveSession` → otorisasi (throw = tolak sebelum session dibuat); `onSessionStart` → konfigurasi setelah session ada (error di-swallow).
- Approval lama setelah restart → tangani via `onStaleToolApproval`.

## Koneksi UI

### Server-side (TUI / server pemilik controller)

```typescript
const unsubscribe = session.subscribe(event => {
  if (event.type === 'display_state_changed') render(event.displayState)
})
render(session.displayState.get())
unsubscribe()
```

### Client-side (browser)

```typescript
import { MastraClient } from '@mastra/client-js'

const client = new MastraClient({ baseUrl: 'http://localhost:4111' })
const session = client.getAgentController('coding-controller').session('user-123')
await session.create()

const subscription = await session.subscribe({
  onEvent: e => handleEvent(e),
  onError: e => showDisconnected(e),
  onReconnect: () => { void session.state().then(resync) },
  reconnect: true,
})
subscription.unsubscribe()
```

- `session.sendMessage(content)` atau `session.sendMessage({ content, files })` (base64).
- Jawab approval: `session.approveTool(toolCallId, approved)`; suspension: `session.respondToToolSuspension(toolCallId, resumeData)`.

## Catatan Open Source

- `AgentController` + `Session` bagian dari `@mastra/core` (Open Source). Storage `@mastra/libsql`/`@mastra/pg` self-host.
- Channel adapter (`@chat-adapter/*`) self-host; webhook ke server sendiri.
- Hindari Mastra Code / Mastra Factory (cloud) kecuali diminta eksplisit. Untuk agent di codebase, gunakan `createCodingAgent()` (Open Source).

## Referensi

- Overview: https://mastra.ai/docs/harness/overview
- AgentController Class: https://mastra.ai/reference/agent-controller/agent-controller-class
- Session Class: https://mastra.ai/reference/agent-controller/session
- Workspace: https://mastra.ai/reference/workspace/workspace-class
- Client SDK: https://mastra.ai/reference/client-js/agent-controller
