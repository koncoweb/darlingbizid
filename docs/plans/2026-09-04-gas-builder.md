---
judul: Rencana Pengembangan — GAS Builder (Google Apps Script)
id: gas-builder
dibuat: 2026-09-04 04:14:49 +07:00
diperbarui: 2026-09-04 12:57:20 +07:00
status: Fase 1 & Fase 2 selesai (termasuk HITL via @mastra/client-js)
penulis: opencode
---

# Rencana Pengembangan — GAS Builder (Google Apps Script)

> **Ringkasan:** Agent yang membantu user awam (non-teknis) membangun aplikasi Google Apps Script lewat chat — gali kebutuhan → generate kode → preview lokal (sandbox) → bundle siap deploy + instruksi.

## Keputusan Terkunci (Scope)

| Aspek | Keputusan |
|---|---|
| Tipe aplikasi MVP | **Web App (HTMLService)** — `doGet`/`doPost`, `google.script.run`, `HtmlTemplate` |
| Deploy | **Generate bundle + instruksi** dulu (deploy nyata via OAuth menyusul) |
| Storage & Memory | **libSQL file** (`file:./mastra.db`) |
| Model | **Tetap bisa dipilih dari UI** (model selector yang sudah ada) — `modelChain([...])` hanya default; override per-request via route `/chat/:agentId` |
| Integrasi UI | **Sequenced**: Fase 1 = `createCodingAgent` + `buildBasePrompt` + `Workspace` + `Memory` + `Workflow`(HITL) via route AI SDK; Fase 2 = `AgentController` |

---

## 1. Tujuan

Agent multi-turn yang mengubah deskripsi natural-language menjadi Web App Google Apps Script, dengan kemampuan **preview lokal** sebelum deploy, dan menghasilkan **bundle siap deploy** (`.gs` + `.html` + `appsscript.json` + instruksi) untuk user awam.

## 2. Arsitektur

### Fase 1 (sekarang)

```
ChatWindow (useChat + AI Elements + Generative UI)
   │  POST /chat/gas-builder  (+model override)
   ▼
gas-builder  ← createCodingAgent({ instructions: buildBasePrompt()+GAS, memory, workspace, skills })
   ├─ agents: { codeReviewer }                       (subagent review kode)
   ├─ workflows: { gasBuildWorkflow }                (tool workflow-gasBuildWorkflow)
   ├─ tools: { gasPreviewTool, gasValidateTool }     (+ file tools otomatis dari workspace)
   │
   ├─► LocalSandbox './gas-workspace' → tulis Code.gs + Index.html
   ├─► preview-gas-app → HTML → iframe (Generative UI)
   └─► gasBuildWorkflow: bundle → [HITL suspend: approve] → export + instruksi
   │
   ▼
Memory (libSQL file:./mastra.db)  → workingMemory (state project) + task signals + observational
```

### Fase 2 (menyusul)

Migrasi ke `AgentController` dengan `modes` (plan → build → review → deploy), built-in `submit_plan`/`ask_user`, tool approval HITL (`permissions`/`toolCategoryResolver`), `stateSchema` project, dan subagent `code-reviewer`. UI via bridge route AI SDK atau `@mastra/client-js` (diputuskan saat Fase 2).

---

## 3. Skema Agent Dasar (Mastra)

### Backing agent — `createCodingAgent()` + `buildBasePrompt()`

Menggantikan definisi agent manual. Coding agent mendapat default: workspace (LocalFilesystem+LocalSandbox), error-processor retry (ECONNRESET/bad-request), task signal provider (jika ada `memory`), goal judge prompt.

