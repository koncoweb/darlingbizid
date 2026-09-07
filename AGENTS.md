# AGENTS.md

Panduan kerja untuk AI agent yang mengembangkan proyek ini. Baca sebelum membuat perubahan. Tujuan: membantu agent memahami konteks, menjalankan preview, memverifikasi kerja, dan berkomunikasi efektif dengan user.

## Ringkasan Proyek

**BOLO** — agent AI serba bisa (dari koncoweb). Chatbot multi-agent berbasis **Mastra** + **Sumopod/OpenRouter** (model) + **AI SDK UI** (frontend React/Vite + Tailwind 4 + AI Elements).

- Backend: Mastra server → `http://localhost:4111`
- Frontend: Vite + React → `http://localhost:3000`
- Dokumentasi lengkap: `docs/` (arsitektur, backend, frontend, kendala, index file)
- Skill agent: `skill/` (panduan domain, misal `skill/mastra-general.md`)

> **Baca dulu** `docs/01-arsitektur.md` untuk memahami gambaran besar, dan `docs/04-kendala-solusi.md` untuk menghindari error yang sudah pernah terjadi.

## Skill Agent (`skill/`)

Folder `skill/` berisi panduan domain yang bisa dimuat agent saat menangani tugas terkait.

| Skill | File | Kapan dipakai |
|---|---|---|
| Mastra General | `skill/mastra-general.md` | Membangun/mengedit/debug proyek Mastra: tool, structured output, guardrails, code mode, memory, server, AI SDK UI |
| Mastra Agent | `skill/mastra-agent.md` | Membuat/mendaftarkan/menggunakan Agent: constructor, model router, generate/stream, subagent, multi-agent |
| Mastra Workflow | `skill/mastra-workflow.md` | Membangun Workflow: createStep, createWorkflow, control flow, state, start/stream/resume |
| Mastra Harness | `skill/mastra-harness.md` | Aplikasi agent interaktif: AgentController, Session, mode, tool approval, subagent, channels |
| Mastra Memory | `skill/mastra-memory.md` | Memory: message history, Observational Memory, working memory, semantic recall, multi-user threads, scoping multi-agent |
| Mastra Subagent | `skill/mastra-subagent.md` | Multi-agent: delegasi, delegation hooks, message filtering, memory isolation, tool approval, task scoring, background subagent |
| Mastra Skills | `skill/mastra-skills.md` | Agent Skills (instruksi reusable): createSkill, inline/filesystem/dynamic skills, merging workspace skills |
| Mastra Sandbox | `skill/mastra-sandbox.md` | Sandbox & Filesystem: LocalSandbox (native isolation), remote sandbox, resolver per user/thread, background process |
| Mastra Storage | `skill/mastra-storage.md` | Storage/persistence: libSQL/PostgreSQL/MongoDB, domain storage, instance vs agent-level, composite storage, retention/prune |
| Mastra Browser | `skill/mastra-browser.md` | Browser automation: AgentBrowser (Playwright lokal), BrowserViewer (CLI lokal), screencast, recording, CDP URL — utamakan lokal daripada cloud |
| Mastra Connections | `skill/mastra-connections.md` | Connections ke sistem eksternal: MCP (MCPClient/MCPServer), A2A (A2AAgent + MastraClient), ACP (AcpAgent/createACPTool), SDK agents (Claude/Cursor/OpenAI) |
| Mastra AI SDK | `skill/mastra-ai-sdk.md` | UI Agent Mastra via AI SDK UI: chatRoute/workflowRoute/networkRoute, handleChatStream, useChat/useCompletion/useObject, Generative/Custom UI (tool/data parts, writer.custom), memory, suspend/resume, transport, AI Elements (ringkas — detail lihat skill `ai-elements`) |
| AI Elements | `skill/ai-elements.md` | Komponen AI Elements (Vercel, di atas shadcn/ui): katalog komponen (Chatbot/Code/Voice/Workflow/Utilities), status vendor, pola komposisi, PromptInput + model selector, Reasoning (defaultOpen), Tool/Task, gotcha vendor, cara men-vendor komponen baru |
| Mastra Streaming | `skill/mastra-streaming.md` | Streaming teks: ChunkType, smoothStream, MastraModelOutput, Agent.stream/streamLegacy/streamUntilIdle, Workflow stream (Run.stream/observeStream/resumeStream/timeTravelStream) |
| AppScript (GAS) | `skill/appscript.md` | Panduan lengkap Google Apps Script: V8 + manifest + trigger + kuota, Web App (doGet/doPost + google.script.run), CRUD Sheets/Docs/Drive (batch), UrlFetchApp + HttpClient eksternal, Lock/Cache/PropertiesService, JDBC, Clasp. Dipakai untuk membangun aplikasi GAS dan mengembangkan agent GAS Builder |

