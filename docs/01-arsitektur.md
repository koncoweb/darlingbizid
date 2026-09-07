# 01 — Arsitektur Sistem

Dokumen ini menjelaskan arsitektur aplikasi Mastra yang sedang berjalan. Ditulis agar mudah dibaca manusia maupun AI agent (istilah teknis dibakukan, jalur file ditulis lengkap).

## Ringkasan Tingkat Tinggi

Aplikasi ini adalah **chatbot multi-agent** yang dibangun dengan framework **Mastra**, memakai model default via **Sumopod** (OpenAI-compatible, dengan retry) dan fallback **OpenRouter** (`:free`), serta dilengkapi fitur **BYOK (Bring Your Own Key)** untuk **Google Gemini (AI Studio)**, **OpenRouter**, dan **Sumopod/kustom**. Pengguna dapat memasukkan API key mereka sendiri melalui modal **Pengaturan** (icon Gear) tanpa menghilangkan model default bawaan. Pengguna bisa memilih LLM per tugas lewat **model selector** (dikelompokkan per tier: Standard, Extra, Super).

Arsitektur terbagi menjadi dua proses yang berjalan terpisah:

```
┌───────────────────────────┐         ┌───────────────────────────┐
│   FRONTEND (Vite + React) │  HTTP   │   BACKEND (Mastra Server) │
│   http://localhost:3000   │ ──────► │   http://localhost:4111   │
│                           │  proxy  │                           │
│   AgentHome / ChatWindow  │ /chat/* │   POST /chat/:agentId     │
│   SettingsModal (BYOK)    │ (+model)│   Headers: x-byok-*       │
│   useChat() (AI SDK v5)   │         │   6 Agent + 11 Tool       │
└───────────────────────────┘         └───────────┬───────────────┘
                                                  │ Dynamic Key & Model
                                                  │ Resolution
                                                  ▼
                                      ┌───────────────────────────────┐
                                      │  Sumopod / OpenRouter /       │
                                      │  Google Gemini (AI Studio)    │
                                      └───────────────────────────────┘
```

## Prinsip Utama

1. **Pemisahan backend & frontend** — Mastra berjalan sebagai server HTTP mandiri (port 4111), UI Vite berjalan terpisah (port 3000). Keduanya dikomunikasikan lewat API streaming.
2. **Model sebagai string & resolver dinamis** — Model ditulis dalam format `provider/model` (misal `sumopod/deepseek-v4-flash`, `google/gemini-2.5-flash`, `openrouter/cohere/north-mini-code:free`). `resolveModelConfig(modelId, byok)` memetakan model dan menyuntikkan API key dinamis dari header BYOK.
3. **Agent = unit logika** — Setiap agent punya `id`, `name`, `instructions`, `model`, dan `tools`. Agent menentukan sendiri kapan memakai tool.
4. **Tool = unit aksi** — Tool didefinisikan dengan `createTool()` (bukan objek biasa), berisi `inputSchema`/`outputSchema` (Zod) dan fungsi `execute`.
5. **BYOK (Bring Your Own Key) & Zero-Persistence Server-Side** — Kunci API milik pengguna disimpan hanya di browser client (`localStorage`, key `bolo_byok_keys`) dan dikirim lewat request header `x-byok-*`. Server backend tidak pernah menyimpan kredensial user ke database.
6. **Sumopod, OpenRouter, & Google Gemini** — Model bawaan gratis/tersedia tetap aktif, dan pengguna dapat memakai akun/kredit sendiri untuk Google AI Studio (Gemini 2.5 Flash / Pro), OpenRouter, maupun Sumopod. LLM dapat di-override per-request lewat **model selector** (tier Standard/Extra/Super).

## Komponen Backend (port 4111)

| Komponen | Lokasi | Fungsi |
|---|---|---|
| `Mastra` instance | `src/mastra/index.ts` | Titik masuk; mendaftarkan agent + workflow + storage + route custom `/chat/:agentId` (model override) |
| `mastra.config.ts` | root | Konfigurasi server (port, host, CORS) |
| Agents | `src/mastra/agents/*.ts` | 6 agent (5 umum + 1 GAS Builder) |
| Tools | `src/mastra/tools/*.ts` | 11 tool (kalkulator, datetime, spreadsheet, GAS) |
| Memory | `src/mastra/memory/*.ts` | `Memory` GAS + `LibSQLStore` |
| Workspace | `src/mastra/workspace/*.ts` | `Workspace` GAS (`LocalFilesystem`) |
| Skills | `src/mastra/skills/*.ts` | Agent Skills GAS (`createSkill`) |
| Workflows | `src/mastra/workflows/*.ts` | `gas-build-workflow` |
| Model catalog | `src/mastra/models/*.ts` | `sumopod.ts` (config model) + `catalog.ts` (tier model) |
| CLI `mastra dev` | dependency `mastra` | Menjalankan server HTTP & hot-reload |