```ts
import { createCodingAgent, buildBasePrompt } from '@mastra/core/coding-agent'
import { Memory } from '@mastra/core/memory'

const basePrompt = buildBasePrompt({
  projectPath: process.cwd() + '/gas-workspace',
  projectName: 'gas-builder',
  gitBranch: 'main',
  platform: process.platform,
  date: new Date().toDateString(),
  mode: 'build',
  modelId: 'default',                               // bersifat informatif; model riil dari selector
  toolGuidance: 'Gunakan file tools untuk menulis Code.gs dan Index.html.',
  productName: 'GAS Builder',
  coAuthorName: 'GAS Builder',
})

export const gasBuilder = createCodingAgent({
  id: 'gas-builder',
  name: 'GAS Builder',
  model: modelChain(['deepseek-v4-pro', 'gpt-5-nano', 'gpt-4o-mini']), // DEFAULT saja
  instructions: `${basePrompt}\n\n## Domain: Google Apps Script\n` + GAS_WEBAPP_INSTRUCTIONS,
  memory: gasMemory,                                  // aktifkan task signal provider
  goal: { judge: 'gpt-4o-mini', maxRuns: 30 },        // judge internal (bukan model utama)
  skills: [gasWebAppSkill, gasBestPracticesSkill],
  agents: { codeReviewer },
  workflows: { gasBuildWorkflow },
  tools: { gasPreviewTool, gasValidateTool },
})
```

> **Model tetap bisa dipilih pengguna.** `model: modelChain([...])` hanyalah **default** (fallback chain). Seperti agent lain, `gas-builder` didaftarkan di `agents` dan route `/chat/:agentId` melakukan override per-request via `__fork()` + `__updateModel()` — sehingga **model selector** di UI (Standard/Extra/Super) tetap berfungsi tanpa perubahan.
>
> `createCodingAgent()` ada di `@mastra/core@1.63.2` (subpath `@mastra/core/coding-agent`), sejak core 1.48.0.

### Subagent — `code-reviewer`

```ts
export const codeReviewer = new Agent({
  id: 'code-reviewer',
  name: 'Code Reviewer',
  description: 'Review kode Apps Script untuk kebenaran & regresi.',
  instructions: 'Inspeksi Code.gs/Index.html, laporkan temuan actionable.',
  model: modelChain(['gpt-4o-mini', 'deepseek-v4-flash']),
})
```

### Referensi `AgentController` (untuk Fase 2)

- `modes` — `plan`(default) → `build` → `review` → `deploy`; `submit_plan` approved → `transitionsTo: 'build'`.
- `stateSchema`/`initialState` — schema Zod state project (`appName`, `appType`, `files[]`, `spec`, `deployStatus`).
- `toolCategoryResolver` — `build-gas-bundle` → kategori `execute`; policy `ask` untuk HITL.
- Built-in tools: `askUserTool`, `submitPlanTool`, `taskWriteTool`/`taskUpdateTool`/`taskCompleteTool`/`taskCheckTool`.
- Terdaftar via `new Mastra({ agentControllers: { gasController }, storage })`.

---

## 4. Skills Agent (`createSkill`)

| Skill | Isi |
|---|---|
| `gas-appscript` | Panduan lengkap GAS: V8 + manifest + trigger + kuota, Web App (`doGet`/`doPost` + `google.script.run`), CRUD Workspace (Sheets/Docs/Drive batch), `UrlFetchApp` + `HttpClient` eksternal, Lock/Cache/PropertiesService, JDBC, Clasp (instruksi + references) |

> Awalnya direncanakan `gas-webapp` + `gas-best-practices`; diimplementasikan sebagai satu skill `gas-appscript` + knowledge file `skill/appscript.md`.

---

## 5. Tools (`createTool`)

| Tool | ID | Fungsi |
|---|---|---|
| `gas-preview-tool.ts` | `preview-gas-app` | Render `Index.html` (+ mock `google.script.run`) → HTML untuk iframe |
| `gas-validate-tool.ts` | `validate-gas-code` | Static check sintaks `.gs`/`.html` + deteksi API Apps Script |
| `gas-bundle-tool.ts` | `build-gas-bundle` | `appsscript.json` + `INSTRUKSI.md` + file proyek (kategori `execute`, approval) |

> File tools (`write_file`, `edit_file`, `read_file`, `grep`, `execute_command`) datang otomatis dari `Workspace` — tidak dibuat manual.

---

## 6. Sandbox (`Workspace` + `LocalSandbox`)

```ts
export const gasWorkspace = new Workspace({
  sandbox: new LocalSandbox({ workingDirectory: './gas-workspace' }),
  mounts: { '/project': new LocalFilesystem({ basePath: './gas-projects' }) },
})
```

- Code generator menulis file lewat file tools; `execute_command` untuk validasi (node/clasp).
- Preview: web app dirender sebagai HTML statis → `preview-gas-app` → iframe di frontend; perilaku `google.script.run` di-mock saat preview.
- Keamanan: `LocalSandbox` default jalan di host. Untuk kode tak-terpercaya, aktifkan `isolation` (seatbelt/bwrap) atau transport in-process (`IsolatedVmCodeModeTransport`) di fase lanjut.

## 7. Workflow (`gas-build-workflow`)

```ts
export const gasBuildWorkflow = createWorkflow({ id: 'gas-build-workflow', ... })
  .then(bundleStep)        // rangkai appsscript.json + file + INSTRUKSI.md
  .then(approvalStep)      // suspend() → HITL approve deploy
  .then(exportStep)        // export bundle + instruksi final
  .commit()
