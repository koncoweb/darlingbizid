# 05 — Index File, Folder & Fungsinya

Daftar lengkap file dan folder proyek beserta fungsinya. Folder yang diabaikan (`node_modules`, `.mastra`, `output`, `dist`, `.git`) tidak didaftarkan kecuali relevan.

## Root Proyek (`C:\projects\mastra`)

| Path | Jenis | Fungsi |
|---|---|---|
| `package.json` | file | Definisi proyek backend: nama, script, dependensi |
| `package-lock.json` | file | Lockfile npm untuk reproduksi install |
| `tsconfig.json` | file | Konfigurasi TypeScript backend |
| `mastra.config.ts` | file | Konfigurasi server Mastra (port 4111, CORS) |
| `.env` | file | Secret: `MASTRA_TOKEN`, `OPENROUTER_API_KEY` (tidak tercommit) |
| `mastra.md` | file | Catatan setup Mastra cloud (dari onboarding) |
| `README.md` | file | Dokumentasi utama / hub dokumen |
| `CHANGELOG.md` | file | Riwayat perubahan (Keep a Changelog) |
| `Continue` | file | Catatan/dev log (isi bebas) |
| `backend.log` | file | Log output server backend (dari `Start-Process`) |
| `preview-server.ts` | file | Script tes backend: cetak info agent & uji kueri |
| `run-ai-sdk.ts` | file | Script CLI uji agent via `agent.generate()` |
| `run-mastra-server.ts` | file | Script CLI uji agent dengan output detail tool |

## Folder `src/` (Kode Backend)

| Path | Fungsi |
|---|---|
| `src/mastra/index.ts` | **Titik masuk backend.** Mendaftarkan agent + workflow + storage + `agentControllers` + route custom `POST /chat/:agentId` (model override) + `POST /gas-controller/chat` |

### `src/mastra/agents/`

| Path | Agent ID | Fungsi |
|---|---|---|
| `customer-service.ts` | `customer-service-agent` | Layanan pelanggan |
| `general-assistant.ts` | `general-assistant` | Asisten serbaguna |
| `data-analyst.ts` | `data-analyst` | Analis data detail |
| `coding-assistant.ts` | `coding-assistant` | Asisten pemrograman |
| `spreadsheet-expert.ts` | `spreadsheet-expert-agent` | Ahli spreadsheet: buat/isi/preview/export `.xlsx` + formula |
| `gas-builder.ts` | `gas-builder` | GAS Builder: bangun Web App Apps Script (HTMLService) via `createCodingAgent` + `buildBasePrompt` + skills + workspace |
| `gas-reviewer.ts` | `gas-reviewer` | Subagent reviewer kode Apps Script |

### `src/mastra/tools/`

| Path | Tool ID | Fungsi |
|---|---|---|
| `calculator-tool.ts` | `calculator` | Evaluasi ekspresi matematika |
| `datetime-tool.ts` | `datetime` | Waktu & zona waktu |
| `spreadsheet-store.ts` | — | State spreadsheet global + schema Zod |
| `spreadsheet-builder-tool.ts` | `create-spreadsheet` | Buat/kelola spreadsheet (sel, sheet, styling) |
| `excel-function-tool.ts` | `excel-functions` | Generate/jelaskan/validasi/terapkan formula |
| `spreadsheet-preview-tool.ts` | `preview-spreadsheet` | Preview HTML/ASCII |
| `excel-export-tool.ts` | `export-excel` | Ekspor ke `.xlsx` via ExcelJS |
| `gas-project-store.ts` | — | State project GAS + helper baca/tulis file workspace |
| `gas-preview-tool.ts` | `preview-gas-app` | Preview Web App (HTML + mock `google.script.run`) |
| `gas-validate-tool.ts` | `validate-gas-code` | Validasi statis `.gs`/`.html` |
| `gas-bundle-tool.ts` | `build-gas-bundle` | Bundle deploy: `appsscript.json` + `INSTRUKSI.md` |

### `src/mastra/models/`

| Path | Fungsi |
|---|---|
| `sumopod.ts` | Config model Sumopod: `sumopodModel()`, `sumopodFallback()`, `modelChain()` + fallback OpenRouter |
| `catalog.ts` | Katalog model per tier (`MODEL_TIERS`, `MODEL_CATALOG`) + `resolveModelConfig()` untuk override LLM |
| `provider-errors.ts` | Klasifikasi error provider → `{ code, status, message }` ID (`INSUFFICIENT_CREDIT` 402, `RATE_LIMITED` 429, `PROVIDER_UNAVAILABLE` 503, dst.) |