**Cara memakai:** sebelum mengerjakan perubahan yang menyentuh Mastra, baca skill terkait untuk pola yang benar dan menghindari gotcha. Tambahkan skill baru ke folder `skill/` dan daftarkan di tabel di atas bila domain baru muncul.

## Lingkungan (Penting!)

- **OS:** Windows, **Shell:** PowerShell 5.1.
- **Jangan** gunakan `&&`, `||`, `grep`, `head`, `ls -la` — itu bash-isme yang gagal di PowerShell.
  - `grep` → `Select-String`
  - `head -N` → `Select-Object -First N`
  - `ls -la` → `Get-ChildItem`
- Gunakan `workdir` parameter tool daripada `cd`.
- Untuk chaining: pisahkan jadi beberapa pemanggilan tool, atau pakai `;` / `if ($?) { ... }`.

## Perintah Utama

```bash
# Backend (root proyek)
npm run dev          # mastra dev → http://localhost:4111

# Frontend (folder ui)
cd ui && npm run dev # vite → http://localhost:3000

# Typecheck backend
npm run typecheck    # tsc --noEmit

# Install dependensi (root & ui terpisah)
npm install
# (untuk ui: workdir = ui)
```

## Menjalankan Preview (Penting!)

Server yang dijalankan langsung via tool akan **mati saat tool timeout**. Jalankan di background agar tetap live:

```powershell
# Backend
Start-Process -FilePath "cmd.exe" -ArgumentList "/c","npm run dev > backend.log 2>&1" `
  -WorkingDirectory "C:\projects\mastra" -WindowStyle Hidden

# Frontend
Start-Process -FilePath "cmd.exe" -ArgumentList "/c","npm run dev > frontend.log 2>&1" `
  -WorkingDirectory "C:\projects\mastra\ui" -WindowStyle Hidden
```

**Verifikasi live:**

```powershell
Get-NetTCPConnection -LocalPort 4111,3000 -State Listen
```

**Cek log:**

```powershell
Get-Content backend.log
Get-Content ui\frontend.log
```

**Uji endpoint:**

```powershell
Invoke-WebRequest -Uri "http://localhost:4111/chat/customer-service-agent" `
  -Method Post -ContentType "application/json" `
  -Body '{"messages":[{"role":"user","content":"Halo"}]}'
```

## Manajemen Proses & Terminal (Best Practice)

Server dev bersifat **long-running** — jangan menjalankannya sebagai perintah foreground (akan timeout dan mati). Kelola proses dengan sengaja.

### Prinsip Umum

1. **Satu server, satu proses.** Jangan memulai server baru jika port sudah dipakai; cek dulu, lalu matikan yang lama.
2. **Selalu redirect output ke file log** agar bisa diinspeksi (`> backend.log 2>&1`).
3. **Beri jeda** (`Start-Sleep`) setelah `Start-Process` sebelum verifikasi port, karena server butuh waktu boot.
4. **Bersihkan proses yang sudah tidak terpakai** sebelum mulai ulang, agar tidak menumpuk zombie process.

### Cek Status (sebelum menjalankan)

```powershell
# Cek apakah port 4111 (backend) dan 3000 (frontend) sudah dipakai
Get-NetTCPConnection -LocalPort 4111,3000 -State Listen -ErrorAction SilentlyContinue

# Cek proses node yang sedang jalan
Get-Process -Name node -ErrorAction SilentlyContinue | Select-Object Id, ProcessName
```

### Menjalankan (background, persistent)

```powershell
# Backend
Start-Process -FilePath "cmd.exe" -ArgumentList "/c","npm run dev > backend.log 2>&1" `
  -WorkingDirectory "C:\projects\mastra" -WindowStyle Hidden

