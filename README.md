# BOLO — Agent AI Serba Bisa

> **Agent AI serba bisa membantumu dari koncoweb** — chatbot multi-agent berbasis **Mastra** + **Sumopod/OpenRouter** + **AI Elements UI**.

## Ringkasan

| Aspek | Detail |
|---|---|
| Backend | Mastra server (port 4111) |
| Frontend | React 19 + Vite (port 3000) + Tailwind 4 + AI Elements |
| Model | Sumopod (utama) + OpenRouter `:free` (fallback); bisa dipilih per-request |
| Integrasi UI | AI SDK UI (`@mastra/ai-sdk` + `@ai-sdk/react` v5) |
| Language | TypeScript |

## Cara Menjalankan

```bash
# 1. Backend (root proyek)
npm install
npm run dev              # mastra dev → http://localhost:4111

# 2. Frontend (folder ui)
cd ui
npm install
npm run dev              # vite → http://localhost:3000
```

Buka **http://localhost:3000** di browser — landing menampilkan 6 kartu agent, klik kartu untuk mulai chat.

## Struktur Singkat

```
├── src/mastra/            # Backend: agents + tools + models + index.ts
├── ui/                    # Frontend: React 19 + Vite + Tailwind 4 + AI Elements
├── mastra.config.ts       # Konfigurasi server
├── .env                   # Secret (SUMOPOD_API_KEY, OPENROUTER_API_KEY)
└── docs/                  # Dokumentasi lengkap
```

## Agent

| ID | Nama | Model (modelChain) |
|---|---|---|
| `customer-service-agent` | Customer Service Assistant | `deepseek-v4-flash`, `gpt-4o-mini`, `gpt-5-nano` |
| `general-assistant` | General Assistant | `deepseek-v4-flash`, `gpt-4o-mini`, `gpt-5-nano` |
| `data-analyst` | Data Analyst | `deepseek-v4-pro`, `deepseek-v4-flash`, `gpt-5-nano` |
| `coding-assistant` | Coding Assistant | `deepseek-v4-pro`, `gpt-5-nano`, `gpt-4o-mini` |
| `spreadsheet-expert-agent` | Spreadsheet Expert | `deepseek-v4-flash`, `gpt-4o-mini`, `gpt-5-nano` |
| `gas-builder` | GAS Builder | `deepseek-v4-pro`, `gpt-5-nano`, `gpt-4o-mini` |

> Model memakai `modelChain([...])` dari `src/mastra/models/sumopod.ts` (provider `sumopod/` + fallback OpenRouter).

Selain itu ada **GAS Builder** — **satu agent vibe coding** ala Lovable untuk Google Apps Script: `gas-controller` (`AgentController` plan→build→review→deploy + instruksi vibe coding + HITL penuh via `@mastra/client-js`). User membuat & mengubah web app Apps Script hanya lewat prompt, melihat hasilnya di panel preview, lalu revisi via prompt/quick-action — plus bantuan deploy & debugging. Agent `gas-builder` (`createCodingAgent` + workspace + skills + memory) tetap tersedia untuk akses API langsung.

## Dokumentasi

| Dokumen | Isi |
|---|---|
| [01 — Arsitektur](docs/01-arsitektur.md) | Diagram, komponen, alur data |
| [02 — Backend](docs/02-backend.md) | Agent, tool, config, cara menambah |
| [03 — Frontend](docs/03-frontend.md) | UI, useChat, proxy, styling |
| [04 — Kendala & Solusi](docs/04-kendala-solusi.md) | Error yang pernah terjadi + pelajaran Mastra |
| [05 — Index File & Folder](docs/05-index-file-folder.md) | Daftar file/folder + fungsinya |
| [CHANGELOG](CHANGELOG.md) | Riwayat perubahan |

## Endpoint

- Chat (streaming): `POST /chat/:agentId` — body `{ messages, model? }`; `model` opsional untuk override LLM (`default` = modelChain agent)
- GAS controller (bridge AI SDK, tanpa HITL): `POST /gas-controller/chat`
- AgentController (client-js, HITL penuh): `/api/agent-controller/gas-controller/...`
- Preview aplikasi GAS: `GET /gas-preview/:file` (file workspace, mis. `preview.html`)
- Workflow bundle GAS: `POST /workflow/gas-build-workflow` — body `{ inputData: { appName? } }`
- Root API: `http://localhost:4111/api`
- Studio: `http://localhost:4111`

## Catatan Penting

- Model ditulis format `provider/model` (misal `sumopod/deepseek-v4-pro`, `openrouter/...:free`); API key di-resolve dari `.env`.
- Katalog model & tier (Standard/Extra/Super) ada di `src/mastra/models/catalog.ts` (backend) dan `ui/src/lib/models.ts` (frontend).
- Tool **wajib** pakai `createTool()`; objek biasa gagal diam-diam.
- Path custom route **jangan** diawali `/api` (dicadangkan Mastra).
- Storage libSQL persisten (`file:./mastra.db`) — lihat `docs/04-kendala-solusi.md` #8.

## Lisensi

MIT