### `src/mastra/memory/`

| Path | Fungsi |
|---|---|
| `gas-memory.ts` | `Memory` GAS (working memory schema project) + `LibSQLStore` (`gasStorage`) |

### `src/mastra/workspace/`

| Path | Fungsi |
|---|---|
| `gas-workspace.ts` | `Workspace` + `LocalFilesystem` (`./gas-workspace`) untuk file proyek GAS |

### `src/mastra/skills/`

| Path | Skill | Fungsi |
|---|---|---|
| `gas-appscript.ts` | `gas-appscript` | Panduan lengkap GAS (V8/manifest/trigger, Web App, CRUD Workspace, HttpClient eksternal, Lock/Cache/PropertiesService, JDBC, Clasp) — instruksi + references |

### `src/mastra/workflows/`

| Path | Workflow ID | Fungsi |
|---|---|---|
| `gas-build-workflow.ts` | `gas-build-workflow` | Pipeline bundle → export (dipakai supervisor sebagai tool) |

### `src/mastra/controller/`

| Path | Fungsi |
|---|---|
| `gas-controller.ts` | `AgentController` GAS **vibe coding** (modes plan/build/review/deploy + instruksi vibe coding ala Lovable di level controller: WAJIB validasi+preview tiap build + stateSchema + subagents + tool approval) — agent GAS utama di UI |

### `src/mastra/routes/`

| Path | Fungsi |
|---|---|
| `gas-controller-chat.ts` | Bridge route `/gas-controller/chat`: mapping session events → AI SDK SSE |

## Folder `ui/` (Frontend)