### 6 Agent

| Agent ID | Nama | Model (modelChain) | Tools |
|---|---|---|---|
| `customer-service-agent` | Customer Service Assistant | `deepseek-v4-flash`, `gpt-4o-mini`, `gpt-5-nano` | calculator, datetime |
| `general-assistant` | General Assistant | `deepseek-v4-flash`, `gpt-4o-mini`, `gpt-5-nano` | calculator, datetime |
| `data-analyst` | Data Analyst | `deepseek-v4-pro`, `deepseek-v4-flash`, `gpt-5-nano` | calculator, datetime |
| `coding-assistant` | Coding Assistant | `deepseek-v4-pro`, `gpt-5-nano`, `gpt-4o-mini` | calculator, datetime |
| `spreadsheet-expert-agent` | Spreadsheet Expert | `deepseek-v4-flash`, `gpt-4o-mini`, `gpt-5-nano` | create-spreadsheet, excel-functions, preview-spreadsheet, export-excel |
| `gas-builder` | GAS Builder | `deepseek-v4-pro`, `gpt-5-nano`, `gpt-4o-mini` | preview-gas-app, validate-gas-code, build-gas-bundle + file tools (workspace) + subagent `gas-reviewer` + workflow `gas-build-workflow` + skills |

> **Model:** Semua agent memakai `modelChain([...])` dari `src/mastra/models/sumopod.ts` — tiap model diakses via provider `sumopod/` (dengan retry), lalu fallback `openrouter/cohere/north-mini-code:free`.

### 11 Tool

| Tool ID | File | Fungsi |
|---|---|---|
| `calculator` | `calculator-tool.ts` | Evaluasi ekspresi matematika |
| `datetime` | `datetime-tool.ts` | Waktu & zona waktu saat ini |
| `create-spreadsheet` | `spreadsheet-builder-tool.ts` | Buat/kelola spreadsheet di memori |
| `excel-functions` | `excel-function-tool.ts` | Generate/jelaskan/validasi formula Excel |
| `preview-spreadsheet` | `spreadsheet-preview-tool.ts` | Preview visual (HTML/ASCII) |
| `export-excel` | `excel-export-tool.ts` | Ekspor ke file `.xlsx` |
| `preview-gas-app` | `gas-preview-tool.ts` | Preview Web App (HTML + mock `google.script.run`) |
| `validate-gas-code` | `gas-validate-tool.ts` | Validasi statis `.gs`/`.html` |
| `build-gas-bundle` | `gas-bundle-tool.ts` | Bundle deploy: `appsscript.json` + `INSTRUKSI.md` |
| (store) | `spreadsheet-store.ts` | State spreadsheet bersama (bukan tool) |
| (store) | `gas-project-store.ts` | State project GAS + baca/tulis file workspace |

## Komponen Frontend (port 3000)