# Frontend
Start-Process -FilePath "cmd.exe" -ArgumentList "/c","npm run dev > frontend.log 2>&1" `
  -WorkingDirectory "C:\projects\mastra\ui" -WindowStyle Hidden

# Tunggu boot, lalu verifikasi
Start-Sleep -Seconds 8
Get-NetTCPConnection -LocalPort 4111,3000 -State Listen
```

### Menghentikan (stop proses)

```powershell
# Opsi A: hentikan SEMUA proses node (hati-hati jika ada proses node lain)
Get-Process -Name node -ErrorAction SilentlyContinue | Stop-Process -Force

# Opsi B: hentikan hanya proses yang memegang port tertentu (lebih presisi)
Get-NetTCPConnection -LocalPort 4111 -State Listen -ErrorAction SilentlyContinue |
  ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }

# Opsi C: hentikan port 4111 dan 3000 sekaligus
Get-NetTCPConnection -LocalPort 4111,3000 -State Listen -ErrorAction SilentlyContinue |
  ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }
```

> **Pilih Opsi B/C** bila ada proses Node lain yang tidak boleh ikut mati. Verifikasi port sudah bebas dengan `Get-NetTCPConnection`.

### Restart (stop + start bersih)

```powershell
# 1. Hentikan proses yang memakai port target
Get-NetTCPConnection -LocalPort 4111,3000 -State Listen -ErrorAction SilentlyContinue |
  ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }

# 2. Mulai ulang backend & frontend di background
Start-Process -FilePath "cmd.exe" -ArgumentList "/c","npm run dev > backend.log 2>&1" `
  -WorkingDirectory "C:\projects\mastra" -WindowStyle Hidden
Start-Process -FilePath "cmd.exe" -ArgumentList "/c","npm run dev > frontend.log 2>&1" `
  -WorkingDirectory "C:\projects\mastra\ui" -WindowStyle Hidden

# 3. Verifikasi
Start-Sleep -Seconds 8
Get-NetTCPConnection -LocalPort 4111,3000 -State Listen
```

### Membuat Terminal Baru (untuk tugas sekali-jalan)

Untuk perintah **sekali-jalan** (bukan server long-running), jalankan langsung di tool dengan `workdir` dan `timeout` yang sesuai — tidak perlu `Start-Process`:

- `npm install` / `npm run typecheck` / `npm run build` → jalankan langsung, biarkan sampai selesai (gunakan `timeout` lebih besar bila perlu).
- Uji endpoint / verifikasi → jalankan langsung.
- Server dev → **selalu** `Start-Process` background (lihat di atas).

```powershell
# Contoh: install dependensi frontend (sekali-jalan)
# workdir = C:\projects\mastra\ui
npm install
```

### Pemulihan Jika Port Macet / Proses Zombie

```powershell
# 1. Lihat siapa yang memegang port
Get-NetTCPConnection -LocalPort 4111 -State Listen

# 2. Hentikan proses dengan PID dari kolom OwningProcess
Stop-Process -Id <PID> -Force

# 3. Pastikan port bebas
Get-NetTCPConnection -LocalPort 4111 -State Listen -ErrorAction SilentlyContinue
```

## Struktur Proyek

```
src/mastra/index.ts       ← Titik masuk backend: daftar agent + workflow + storage + route custom /chat/:agentId (model override)
src/mastra/agents/        ← Definisi agent (termasuk gas-builder + gas-reviewer)
src/mastra/tools/         ← Definisi tool (wajib createTool; termasuk gas-preview/validate/bundle)
src/mastra/models/        ← sumopod.ts (config model) + catalog.ts (tier model)
src/mastra/memory/        ← Memory + storage libSQL (gas-memory.ts)
src/mastra/workspace/     ← Workspace + LocalFilesystem (gas-workspace.ts)
src/mastra/skills/        ← Agent Skills createSkill (gas-appscript)
src/mastra/workflows/     ← Workflow (gas-build-workflow.ts)
src/mastra/controller/    ← AgentController (gas-controller.ts) — agent GAS vibe coding utama UI
src/mastra/routes/        ← Bridge route (gas-controller-chat.ts) + route preview /gas-preview/:file
ui/                       ← Frontend React 19 + Vite + Tailwind 4 + AI Elements
ui/src/components/ai-elements/  ← Komponen AI Elements (vendor): Message, Conversation, PromptInput, dst.
ui/src/components/ui/     ← Base komponen shadcn/ui
ui/src/lib/               ← utils.ts (cn) + agents.ts (metadata 6 agent) + gas.ts (konstanta/helper GAS) + models.ts (katalog model tier)
mastra.config.ts          ← Konfigurasi server (port 4111, CORS)
.env                      ← Secret (jangan commit / jangan tampilkan)
mastra.db                 ← Database libSQL (storage persisten, di-ignore git)
docs/                     ← Dokumentasi (termasuk docs/plans/ untuk rencana)
```