```

- Step approval memakai `suspend()`/`resumeData` (HITL); butuh storage persisten (sudah libSQL).
- Terdaftar `workflows: { gasBuildWorkflow }` dan dirujuk supervisor sebagai tool `workflow-gasBuildWorkflow`.
- Di UI, status workflow tampil sebagai `data-workflow` part (AI SDK).

## 8. Memory & Storage

```ts
export const gasMemory = new Memory({
  options: {
    lastMessages: 20,
    workingMemory: {
      enabled: true,
      scope: 'thread',
      schema: gasProjectSchema,   // appName, appType, files[], spec, deployStatus
    },
    observationalMemory: { model: 'sumopod/gpt-4o-mini', scope: 'thread' },
  },
})
```

- Storage libSQL: `new LibSQLStore({ id: 'gas-storage', url: 'file:./mastra.db' })` di `new Mastra({ storage })`.
- Scoping: `memory: { resource: userId, thread: projectId }`.

## 9. AI SDK UI + AI Elements (frontend)

| File | Perubahan |
|---|---|
| `ui/src/components/ChatWindow.tsx` | + entri `gas-builder` di `AGENTS`; + label tool GAS di `TOOL_LABELS` |
| `ui/src/components/tools/ToolRenderer.tsx` | + dispatch `GasPreviewCard`, `GasBundleCard` |
| `ui/src/components/tools/GasPreviewCard.tsx` | iframe preview aplikasi (`srcDoc` HTML) |
| `ui/src/components/tools/GasBundleCard.tsx` | status bundle + instruksi deploy + daftar file |

- Preview iframe: `srcDoc` (HTML inline, sandboxed) dari output `preview-gas-app`.
- Progress Plan (`buildProgressSteps`) diperluas dengan langkah GAS (generate/validate/preview/bundle).
- **Model selector & agent switch sudah ada** (`PromptInputSelect` + pill agent) — dipakai ulang tanpa perubahan; `gas-builder` cukup ditambah ke array `AGENTS`.

## 10. Dependensi & Env

| Kebutuhan | Package/Env | Catatan |
|---|---|---|
| Storage persisten | `@mastra/libsql` | `id` wajib di store |
| Deploy Apps Script (fase lanjut) | `@google/clasp` (CLI) atau `googleapis` (REST) | butuh OAuth Google |
| Credential Google (fase lanjut) | `.env`: `GOOGLE_CLIENT_ID/SECRET/REFRESH_TOKEN` (atau `CLASP_TOKEN`) | jangan commit/log |

## 11. Struktur File

### Baru (`src/mastra/`)

| Path | Isi |
|---|---|
| `agents/gas-builder.ts` | `createCodingAgent` + `buildBasePrompt` + instruksi GAS |
| `agents/gas-reviewer.ts` | Subagent `code-reviewer` |
| `tools/gas-preview-tool.ts` | `preview-gas-app` |
| `tools/gas-validate-tool.ts` | `validate-gas-code` |
| `tools/gas-bundle-tool.ts` | `build-gas-bundle` |
| `memory/gas-memory.ts` | `Memory` + `workingMemory` schema |
| `workspace/gas-workspace.ts` | `Workspace` + `LocalSandbox` + `mounts` |
| `skills/gas-appscript.ts` | `createSkill` panduan lengkap GAS |
| `workflows/gas-build-workflow.ts` | Pipeline bundle → approve → export |

### Diubah

| Path | Perubahan |
|---|---|
| `src/mastra/index.ts` | Register `gas-builder` + `gasBuildWorkflow` + `storage` |
| `package.json` | + `@mastra/libsql` |
| `ui/src/components/ChatWindow.tsx` | + agent + `TOOL_LABELS` |
| `ui/src/components/tools/ToolRenderer.tsx` | + dispatch kartu GAS |
| `ui/src/components/tools/` | + `GasPreviewCard.tsx`, `GasBundleCard.tsx` |
| `docs/` + `AGENTS.md` | Update arsitektur, index file, tabel skill |

## 12. Roadmap Eksekusi

| Fase | Isi | Hasil |
|---|---|---|
| **Fase 1a — Fondasi** | Install `@mastra/libsql`; `gas-memory`, `gas-workspace`, skills, agent+subagent+register, storage | ✅ Selesai (typecheck lolos, agent terdaftar) |
| **Fase 1b — Generate & Preview** | Code generator tulis file di sandbox; `preview-gas-app` + `GasPreviewCard` iframe | ✅ Selesai (preview HTML terverifikasi) |
| **Fase 1c — Bundle & instruksi** | `gas-build-workflow` + `build-gas-bundle` + `GasBundleCard`; verifikasi end-to-end | ✅ Selesai (bundle `appsscript.json` + `INSTRUKSI.md` terverifikasi) |
| **Fase 2 — AgentController** | Migrasi ke `AgentController` (modes + HITL approval + stateSchema) | ✅ Selesai (controller + bridge + HITL penuh via `@mastra/client-js`) |

> **Catatan implementasi (deviasi dari rencana):**
> - Workspace memakai `filesystem` saja (bukan `sandbox` + `mounts`) — cukup untuk baca/tulis file; `execute_command` ditunda ke fase lanjut demi keamanan.
> - `observationalMemory` dan `goal` judge tidak diaktifkan di Fase 1 (mengurangi risiko); dapat diaktifkan kemudian.
> - File workspace ditulis ke `src/mastra/public/gas-workspace/` (Mastra menyelesaikan basePath relatif ke folder `public`); tool membaca path sama via `process.cwd()`.

## 13. Verifikasi

- `npm run typecheck` (root).
- Restart backend (stop port 4111 → `mastra dev`), cek `Get-NetTCPConnection -LocalPort 4111`.
- Uji endpoint `POST /chat/gas-builder` dengan contoh: `"Buat web app form absensi"`.
- Cek frontend (port 3000): preview iframe + kartu bundle.

## 14. Risiko & Catatan

- `LocalSandbox` tanpa isolasi menjalankan command di host — isolasi wajib untuk kode tak-terpercaya.
- `google.script.run` tidak bisa jalan di preview lokal → di-mock, diinfokan ke user.
- `AgentController` (Fase 2) adalah API **beta** dan belum punya route AI SDK bawaan.
- Secret Google/OAuth wajib di `.env` (tidak commit/log).