| Komponen | Lokasi | Fungsi |
|---|---|---|
| `index.html` | `ui/index.html` | HTML shell dengan `#root` + font Lato + script tema awal |
| `main.tsx` | `ui/src/main.tsx` | Bootstrap React |
| `App.tsx` | `ui/src/App.tsx` | Root: landing `AgentHome` ↔ `ChatWindow` (state selectedAgentId, modal BYOK + tombol kembali) |
| `SettingsModal.tsx` | `ui/src/components/SettingsModal.tsx` | Modal dialog BYOK: input key Google Gemini, OpenRouter, Sumopod (show/hide, simpan ke localStorage, hapus) |
| `AgentHome.tsx` | `ui/src/components/AgentHome.tsx` | Landing gelap emerald: hero + kartu kaca + tombol Pengaturan (Gear) + trust-bar + grid 6 kartu agent (metadata dari `lib/agents.ts`) |
| `ChatWindow.tsx` | `ui/src/components/ChatWindow.tsx` | UI chat utama: `useChat` + AI Elements, tombol Pengaturan di header, nav segmented atelier, badge model Google/Free, ThemeToggle, error generik + retry |
| `GasControllerChat.tsx` | `ui/src/components/GasControllerChat.tsx` | Chat GAS multi-mode (lazy): client-js + HITL "Selalu izinkan" + tombol Pengaturan di header + split-panel responsif + kartu bundle ringkas (dimuat via `React.lazy`) |
| `ThemeToggle.tsx` | `ui/src/components/ThemeToggle.tsx` | Toggle gelap/terang (dipakai kedua header) |
| `lib/byok.ts` | `ui/src/lib/byok.ts` | Helper localStorage BYOK (`bolo_byok_keys`), `getByokHeaders()`, `clearByokKey()`, `hasByokKey()` |
| `ai-elements/` | `ui/src/components/ai-elements/` | Komponen AI Elements (vendor): `Message`, `Conversation`, `Reasoning`, `ChainOfThought`, `Checkpoint`, `PromptInput`, `Suggestion` |
| `ui/` | `ui/src/components/ui/` | Base komponen shadcn/ui (`button`, `tooltip`, `collapsible`, `scroll-area`, `badge`, `select`, `separator`, `button-group`) |
| `lib/utils.ts` | `ui/src/lib/utils.ts` | Helper `cn()` (clsx + tailwind-merge) |
| `lib/agents.ts` | `ui/src/lib/agents.ts` | Metadata 6 agent terpusat (`AGENTS_META`) untuk landing |
| `lib/models.ts` | `ui/src/lib/models.ts` | Katalog model per tier (Standard/Extra/Super) + `modelLabel()` |
| `lib/highlight.ts` | `ui/src/lib/highlight.ts` | Registry highlight.js ramping (core + 11 bahasa) |
| `Markdown.tsx` | `ui/src/components/Markdown.tsx` | Render markdown + CodeBlock collapsible + salin |
| `ToolCall.tsx` | `ui/src/components/ToolCall.tsx` | Kartu tool generik (fallback) |
| `tools/` | `ui/src/components/tools/` | Generative UI per-tool (`ToolRenderer` + kartu per tool) |
| `index.css` | `ui/src/index.css` | Tailwind 4 + font Lato + palet natural + CSS variables shadcn + CSS tool cards |
| `vite.config.ts` | `ui/vite.config.ts` | Proxy `/chat` → `http://localhost:4111` + plugin Tailwind + alias `@/` + `manualChunks` (react/ai/md/ui/mastra-vendor) |

Frontend memakai pola **Agentic UI**: teks AI dirender sebagai markdown, hasil tool dirender sebagai komponen visual khusus (Generative UI), dan tampilan chat memakai **AI Elements** (di atas shadcn/ui + Tailwind 4 + React 19) — lihat `docs/03-frontend.md`.

## Alur Data (End-to-End)

1. Pengguna mengetik pesan di `ChatWindow.tsx`.
2. `useChat()` (dari `@ai-sdk/react`) mengirim `POST /chat/{agentId}` dengan `DefaultChatTransport`.
3. Vite (port 3000) mem-proxy request `/chat/*` ke backend Mastra (port 4111).
4. Route custom `/chat/:agentId` di `index.ts` menerima request (termasuk `model` opsional untuk override LLM) dan merutekan ke agent yang sesuai.
5. Agent (LLM) memproses pesan, memutuskan untuk memanggil tool bila perlu.
6. Hasil di-stream kembali dalam format AI SDK (`text-delta`, `tool-*`, dst).
7. `useChat` merekonstruksi `messages`; `ChatWindow` merender teks sebagai markdown dan hasil tool sebagai kartu Generative UI.

## Pola Streaming

Backend mengirim **Server-Sent Events (SSE)** format **AI SDK UI Message Stream v5**. Tiap chunk di-encode sebagai `data: {json}\n\n` dan diakhiri `data: [DONE]\n\n` (header `x-vercel-ai-ui-message-stream: v1`). Format chunk yang dikirim:

- `start`, `start-step` — penanda awal
- `text-start`, `text-delta`, `text-end` — token teks
- `reasoning-start`, `reasoning-delta`, `reasoning-end` — alur berpikir (bila `sendReasoning`)
- `tool-input-start`, `tool-input-delta`, `tool-input-available`, `tool-output-available` — pemanggilan tool
- `finish` — akhir respons

Frontend memakai AI SDK v5 (`useChat`) yang sudah memahami format ini. Alur konversi di backend: `agent.stream()` → `toAISdkStream(..., { from: 'agent' })` → encode SSE.

## Konfigurasi Lingkungan

File `.env` (root) menyimpan kredensial:
- `MASTRA_TOKEN` — token Mastra cloud (dari `mastra.md`)
- `OPENROUTER_API_KEY` — API key OpenRouter (fallback)
- `SUMOPOD_API_KEY` — API key Sumopod (model utama)
- `SUMOPOD_BASE_URL` — base URL Sumopod (default `https://ai.sumopod.com/v1`)