## Konvensi Kode

1. **Model sebagai string** — format `provider/model` (misal `sumopod/deepseek-v4-pro`, `openrouter/cohere/north-mini-code:free`). Jangan impor objek provider.
2. **Tool wajib `createTool()`** — objek biasa gagal diam-diam. Sertakan `id`, `description`, `inputSchema`, `outputSchema`, `execute`.
3. **Impor lokal pakai ekstensi** `.ts` (misal `'./agents/foo.ts'`).
4. **Schema pakai Zod** untuk `inputSchema`/`outputSchema`.
5. **Path custom route** jangan diawali `/api` (dicadangkan Mastra).
6. **Impor `.env`** dengan `import 'dotenv/config'` di `index.ts`.
7. **File baru** mengikuti pola file sejenis yang sudah ada (lihat tetangga di folder yang sama).
8. **Jangan tambah komentar** kecuali benar-benar diperlukan.

## Alur Kerja Agent

Ikuti siklus berikut untuk setiap tugas:

> **Thinking ringkas:** Jangan bertele-tele atau berlebihan menganalisis (overthinking). Rencanakan langkah secukupnya, eksekusi, lalu verifikasi. Jawab langsung ke inti — hindari bolak-balik penjelasan yang tidak perlu.

### 1. Pahami

- Baca file terkait dan konteksnya (bukan hanya file target).
- Periksa `docs/` dan konvensi di atas.
- Jika ambigu, **tanya user** sebelum menulis kode.

### 2. Kembangkan / Edit

- Lakukan perubahan minimal dan terarah.
- Pertahankan pola & gaya yang sudah ada.
- Perbarui dokumentasi terkait bila struktur/API berubah.

### 3. Verifikasi

- Jalankan typecheck / lint / build bila tersedia.
- Jalankan server & uji endpoint bila perubahan menyentuh runtime.
- Jangan berasumsi berhasil — pastikan ada bukti (output, status 200, dll).

### 4. Self-Reflect

Sebelum melapor, tanya diri sendiri:

- Apakah perubahan sesuai permintaan user?
- Apakah ada efek samping / regresi yang tak disengaja?
- Apakah saya sudah menguji jalur yang berubah?
- Apakah ada secret yang tercommit?
- Apakah dokumentasi perlu diperbarui?

Jika menemukan hal yang tidak beres (misal ada file agent yang tidak didaftarkan di `index.ts`), **sebutkan ke user** alih-alih diam-diam memperbaiki tanpa izin.

### 5. Minta Feedback User

- Laporkan hasil secara ringkas: apa yang diubah, apa yang diverifikasi, apa yang belum.
- Tanyakan apakah user ingin preview langsung atau langkah berikutnya.
- Saat ada pilihan desain (model, struktur, fitur), ajukan opsi yang jelas dan rekomendasi.

## Aturan Non-Negosiasi

- **Jangan commit / push** kecuali diminta eksplisit.
- **Jangan tampilkan atau log** isi `.env` (secret).
- **Jangan buat file baru** di luar kebutuhan; hindari membuat dokumen markdown yang tidak diminta.
- **Jangan ubah** config git / skip hook / force-push tanpa izin.
- **Jangan gunakan `eval`/`Function`** untuk input tak-tepercaya (lihat `docs/04-kendala-solusi.md`).

## Gotcha yang Sudah Diketahui

