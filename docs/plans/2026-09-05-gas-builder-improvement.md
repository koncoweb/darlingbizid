---
judul: Rencana Improvement — Kemudahan Pembuatan Aplikasi Google Apps Script
id: gas-builder-improvement
dibuat: 2026-09-05 01:31:46 +07:00
diperbarui: 2026-09-05 02:12:52 +07:00
status: Fase 1, 2 & 3 selesai — Fase 4/5 pending
penulis: opencode
---

# Rencana Improvement — Kemudahan Pembuatan Aplikasi Google Apps Script

> **Tujuan:** memaksimalkan fitur **Mastra** dan **AI SDK UI + AI Elements** yang belum dipakai untuk membuat GAS Builder lebih mudah, lebih cerdas, dan lebih "agentic" — mulai dari menggali kebutuhan, membangun, preview, hingga deploy nyata.

## 1. Audit: Sudah vs Belum Dimaksimalkan

### Mastra

| Fitur | Status | Potensi |
|---|---|---|
| Agent + `createCodingAgent` | ✅ | — |
| `AgentController` (modes + HITL + stateSchema) | ✅ | — |
| Skills (`gas-appscript`) | ✅ | — |
| Memory: `lastMessages` + `workingMemory` | ✅ | — |
| **Observational Memory** (kompresi riwayat panjang) | ❌ | Konteks tetap ringkas untuk proyek panjang |
| **Semantic recall** | ❌ | Recall spesifikasi/utang teknis lama |
| **Goal judge** (auto-evaluasi kualitas) | ❌ | `createCodingAgent({ goal })` → auto-review hasil |
| **Task tools** (`task_write`/`task_complete`) | ⚠️ otomatis ada, tak disurfacing di UI | Daftar tugas live di UI |
| **Structured output** (spec JSON) | ❌ | Requirement analyst → spec terstruktur |
| **Sandbox execution** (`LocalSandbox`) | ❌ (hanya `LocalFilesystem`) | Preview nyata + validasi clasp/node |
| **Deploy nyata** (clasp/OAuth) | ❌ (hanya bundle) | One-click deploy + URL |
| **Browser** (`AgentBrowser`) | ❌ | Uji app ter-deploy / screenshot |
| **Streaming lanjut** (`streamUntilIdle`, background subagent) | ❌ | Review/deploy tanpa blokir chat |

### AI SDK UI + AI Elements

| Komponen | Status | Potensi |
|---|---|---|
| `Message`, `Conversation`, `Reasoning`, `ChainOfThought`, `PromptInput`, `Suggestion` | ✅ vendor | — |
| **`Tool`** | ❌ | Detail tool invocation (input/output) |
| **`Confirmation`** | ❌ | UI approval HITL (ganti kartu custom) |
| **`Plan`** | ❌ | Tampilan `submit_plan` |
| **`Queue`** | ❌ | Daftar tugas agent (task tools) |
| **`Attachments`** | ❌ | Input multimodal (gambar referensi) |
| **`FileTree`** | ❌ | Struktur file (ganti daftar custom) |
| **`CodeBlock`** (+ shiki) | ❌ | Syntax highlight di mode Code |
| **`WebPreview`** | ❌ | Preview (ganti iframe mentah) |
| **`ModelSelector`** | ❌ | Model picker (ganti `PromptInputSelect`) |
| **`Sources` / `Context` / `InlineCitation`** | ❌ | Sumber & pemakaian context |

## 2. Roadmap Fase (berdasarkan dampak)

### Fase 1 — AI Elements maksimal (UI polish, risiko rendah) — ✅ SELESAI
1. Vendor komponen: ✅ `file-tree` (dipakai mode Code), ✅ `queue` (dipakai task list); syntax highlight via `Markdown` (highlight.js, tanpa shiki); `Plan` untuk `submit_plan`; kartu HITL via `Card`.
2. Ganti kartu HITL custom → ✅ `Card` (approval) + `Plan` (submit_plan).
3. Ganti daftar file custom → ✅ `FileTree` + syntax highlight (highlight.js).
4. `WebPreview` → ditunda (butuh URL, Fase 3).
5. `Tool` → ditunda (AI SDK `ToolUIPart`-specific + shiki).
6. `ModelSelector` → ditunda (butuh cmdk).