> **Penting:** File `.env` berisi secret. Jangan commit ke repository. Tidak didokumentasikan nilainya di file docs mana pun.

## Pilihan Teknologi

| Teknologi | Versi | Alasan |
|---|---|---|
| Mastra (`@mastra/core`) | 1.63.2 | Framework agent TypeScript |
| `mastra` (CLI) | 1.27.2 | Menjalankan server dev |
| `@mastra/ai-sdk` | 1.10.0 | Bridge format AI SDK |
| `@mastra/memory` | 1.x | Kelas `Memory` (working memory, observational) |
| `@mastra/libsql` | 1.x | Storage persisten `LibSQLStore` (file `mastra.db`) |
| `@mastra/client-js` | 1.43 | Klien `AgentController` (sesi + HITL) |
| Zod | 4.x | Validasi schema input/output tool |
| React | 19.x | UI (wajib untuk AI Elements) |
| Vite | 5.4 | Dev server & build frontend |
| Tailwind CSS | 4.x | Styling utility (via `@tailwindcss/vite`) |
| shadcn/ui + radix-ui | vendor | Base komponen & primitif |
| AI Elements | vendor | Komponen chat AI SDK (`Message`, `Conversation`, dll) |
| AI SDK (`ai`) | 5.x (UI) / 7.x (root) | Hook `useChat` + transport |
| ExcelJS | 4.4 | Generate file `.xlsx` |

## Diagram Ketergantungan Direktori

```
C:\projects\mastra\
├── src\mastra\          ← BACKEND (dijalankan `mastra dev`)
│   ├── index.ts         ← Mendaftarkan agent + workflow + storage + agentControllers + route (model override + /gas-controller/chat + /gas-preview/:file)
│   ├── agents\          ← 6 agent (termasuk gas-builder + gas-reviewer)
│   ├── tools\           ← 11 tool (termasuk gas-preview/validate/bundle)
│   ├── models\          ← sumopod.ts (config model) + catalog.ts (tier model)
│   ├── memory\          ← Memory + storage libSQL (gas-memory.ts)
│   ├── workspace\       ← Workspace + LocalFilesystem (gas-workspace.ts)
│   ├── skills\          ← Agent Skills (gas-appscript)
│   ├── workflows\       ← Workflow (gas-build-workflow.ts)
│   ├── controller\      ← AgentController (gas-controller.ts) — agent GAS vibe coding utama UI
│   └── routes\          ← Bridge route (gas-controller-chat.ts) + preview (gas-preview/:file)
├── ui\                  ← FRONTEND (dijalankan `vite`)
│   ├── src\
│   │   ├── components\  ← ChatWindow + GasControllerChat (lazy) + ThemeToggle + Markdown + ai-elements/ + ui/ + tools/
│   │   └── lib\         ← utils.ts + models.ts + highlight.ts
│   └── vite.config.ts
├── mastra.config.ts     ← Konfigurasi server
├── .env                 ← Secret (tidak tercommit)
└── docs\                ← Dokumentasi ini
```

## Status Saat Ini

- ✅ Backend berjalan di `http://localhost:4111` (stream `/chat/:agentId` + heartbeat SSE 15 dtk)
- ✅ Frontend berjalan di `http://localhost:3000` (chunk ter-split, tanpa warning Vite)
- ✅ Endpoint chat streaming merespons `200`
- ✅ Storage terkonfigurasi libSQL (`file:./mastra.db`) — persisten (lihat `docs/04-kendala-solusi.md` #8)
- ✅ GAS Builder = **satu agent vibe coding** (ala Lovable): `gas-controller` (AgentController plan/build/review/deploy + instruksi vibe coding + HITL via `@mastra/client-js`, izin 1× per tool via "Selalu izinkan") dengan split-panel chat + preview live; user membuat & mengubah aplikasi Apps Script hanya lewat prompt, lihat hasilnya di preview, lalu revisi via prompt. Agent `gas-builder` (createCodingAgent) tetap tersedia untuk akses API langsung.
- ✅ UI modern (2026-09-07): landing 6 kartu agent gradient gelap premium + estetika atelier menyeluruh (header/nav segmented, bubble, input, tool cards `rounded-3xl shadow-atelier`, markdown/kode, panel preview GAS) — font Lato + dark mode + CodeBlock collapsible + kartu bundle ringkas (lihat `CHANGELOG.md`).
