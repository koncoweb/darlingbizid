# 02 — Sistem Backend

Dokumen ini menjelaskan sistem backend Mastra secara rinci: cara menjalankan, struktur kode, setiap agent, setiap tool, dan cara menambah komponen baru.

## Cara Menjalankan

```bash
# Dari root proyek C:\projects\mastra
npm run dev        # setara dengan `mastra dev`
```

Server mendengarkan di `http://localhost:4111`. Perintah `mastra dev` melakukan:
1. Menyiapkan environment pengembangan.
2. Membundel kode ke `.mastra/output`.
3. Menjalankan server HTTP (Hono-based) dengan hot-reload.

### Verifikasi server hidup

```bash
# Cek port
Get-NetTCPConnection -LocalPort 4111 -State Listen

# Uji endpoint chat (streaming)
Invoke-WebRequest -Uri "http://localhost:4111/chat/customer-service-agent" `
  -Method Post -ContentType "application/json" `
  -Body '{"messages":[{"role":"user","content":"Halo"}]}'
```

## Titik Masuk: `src/mastra/index.ts`

```typescript
import 'dotenv/config'                       // memuat .env
import { Mastra } from '@mastra/core'
import { toAISdkStream } from '@mastra/ai-sdk'
import { registerApiRoute } from '@mastra/core/server'
import { customerServiceAgent } from './agents/customer-service.ts'
// ... import agent lain ...
import { resolveModelConfig } from './models/catalog.ts'

export const mastra = new Mastra({
  agents: { /* ...6 agent... */ },
  server: {
    apiRoutes: [
      registerApiRoute('/chat/:agentId', {
        method: 'POST',
        handler: async (c) => {
          const agentId = c.req.param('agentId')
          const body = await c.req.json()
          const messages = body?.messages ?? []
          const model = body?.model ?? 'default'

          // Ekstrak header BYOK yang dikirim oleh frontend client
          const byok = {
            openrouter: c.req.header('x-byok-openrouter') || undefined,
            sumopod: c.req.header('x-byok-sumopod') || undefined,
            sumopodBaseUrl: c.req.header('x-byok-sumopod-url') || undefined,
            gemini: c.req.header('x-byok-gemini') || undefined,
          }

          const baseAgent = mastra.getAgentById(agentId)   // melempar bila ID tak dikenal → bungkus try/catch → 404 { error, code: 'NOT_FOUND' }
          if (!baseAgent) return c.json({ error: '...' }, 404)

          let agent = baseAgent
          if (model !== 'default') {
            agent = baseAgent.__fork()
            agent.__updateModel({ model: resolveModelConfig(model, byok) })   // gagal → 400 { error, code: 'MODEL_NOT_FOUND' }
          }

          let result
          try {
            result = await agent.stream(messages)   // error provider → classifyProviderError → { error, code } + status
          } catch (err) { /* ... */ }
          const stream = toAISdkStream(result, { from: 'agent', version: 'v5' }) as ReadableStream

          return withSseHeartbeat(createUIMessageStreamResponse({ stream }), 15000)
        },
      }),
    ],
  },
})
```

### Hal penting