1. `mastra dev` (bukan `tsx index.ts`) — `tsx` hanya membuat instance, tidak menjalankan server.
2. `@mastra/core` dan CLI `mastra` harus versi konsisten (cek `npm ls mastra @mastra/core`).
3. Frontend memakai AI SDK **v5** (`ai@5` + `@ai-sdk/react@2`); jangan campur dengan `ai@7`.
4. Model utama Sumopod (`SUMOPOD_API_KEY`), fallback OpenRouter `:free` (bisa rate-limited/overloaded) — siapkan fallback model.
5. Storage kini **libSQL** (`file:./mastra.db`) — persisten, dikonfigurasi di `new Mastra({ storage })` (lihat `docs/04-kendala-solusi.md` #8).
6. Override model per-request **tidak** didukung `chatRoute` — pakai route custom + `__fork()` + `__updateModel()` (lihat `docs/04-kendala-solusi.md` #14).
7. Agent GAS Builder memakai `createCodingAgent()` (workspace + retry + task signals + goal judge). File workspace **ditulis agent** ke `src/mastra/public/gas-workspace/` (basePath relatif di-resolve Mastra relatif ke folder `public`), sedangkan tool GAS (`gas-project-store.ts`) membaca/menulis via `process.cwd() + '/gas-workspace'` — keduanya konsisten selama server dijalankan dari root proyek dengan cwd root (jangan mengubah cara `mastra dev` dijalankan).
8. GAS Builder di UI = **satu agent vibe coding**: `gas-controller` (`AgentController`, API beta) di `controller/gas-controller.ts` — modes plan/build/review/deploy + instruksi vibe coding di level controller (aksi dulu; **WAJIB validasi + preview** tiap build; revisi = ubah file yang ada). Frontend terhubung via `@mastra/client-js` (komponen `GasControllerChat.tsx`, HITL penuh + quick actions). Agent `gas-builder` (`agents/gas-builder.ts`) tetap terdaftar untuk akses API langsung; route bridge `POST /gas-controller/chat` (`routes/gas-controller-chat.ts`) fallback AI SDK (tanpa HITL).
9. Workspace GAS memakai `LocalSandbox` (`execute_command`) — **default jalan di host** (isolasi untuk kode tak-terpercaya). Preview via `previewUrl` + route `GET /gas-preview/:file` (file `preview.html` dieksklusi dari struktur file).
10. **Typecheck `tsc` OOM di mesin padat** — root memakai `typescript@7` (typescript-go) dan `ui/` `typescript@5.6`; dengan banyak proses node/MCP berjalan, keduanya bisa crash `out of memory`/native stack (bukan error kode). Verifikasinya: esbuild transform file yang diedit (ringan) + uji runtime (server hidup, endpoint 200). Jalankan `npm run typecheck`/`ui npm run build` saat mesin idle (lihat `docs/04-kendala-solusi.md` #22).
11. **Dev server mati saat sesi/tool putus** — backend 4111 & frontend 3000 dijalankan via `Start-Process` background (lihat "Manajemen Proses"); jika port mati, restart dengan pola yang sama.
12. **Konsistensi instruksi agent** — instruksi domain GAS (`GAS_WEBAPP_INSTRUCTIONS`) tinggal di `agents/gas-builder.ts` dan dipakai controller; saat menambah perilaku vibe coding, ubah instruksi di `controller/gas-controller.ts` (bagian `instructions` + `modes`), bukan menduplikasi di UI.
13. **Konsistensi visual UI** — token atelier di `ui/src/index.css` (`.shadow-atelier-xs/-atelier/-hover/-modal`, `.no-scrollbar`); metadata tampilan 6 agent terpusat di `ui/src/lib/agents.ts` (`AGENTS_META`). Permukaan baru wajib memakai keduanya, bukan menduplikasi daftar agent/style di komponen.
14. **Kontrak error chat** — route `/chat/:agentId` selalu mengembalikan `{ error, code }` (`src/mastra/models/provider-errors.ts`: `INSUFFICIENT_CREDIT` 402, `RATE_LIMITED` 429, `PROVIDER_UNAVAILABLE` 503, `MODEL_NOT_FOUND` 400, `NOT_FOUND` 404); `getAgentById` melempar untuk ID tak dikenal (bungkus try/catch). Frontend membaca via `chatFetch` (`ui/src/lib/chat-errors.ts`) → kartu `ChatErrorCard`.

Detail lengkap: `docs/04-kendala-solusi.md`.

## Dokumentasi

| Dokumen | Isi |
|---|---|
| `docs/01-arsitektur.md` | Arsitektur & alur data |
| `docs/02-backend.md` | Agent, tool, config |
| `docs/03-frontend.md` | UI, useChat, proxy |
| `docs/04-kendala-solusi.md` | Error + pelajaran Mastra |
| `docs/05-index-file-folder.md` | Peta file/folder |