| Path | Fungsi |
|---|---|
| `ui/package.json` | Definisi proyek frontend (React 19 + Vite + AI SDK v5 + Tailwind 4) |
| `ui/package-lock.json` | Lockfile npm frontend |
| `ui/vite.config.ts` | Konfigurasi Vite: port 3000 + proxy `/chat`, `/gas-controller`, `/gas-preview`, `/workflow`, `/api` → 4111 + plugin Tailwind + alias `@/` + `manualChunks` (react/ai/md/ui/mastra-vendor) |
| `ui/tsconfig.json` | Referensi ke tsconfig.app/node |
| `ui/tsconfig.app.json` | TS config app (path alias `@/*` → `src/*`) |
| `ui/tsconfig.node.json` | TS config vite.config |
| `ui/components.json` | Config shadcn/ui (new-york, alias) |
| `ui/index.html` | HTML shell, memuat `#root` + font Lato + script tema awal (anti-FOUC) |
| `ui/README.md` | Ringkasan frontend |
| `ui/frontend.log` | Log output dev server frontend |
| `ui/src/main.tsx` | Bootstrap React (`createRoot` + render `<App/>`) |
| `ui/src/App.tsx` | Root: state `selectedAgentId` — `null` = landing `AgentHome`, terisi = `ChatWindow` (+ tombol kembali) |
| `ui/src/index.css` | Tailwind 4 + CSS variables shadcn + token atelier (`.shadow-atelier-*`, `.no-scrollbar`, `.tabular-numbers`) + CSS tool cards |
| `ui/src/lib/utils.ts` | Helper `cn()` (clsx + tailwind-merge) |
| `ui/src/lib/byok.ts` | Helper localStorage BYOK (`bolo_byok_keys`), `getByokHeaders()`, `saveByokKeys()`, `clearByokKey()`, `hasByokKey()` |
| `ui/src/lib/chat-errors.ts` | `chatFetch` (fetch wrapper Error berkode) + `getChatErrorInfo()` (judul/deskripsi per-tone) |
| `ui/src/lib/agents.ts` | Metadata 6 agent terpusat (`AGENTS_META`: label, desc, badge, tools, gradient, glow, ikon) |
| `ui/src/lib/gas.ts` | Konstanta + helper GAS terpusat (`MODE_LABELS`, `SUGGESTIONS`, `QUICK_ACTIONS`, `toolLabel()`, `languageForPath()`, tipe `FileInfo`) |
| `ui/src/lib/models.ts` | Katalog model per tier (Standard/Extra/Super) + Google Gemini + `DEFAULT_MODEL` + `modelLabel()` |
| `ui/src/lib/highlight.ts` | Registry highlight.js ramping (core + 11 bahasa) + `highlightCode()`/`isSupportedLanguage()`/`SUPPORTED_LANGUAGES` |
| `ui/src/components/AgentHome.tsx` | Landing gelap emerald: hero + kolase kartu kaca + tombol Pengaturan (Gear) + trust-bar + grid kartu agent (prop `onPick`) |
| `ui/src/components/SettingsModal.tsx` | Modal pengaturan API Key BYOK: input Google Gemini, OpenRouter, Sumopod (show/hide, simpan ke localStorage, hapus kunci) |
| `ui/src/components/Toaster.tsx` | Toast minimal: `toast()` + stack kanan-bawah (dipasang di `App.tsx`) |
| `ui/src/components/CopyAction.tsx` | Tombol salin jawaban bersama (dipakai `ChatWindow` + `GasControllerChat`) |
| `ui/src/components/ChatErrorCard.tsx` | Kartu error chat berkode per-tone + tombol retry |
| `ui/src/components/ChatWindow.tsx` | **UI chat utama**: `useChat` + headers BYOK, tombol Pengaturan (Gear) di header, nav segmented atelier, badge model Google/Free, ThemeToggle, tombol ← kembali, error generik + retry, render pesan + kartu workflow |
| `ui/src/components/GasControllerChat.tsx` | Chat GAS vibe coding: `@mastra/client-js` (lazy) + HITL + tombol Pengaturan (Gear) di header + ChainOfThought + PromptInput (model selector Google/badge) + quick actions |
| `ui/src/components/GasPreviewPanel.tsx` | Panel kanan GAS: header + switcher segmented Preview/Code + iframe preview + FileTree + viewer kode (prop: mode, fileTree, seleksi) |
| `ui/src/components/ThemeToggle.tsx` | Toggle gelap/terang (persist `localStorage`, dipakai kedua header) |
| `ui/src/components/Markdown.tsx` | Render markdown (react-markdown + registry highlight + CodeBlock collapsible + tombol salin) |
| `ui/src/components/ToolCall.tsx` | Kartu tool generik (fallback) |
| `ui/src/components/ai-elements/message.tsx` | `Message`, `MessageContent`, `MessageResponse`, `MessageActions/Action` |
| `ui/src/components/ai-elements/conversation.tsx` | `Conversation`, `ConversationContent`, `ConversationEmptyState`, `ConversationScrollButton`, `ConversationDownload` |
| `ui/src/components/ai-elements/reasoning.tsx` | `Reasoning`, `ReasoningTrigger`, `ReasoningContent` |
| `ui/src/components/ai-elements/chain-of-thought.tsx` | `ChainOfThought` + langkah progres (complete/active/pending) |
| `ui/src/components/ai-elements/plan.tsx` | `Plan`, `PlanHeader`, `PlanTitle`, `PlanDescription`, `PlanTrigger`, `PlanContent` (kartu rencana eksekusi) |
| `ui/src/components/ai-elements/task.tsx` | `Task`, `TaskTrigger`, `TaskContent`, `TaskItem`, `TaskItemFile` (daftar tugas collapsible) |
| `ui/src/components/ai-elements/shimmer.tsx` | `Shimmer` (animasi loading) |
| `ui/src/components/ai-elements/checkpoint.tsx` | `Checkpoint` (titik kembali percakapan) |
| `ui/src/components/ai-elements/prompt-input.tsx` | `PromptInput`, `PromptInputTextarea`, `PromptInputFooter`, `PromptInputSubmit`, `PromptInputSelect*` |
| `ui/src/components/ai-elements/suggestion.tsx` | `Suggestions`, `Suggestion` |
| `ui/src/components/ai-elements/file-tree.tsx` | `FileTree`, `FileTreeFolder`, `FileTreeFile`, `FileTreeIcon`, `FileTreeName` (struktur file mode Code) |
| `ui/src/components/ai-elements/queue.tsx` | `Queue`, `QueueSection*`, `QueueList`, `QueueItem*` (daftar tugas/progres) |
| `ui/src/components/ui/button.tsx` | Base shadcn Button |
| `ui/src/components/ui/button-group.tsx` | Base shadcn ButtonGroup |
| `ui/src/components/ui/badge.tsx` | Base shadcn Badge |
| `ui/src/components/ui/card.tsx` | Base shadcn Card |
| `ui/src/components/ui/collapsible.tsx` | Base shadcn Collapsible |
| `ui/src/components/ui/scroll-area.tsx` | Base shadcn ScrollArea |
| `ui/src/components/ui/select.tsx` | Base shadcn Select |
| `ui/src/components/ui/separator.tsx` | Base shadcn Separator |
| `ui/src/components/ui/tooltip.tsx` | Base shadcn Tooltip |
| `ui/src/components/tools/ToolRenderer.tsx` | Dispatcher Generative UI: nama tool → kartu khusus/fallback |
| `ui/src/components/tools/ToolCardShell.tsx` | Shell kartu status-aware (loading/error/selesai) |
| `ui/src/components/tools/CalculatorCard.tsx` | Kartu kalkulator |
| `ui/src/components/tools/DateTimeCard.tsx` | Kartu tanggal/waktu/zona waktu |
| `ui/src/components/tools/SpreadsheetCard.tsx` | Kartu preview & export spreadsheet |
| `ui/src/components/tools/SpreadsheetBuilderCard.tsx` | Kartu penyusunan spreadsheet (collapse aktivitas) |
| `ui/src/components/tools/FormulaCard.tsx` | Kartu formula Excel |
| `ui/src/components/tools/GasPreviewCard.tsx` | Kartu preview Web App (iframe `srcDoc`) |
| `ui/src/components/tools/GasBundleCard.tsx` | Kartu bundle deploy (manifest + instruksi) |
| `ui/src/components/tools/GasValidateCard.tsx` | Kartu hasil validasi kode GAS |
| `ui/src/components/tools/spreadsheet-ui.tsx` | Helper grid & tipe spreadsheet (dipakai bersama) |