- **Kunci registrasi** di `agents` adalah **agent ID** yang dipakai di URL (`/chat/:agentId`).
- Route `/chat/:agentId` adalah **route custom** (bukan `chatRoute`) agar bisa menerima **`model` di body** untuk override LLM per-request dan membaca **header BYOK (`x-byok-*`)**.
- Header BYOK: `x-byok-openrouter`, `x-byok-sumopod`, `x-byok-sumopod-url`, `x-byok-gemini`. Kunci disuntikkan secara dinamis per-request ke konfigurasi model tanpa disimpan di server.
- `model` = `'default'` (pakai modelChain agent) atau ID model dari `src/mastra/models/catalog.ts` (misal `deepseek-v4-flash`, `google/gemini-2.5-flash`, dll).
- `resolveModelConfig(model, byok)` memvalidasi ketersediaan kunci untuk provider (contoh: melempar error 400 ramah jika model Google Gemini dipilih tanpa menyetel API key di Pengaturan).
- Alur override: `__fork()` agent → `__updateModel({ model })` → `agent.stream(messages)` → `toAISdkStream(..., { from: 'agent', version: 'v5' })` → `createUIMessageStreamResponse({ stream })` → **`withSseHeartbeat(..., 15000)`** (komentar SSE tiap 15 dtk agar proxy/LB tidak menutup koneksi idle saat reasoning/tool lama; lihat `04-kendala-solusi.md` #24).
- **Path tidak boleh diawali `/api`** — `/api` dicadangkan untuk route bawaan Mastra.

### Perubahan Terbaru (Refactor #1, #2, #3 & #4)

1. **SSE Encoding Disederhanakan** — Ganti manual `jsonToSseStream` + `UI_MESSAGE_STREAM_HEADERS` + manual `Response` dengan `createUIMessageStreamResponse({ stream })` dari package `ai` v5. Tambah `version: 'v5'` di `toAISdkStream` untuk kompatibilitas tipe.

2. **Tool GAS Progress Events** — Tool `preview-gas-app`, `validate-gas-code`, `build-gas-bundle` sekarang mengirim `data-tool-progress` custom events via `context.writer.custom()` untuk feedback real-time di frontend.

3. **Workflow Route untuk Gas-Build-Workflow (Refactor #3)** — Tambah `workflowRoute` untuk `gas-build-workflow` di `index.ts`:
   ```typescript
   import { workflowRoute } from '@mastra/ai-sdk'
   // ...
   workflowRoute({
     path: '/workflow/gas-build-workflow',
     workflow: 'gasBuildWorkflow',
   }),
   ```
   Endpoint: `POST /workflow/gas-build-workflow` dengan body `{ inputData: { appName?: string } }`.
   Stream menghasilkan part `data-workflow` (status workflow + steps) dan `data-workflow-step` (delta per step).
   Frontend bisa render progress step-by-step via `useChat` + `DefaultChatTransport`.

4. **Middleware RequestContext (Refactor #4)** — Tambah middleware yang mengekstrak `body.data` dari permintaan POST dan menetapkan setiap pasangan kunci-nilai ke `RequestContext`. Selain itu, middleware juga mengatur `threadId` dan `resourceId` dari body jika ada.

5. **SSE Heartbeat (2026-09-06)** — Bungkus respons stream route `/chat/:agentId` dengan `withSseHeartbeat(..., 15000)` dari `@mastra/ai-sdk` agar koneksi tidak diputus proxy/LB saat reasoning/tool lama (lihat `04-kendala-solusi.md` #24).

6. **Error berkode (2026-09-07)** — `agent.stream()` dibungkus try/catch + `classifyProviderError()` (`src/mastra/models/provider-errors.ts`): error provider dipetakan ke `{ error, code }` berbahasa Indonesia — `INSUFFICIENT_CREDIT` 402 (kredit/kuota habis), `RATE_LIMITED` 429, `PROVIDER_AUTH` 500 (kunci API ditolak), `MODEL_NOT_FOUND` 400, `PROVIDER_UNAVAILABLE` 503, `INTERNAL` 500. `getAgentById` yang melempar juga ditangkap → 404 `NOT_FOUND` (lihat `04-kendala-solusi.md` #29). Kode `INSUFFICIENT_CREDIT` disiapkan untuk sistem kredit BOLO kelak.

## Model Catalog (`src/mastra/models/catalog.ts`)

Daftar model yang bisa dipilih dari UI, dikelompokkan per tier kinerja:

| Tier | Model |
|---|---|
| `standard` (ringan) | `deepseek-v4-flash`, `gpt-4o-mini`, `gpt-5-nano` |
| `extra` (lebih baik) | `deepseek-v4-pro` |
| `super` (lebih baik lagi) | `openrouter/cohere/north-mini-code:free` |

- `MODEL_TIERS` = daftar tier + label (Standard/Extra/Super). Tambah tier baru cukup dengan menambah entri di sini (dan di frontend `ui/src/lib/models.ts`).
- `MODEL_CATALOG` = `{ id, label, tier, provider }`. Provider `sumopod` → `sumopodModel(id)`; `openrouter` → string `openrouter/...`.
- `resolveModelConfig(id)` → `OpenAICompatibleConfig` (sumopod) atau string provider (openrouter).

## Konfigurasi Server: `mastra.config.ts`

```typescript
import { defineConfig } from '@mastra/core'

export default defineConfig({
  server: {
    port: 4111,
    host: '0.0.0.0',
    cors: { origin: '*' },
  },
})
```

| Field | Nilai | Keterangan |
|---|---|---|
| `port` | 4111 | Port HTTP |
| `host` | 0.0.0.0 | Terima dari semua interface |
| `cors.origin` | * | Izinkan semua origin (dev; sempitkan untuk produksi) |

## Agents

Agent adalah unit logika yang menggabungkan instruksi (system prompt), model, dan tool.

### Struktur Dasar Agent

```typescript
import { Agent } from '@mastra/core/agent'

export const myAgent = new Agent({
  id: 'my-agent',                 // unik, dipakai di URL
  name: 'My Agent',               // tampilan
  instructions: `...`,            // system prompt
  model: 'openrouter/...',        // format provider/model
  tools: { someTool },            // tool yang tersedia
})
```

### Daftar Agent Terdaftar

| ID | File | Model (modelChain) | Tools | Status |
|---|---|---|---|---|
| `customer-service-agent` | `customer-service.ts` | `deepseek-v4-flash`, `gpt-4o-mini`, `gpt-5-nano` | calculator, datetime | Terdaftar |
| `general-assistant` | `general-assistant.ts` | `deepseek-v4-flash`, `gpt-4o-mini`, `gpt-5-nano` | calculator, datetime | Terdaftar |
| `data-analyst` | `data-analyst.ts` | `deepseek-v4-pro`, `deepseek-v4-flash`, `gpt-5-nano` | calculator, datetime | Terdaftar |
| `coding-assistant` | `coding-assistant.ts` | `deepseek-v4-pro`, `gpt-5-nano`, `gpt-4o-mini` | calculator, datetime | Terdaftar |
| `spreadsheet-expert-agent` | `spreadsheet-expert.ts` | `deepseek-v4-flash`, `gpt-4o-mini`, `gpt-5-nano` | create-spreadsheet, excel-functions, preview-spreadsheet, export-excel | Terdaftar |
| `gas-builder` | `gas-builder.ts` | `deepseek-v4-pro`, `gpt-5-nano`, `gpt-4o-mini` | preview-gas-app, validate-gas-code, build-gas-bundle + file tools (workspace) + subagent `gas-reviewer` + workflow `gas-build-workflow` + skill `gas-appscript` | Terdaftar (tetap untuk akses API langsung) |
| `gas-controller` | `controller/gas-controller.ts` | `deepseek-v4-pro`, `gpt-5-nano`, `gpt-4o-mini` | preview-gas-app, validate-gas-code, build-gas-bundle + subagent `code-reviewer` + modes HITL + **instruksi vibe coding** | **Agent GAS utama di UI** (satu agent vibe coding ala Lovable) |

> **Konsolidasi GAS (terbaru):** Sebelumnya ada dua agent GAS di UI (`gas-builder` standar + `gas-controller` multi-mode). Sekarang **`gas-controller` menjadi satu-satunya agent GAS di UI** (label "GAS Builder") dengan perilaku vibe coding ala Lovable (prompt → preview di kanan → ubah via prompt/quick-action). Agent `gas-builder` standar tetap terdaftar untuk akses API langsung (`/chat/gas-builder`), tapi tidak muncul di dropdown UI.

> **Model:** Semua agent memakai `modelChain([...])` dari `src/mastra/models/sumopod.ts` — tiap model diakses via provider `sumopod/` (dengan retry), lalu fallback `openrouter/cohere/north-mini-code:free`.

## Tools

Tool adalah unit aksi. **Wajib** didefinisikan via `createTool()`; objek biasa akan gagal diam-diam.

### Struktur Dasar Tool

```typescript
import { createTool } from '@mastra/core/tools'
import { z } from 'zod'

export const myTool = createTool({
  id: 'my-tool',
  description: 'Penjelasan kapan tool dipakai',
  inputSchema: z.object({ /* ... */ }),
  outputSchema: z.object({ /* ... */ }),
  execute: async (input) => { /* ... return sesuai outputSchema */ },
  toModelOutput: (output) => ({   // opsional: bentukkan output untuk model
    type: 'content',
    value: [{ type: 'text', text: 'ringkasan' }],
  }),
})
```

### 1. `calculator` — `calculator-tool.ts`

- **Fungsi:** evaluasi ekspresi matematika.
- **Input:** `{ expression: string }`
- **Output:** `{ expression, result }`
- **Implementasi:** memakai `Function(...)()` untuk evaluasi. **Catatan keamanan:** `Function` mengeksekusi kode arbitrer — hanya aman untuk lingkungan terkontrol (lihat `04-kendala-solusi.md`).

### 2. `datetime` — `datetime-tool.ts`

- **Fungsi:** tanggal/waktu saat ini, mendukung zona waktu IANA.
- **Input:** `{ timezone?: string }`
- **Output:** `{ iso, unix, timezone }`
- **Implementasi:** memakai `Intl.DateTimeFormat` untuk konversi zona; fallback ke `toISOString()` jika zona tidak valid.

### 3. `create-spreadsheet` — `spreadsheet-builder-tool.ts`

- **Fungsi:** buat/kelola spreadsheet di memori (multi-sheet, sel, formula, styling).
- **Aksi:** `create`, `addSheet`, `deleteSheet`, `setCell`, `getCell`, `getSpreadsheet`.
- **State:** disimpan via `spreadsheet-store.ts` (global in-memory).
- Membantu konversi referensi sel (`A1` ↔ `{col, row}`) via `colToLetter`/`letterToCol`/`cellToCoords`.

### 4. `excel-functions` — `excel-function-tool.ts`

- **Fungsi:** generate/jelaskan/validasi/terapkan formula Excel.
- **Aksi:** `generateFormula`, `explainFormula`, `validateFormula`, `applyFormula`.
- Mendukung banyak fungsi: SUM, AVERAGE, IF, VLOOKUP, INDEX/MATCH, SUMIF(S), COUNTIF(S), PV/FV/NPV/IRR, FILTER/SORT/UNIQUE, dll.
- `generateFormula` memakai pencocokan kata kunci (keyword matching) sederhana pada deskripsi natural language.

### 5. `preview-spreadsheet` — `spreadsheet-preview-tool.ts`

- **Fungsi:** render preview spreadsheet.
- **Format:** `html`, `ascii`, `image` (saat ini image = html), `summary`.

### 6. `export-excel` — `excel-export-tool.ts`

- **Fungsi:** ekspor state spreadsheet ke file `.xlsx` via ExcelJS.
- **Output:** path file, ukuran, jumlah sel/formula, daftar formula.
- Menyimpan ke folder `output/` (default), membuatnya bila belum ada.

### 7. `spreadsheet-store.ts` — State bersama (bukan tool)

- Menyimpan satu `Spreadsheet` global in-memory.
- Fungsi: `getSpreadsheet`, `setSpreadsheet`, `ensureSpreadsheet`.
- Mendefinisikan schema Zod (`Cell`, `Sheet`, `Spreadsheet`) yang dipakai ulang oleh tool lain.

> **Catatan state:** Karena state disimpan di variabel global dalam proses, spreadsheet hilang saat server restart, dan **tidak aman** untuk multiple user bersamaan.

## GAS Builder (Google Apps Script)

Agent `gas-builder` dibangun di atas `createCodingAgent()` + `buildBasePrompt()` (dari `@mastra/core/coding-agent`) dengan `workspace`, `memory`, `skills`, subagent, dan workflow.

### Komponen

| Komponen | File | Keterangan |
|---|---|---|
| Agent | `agents/gas-builder.ts` | `createCodingAgent` + instruksi domain GAS |
| Subagent | `agents/gas-reviewer.ts` | Reviewer kode Apps Script |
| Memory | `memory/gas-memory.ts` | `Memory` (working memory schema project + **observational memory**) + `LibSQLStore` |
| Workspace | `workspace/gas-workspace.ts` | `Workspace` + `LocalFilesystem` + `LocalSandbox` (`./gas-workspace`) |
| Skills | `skills/gas-appscript.ts` | `createSkill` panduan lengkap GAS (V8, Web App, CRUD, HttpClient, Lock/Cache/Properties, JDBC, Clasp) |
| Workflow | `workflows/gas-build-workflow.ts` | bundle → export |

> **Memory & goal (Fase 2):** `gasMemory` kini memakai `observationalMemory` (kompresi riwayat panjang, model `openrouter/cohere/north-mini-code:free`). Agent memakai `createCodingAgent({ goal: { judge, maxRuns } })` — judge dikonfigurasi (aktivasi via `setObjective`/`session.setGoal`). `memory` pada backing agent mengaktifkan **TaskSignalProvider** (`task_write`/`task_update`/`task_complete`).
>
> **Catatan (Fix Gas-Builder)**: `observationalMemory.scope` diubah dari `'thread'` ke `'resource'` agar agent `gas-builder` bisa dipakai via route custom `/chat/:agentId` tanpa perlu session/thread management. Scope `'resource'` menggunakan `resourceId` dari konfigurasi agent. Lihat `docs/04-kendala-solusi.md` #20.

### Tools GAS

| Tool | ID | Fungsi |
|---|---|---|
| `gas-preview-tool.ts` | `preview-gas-app` | Render `Index.html` + mock `google.script.run` → HTML iframe; + `previewUrl` (tulis `preview.html` + route `/gas-preview/:file`); + `fileContents`; **emit `data-tool-progress` events** |
| `gas-validate-tool.ts` | `validate-gas-code` | Validasi statis `.gs`/`.html`; **emit `data-tool-progress` events** |
| `gas-bundle-tool.ts` | `build-gas-bundle` | Bundle: `appsscript.json` + `INSTRUKSI.md`; + `fileContents`; `INSTRUKSI.md` menyertakan "Yang perlu disiapkan user" (nama spreadsheet/sheet yang diekstrak dari kode); **emit `data-tool-progress` events** |
| `gas-project-store.ts` | — | State project + baca/tulis file workspace |

> **`fileContents`**: `preview-gas-app` dan `build-gas-bundle` mengembalikan `fileContents: [{ path, content }]` (semua file workspace) agar frontend bisa menampilkan struktur + isi file (mode Code). `toModelOutput` tetap ringkas (tidak mengirim isi penuh ke model).
>
> **Progress Events (Refactor #2)**: Ketiga tool GAS utama sekarang mengirim custom events `data-tool-progress` via `context.writer.custom()` dengan format:
> ```typescript
> await context?.writer?.custom({
>   type: 'data-tool-progress',
>   data: { status: 'in-progress' | 'done', message: string, step: string }
> })
> ```
> Frontend menerima ini sebagai part `data-tool-progress` dan bisa render spinner + pesan progres real-time.

### Storage

`new Mastra({ storage: gasStorage })` memakai `LibSQLStore` (`file:./mastra.db`), menggantikan storage in-memory default. File `.db` di-ignore dari git.

### Alur kerja agent

1. Gali kebutuhan → 2. Tulis `Code.gs` + `Index.html` via file tools (workspace) → 3. `validate-gas-code` → 4. `preview-gas-app` (iframe) → 5. review subagent → 6. `build-gas-bundle` (atau workflow).

> **Catatan path:** file workspace ditulis ke `src/mastra/public/gas-workspace/` (Mastra menyelesaikan basePath relatif ke folder `public`). Tool GAS membaca/menulis path yang sama via `process.cwd()`, konsisten pada `mastra dev`. Untuk produksi, sebaiknya akses file lewat `ctx.workspace` agar tidak bergantung `process.cwd()`.

> **Sandbox & preview (Fase 3):** `gas-workspace` kini memakai `LocalSandbox` (`execute_command` → agent bisa validasi nyata `node --check`/clasp). `preview-gas-app` menulis `preview.html` dan mengembalikan `previewUrl`; route `GET /gas-preview/:file` menyajikan file workspace (Vite mem-proxy `/gas-preview` → 4111). `preview.html` adalah artefak internal — dieksklusi dari `listWorkspaceFiles()` agar tidak muncul di struktur file. `LocalSandbox` default jalan di host — isolasi untuk kode tak-terpercaya.

### AgentController (Fase 2) — sesi multi-mode

`gas-controller` (`controller/gas-controller.ts`) membungkus agent GAS dalam `AgentController` (dari `@mastra/core/agent-controller`) dengan:

| Fitur | Keterangan |
|---|---|
| `modes` | `plan` (default) → `build` → `review` → `deploy` (instruction layering) |
| `instructions` | instruksi vibe coding level controller (di samping instruksi mode) — perilaku Lovable-lik |
| `stateSchema` | `GasProjectSchema` (state proyek per sesi) |
| `subagents` | `code-reviewer` (via built-in `subagent` tool) |
| `toolCategoryResolver` | `build-gas-bundle` → kategori `execute` (siap gated `ask`) |
| `memory`/`storage`/`workspace` | Reuse `gasMemory`/`gasStorage`/`gasWorkspace` |

> **Catatan workflow:** `gasBuildWorkflow` **bukan** tool controller; ia terdaftar di tingkat Mastra dan dipanggil langsung via route `POST /workflow/gas-build-workflow` (`index.ts`). Mode `deploy` controller mengandalkan `build-gas-bundle` (fungsi yang sama: `appsscript.json` + `INSTRUKSI.md`).

Terdaftar via `agentControllers: { gasController }`.

**Instruksi vibe coding (terbaru):** `gasController` memakai parameter `instructions` (level controller, di samping instruksi mode) agar agent berperilaku sebagai **satu agent vibe coding ala Lovable**: aksi dulu, jelaskan singkat; di mode `build` **WAJIB** `validate-gas-code` + `preview-gas-app` setelah menulis/mengubah kode agar user melihat hasilnya di panel preview; ubah file yang sudah ada saat revisi (jangan buat ulang). Mode `plan` hanya bertanya bila detail penting benar-benar kurang (maks 2-3 pertanyaan). **Sejak 2026-09-06: dilarang menampilkan isi file utuh di chat** — kode dilihat via panel Preview/Code + FileTree; chat hanya menyebut nama file + ringkasan (instruksi yang sama diperkuat di `agents/gas-builder.ts`). Lihat `controller/gas-controller.ts`.

**Bridge route** (`routes/gas-controller-chat.ts`): `POST /gas-controller/chat` menerima `{ messages, resourceId }`, membuat/mengambil `Session`, lalu memetakan session events (`message_update`, `tool_start/end`, `mode_changed`, dst.) ke stream AI SDK v5 (SSE).

**HITL penuh via `@mastra/client-js`**: frontend (`ui/src/components/GasControllerChat.tsx`) memakai `MastraClient` untuk membuat sesi, berlangganan event, mengirim pesan, serta merespons HITL:
- `tool_approval_required` → `session.approveTool(toolCallId, approved)`
- **Izin 1× (2026-09-06):** tombol "Selalu izinkan" memanggil `session.setPermissionForTool(toolName, 'allow')` sebelum approve — policy tersimpan di state sesi sehingga tool itu auto-approve di sisa sesi (lihat `04-kendala-solusi.md` #25). Frontend menandai langkah tool tersebut (`· selalu diizinkan`, hidrasi via `getPermissions`).
- `tool_suspended` (`submit_plan`) → `session.respondToToolSuspension(toolCallId, { action })`
- `tool_suspended` (`ask_user`) → `session.respondToToolSuspension(toolCallId, answer)`

Vite mem-proxy `/api` → `http://localhost:4111`; `MastraClient({ baseUrl: '' })` memakai endpoint `/api/agent-controller/...`.

## Menambah Agent Baru

1. Buat file `src/mastra/agents/nama-baru.ts`:
   ```typescript
   import { Agent } from '@mastra/core/agent'
   export const namaBaruAgent = new Agent({
     id: 'nama-baru',
     name: 'Nama Baru',
     instructions: `...`,
     model: 'openrouter/cohere/north-mini-code:free',
     tools: { },
   })
   ```
2. Daftarkan di `src/mastra/index.ts`:
   ```typescript
   import { namaBaruAgent } from './agents/nama-baru.ts'
   // ...
   agents: { 'nama-baru': namaBaruAgent },
   ```
3. (Opsional) Tambah tombol di frontend `ChatWindow.tsx`.

## Menambah Tool Baru

1. Buat file `src/mastra/tools/nama-tool.ts` dengan `createTool`.
2. Impor dan tambahkan ke `tools` pada agent yang membutuhkan.
3. (Opsional) Tangani tipe part `tool-*` di `ChatWindow.tsx`.

## Model Router Format

Format model: `provider/model`.

| Provider | Contoh | Env var |
|---|---|---|
| OpenAI | `openai/gpt-5-mini` | `OPENAI_API_KEY` |
| Anthropic | `anthropic/claude-sonnet-4-6` | `ANTHROPIC_API_KEY` |
| Google | `google/gemini-2.5-flash` | `GOOGLE_API_KEY` |
| OpenRouter | `openrouter/cohere/north-mini-code:free` | `OPENROUTER_API_KEY` |
| Sumopod | `sumopod/deepseek-v4-flash` | `SUMOPOD_API_KEY` (+ `SUMOPOD_BASE_URL`) |

> Untuk OpenRouter free, akhiri model dengan `:free`.
>
> **Catatan:** Agent di proyek ini tidak memakai string `provider/model` langsung, melainkan `modelChain([...])` dari `src/mastra/models/sumopod.ts` (lihat tabel agent di atas) yang menggabungkan model `sumopod/*` dengan fallback `openrouter/cohere/north-mini-code:free`.

## Endpoint Bawaan Mastra

Selain `/chat/:agentId`, Mastra menyediakan endpoint bawaan di `/api/*`:
- `http://localhost:4111/api` — root API
- Studio tersedia di `http://localhost:4111`

Lihat dokumentasi resmi untuk daftar lengkap endpoint API.