### Fase 2 — Agent lebih cerdas (Mastra memory + goal + task) — ✅ SELESAI (kecuali structured output)
1. ✅ **Observational Memory**: aktif di `gas-memory.ts` (`model: openrouter/cohere/north-mini-code:free`, scope thread).
2. ✅ **Goal judge**: `createCodingAgent({ goal: { judge, maxRuns } })` di `gas-builder.ts` & `gas-controller.ts` (judge dikonfigurasi; `setObjective`/`session.setGoal` bisa disambung kemudian).
3. ✅ **Task tools surfacing**: `memory` ditambahkan ke backing agent → `TaskSignalProvider` aktif; event `task_write`/`task_update`/`task_complete` dirender di `Queue`.
4. ⏳ **Structured output spec**: ditunda (butuh `structuredOutput`/output Zod pada requirement analyst).

### Fase 3 — Sandbox & preview nyata — ✅ SELESAI
1. ✅ Tambah `LocalSandbox` ke `gas-workspace.ts` (`execute_command` → agent bisa validasi `node --check`/clasp).
2. ✅ `preview-gas-app` menulis `preview.html` ke workspace + mengembalikan `previewUrl`; route `GET /gas-preview/:file` menyajikan file; frontend render `<iframe src>` (via proxy Vite) alih-alih `srcDoc`.

> **Catatan**: `google.script.run` masih di-mock (membangun mini-runtime Apps Script lokal = out of scope). Sandbox `LocalSandbox` default jalan di host — isolasi (`seatbelt`/`bwrap`) untuk kode tak-terpercaya di produksi.

### Fase 4 — Deploy nyata (clasp + OAuth)
1. Tambah `@google/clasp` (CLI) atau `googleapis` (REST) + credential OAuth di `.env`.
2. Tool `deploy-gas-project` — push ke Apps Script, return URL deploy.
3. Mode `deploy` di controller menjadi benar-benar deploy (bukan sekadar bundle), tetap dengan HITL approval.

### Fase 5 — Multimodal (input gambar)
1. Vendor `Attachments` + `PromptInput` attachment.
2. `session.sendMessage({ content, files: [{ data: base64, mediaType }] })` — pakai gambar sebagai referensi bila model mendukung.

## 3. Detail Teknis (file yang disentuh)

| Fase | File | Perubahan |
|---|---|---|
| 1 | `ui/src/components/ai-elements/tool.tsx`, `confirmation.tsx`, `plan.tsx`, `queue.tsx`, `attachments.tsx`, `file-tree.tsx`, `code-block.tsx`, `web-preview.tsx` | Vendor baru |
| 1 | `ui/src/components/GasControllerChat.tsx` | Ganti HITL/file-tree/iframe dengan komponen baru |
| 1 | `ui/package.json` | + `shiki` (untuk `code-block`) |
| 2 | `src/mastra/memory/gas-memory.ts` | + `observationalMemory` |
| 2 | `src/mastra/agents/gas-builder.ts`, `controller/gas-controller.ts` | + `goal` |
| 2 | `src/mastra/controller/gas-controller.ts` | Tangkap event `task_*` |
| 2 | `ui/src/components/tools/GasSpecCard.tsx` | Kartu spec terstruktur |
| 3 | `src/mastra/workspace/gas-workspace.ts` | + `LocalSandbox` |
| 3 | `src/mastra/tools/gas-preview-tool.ts` | Server lokal / URL |
| 4 | `src/mastra/tools/gas-deploy-tool.ts` | Deploy via clasp/REST |
| 4 | `.env` + `docs` | Credential Google (tidak commit) |
| 5 | `ui/src/components/GasControllerChat.tsx` | Attachment input + files |

## 4. Risiko & Catatan

- `LocalSandbox` default jalan di host — isolasi (`seatbelt`/`bwrap`) untuk kode tak-terpercaya (lihat `docs/04` #15-#17, `skill/mastra-sandbox`).
- Deploy nyata butuh OAuth Google (client/secret/refresh token) — siapkan dulu sebelum Fase 4.
- `CodeBlock` (shiki) menambah bundle — pertimbangkan lazy-load.
- Observational Memory menjalankan background agent — pastikan model ringan.
- HITL suspension (`submit_plan`/`ask_user`) tetap via client-js; komponen `Confirmation`/`Plan` hanya mempercantik UI, bukan mengubah alur.

## 5. Verifikasi (tiap fase)

- `npm run typecheck` (root) + `tsc -b` (ui).
- Restart backend & frontend; uji alur end-to-end via `POST /gas-controller/chat` / client-js.
- Cek visual: tab Preview/Code, HITL, task list, deploy URL (Fase 4).