## Folder `docs/` (Dokumentasi)

| Path | Fungsi |
|---|---|
| `docs/01-arsitektur.md` | Arsitektur sistem (diagram, komponen, alur data) |
| `docs/02-backend.md` | Dokumentasi sistem backend |
| `docs/03-frontend.md` | Dokumentasi sistem frontend |
| `docs/04-kendala-solusi.md` | Kendala, solusi, dan pelajaran |
| `docs/05-index-file-folder.md` | File ini: index file & folder |
| `docs/plans/` | Rencana pengembangan (mis. `2026-09-04-gas-builder.md`, `2026-09-05-gas-builder-improvement.md`) |

## Folder Lain (Diabaikan dari SCM)

| Path | Fungsi |
|---|---|
| `node_modules/` | Dependensi terinstall (dihasilkan `npm install`) |
| `.mastra/` | Output bundle dev Mastra (dihasilkan `mastra dev`) |
| `output/` | Folder output file `.xlsx` hasil `export-excel` |
| `mastra.db` | Database libSQL (storage persisten, dihasilkan runtime) |
| `src/mastra/public/gas-workspace/` | File proyek GAS yang dihasilkan agent (Code.gs, Index.html, dsb.) |
| `ui/dist/` | Hasil build produksi frontend (dihasilkan `npm run build`) |
| `ui/node_modules/` | Dependensi frontend terinstall |

## Peta Alur File Utama

```
index.html (ui) ──► main.tsx ──► App.tsx ──► AgentHome.tsx (landing kartu agent, onPick)
                                      │
                                      └──► ChatWindow.tsx ──► useChat (AI SDK v5)
                                                                    │
                                                           proxy /chat (vite)
                                                                   │
                                                    ┌──────────────▼──────────────┐
src/mastra/index.ts ◄── POST /chat/:agentId (+model)   Mastra Server (port 4111)
                                                    └──────────────┬──────────────┘
                                                                   │
                                              Agent (LLM) ◄──► Tool (createTool)
                                                                   │
                                                          OpenRouter (API key)
```

## Cara Menavigasi Dokumen Ini untuk AI Agent

- Butuh memahami **keseluruhan** → mulai dari `01-arsitektur.md`.
- Butuh memahami **backend/agent/tool** → `02-backend.md`.
- Butuh memahami **UI/frontend** → `03-frontend.md`.
- Butuh **debug/mengatasi error** → `04-kendala-solusi.md`.
- Butuh **mencari file/folder tertentu** → file ini (`05-index-file-folder.md`).
