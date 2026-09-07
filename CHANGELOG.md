# Changelog

Semua perubahan penting pada proyek ini didokumentasikan di sini.

Format mengikuti [Keep a Changelog](https://keepachangelog.com/id/1.1.0/), versi mengikuti [Semantic Versioning](https://semver.org/). Karena belum ada release tag, entri dikelompokkan per tanggal.

## [Unreleased]

## 2026-09-07 — Fitur BYOK (Bring Your Own Key) & Google Gemini (AI Studio)

### Added
- **Modal Pengaturan API Key (BYOK)** (`ui/src/components/SettingsModal.tsx`, `ui/src/lib/byok.ts`): Memungkinkan pengguna memasukkan API key pribadi untuk **Google Gemini (AI Studio)**, **OpenRouter**, dan **Sumopod / Custom OpenAI-compatible** tanpa menghilangkan model default bawaan sistem. Kunci tersimpan aman di browser client (`localStorage` key `bolo_byok_keys`) dan tidak pernah disimpan di database server.
- **Tombol Pengaturan (Icon Gear)**:
  - Header `AgentHome`: Tombol "Pengaturan" di samping theme toggle.
  - Header `ChatWindow`: Icon Gear di samping theme toggle untuk akses cepat dari dalam obrolan.
  - Header `GasControllerChat`: Icon Gear di samping theme toggle untuk akses cepat saat vibe coding GAS.
- **Dukungan Model Google Gemini**:
  - `google/gemini-2.5-flash` (tier Standard, badge `Google`).
  - `google/gemini-2.5-pro` (tier Extra, badge `Google`).
- **Dynamic Key Resolution Backend** (`src/mastra/index.ts`, `src/mastra/models/catalog.ts`, `src/mastra/models/sumopod.ts`):
  - Ekstrak headers `x-byok-*` (`x-byok-gemini`, `x-byok-openrouter`, `x-byok-sumopod`, `x-byok-sumopod-url`) per-request.
  - `resolveModelConfig(modelId, byok)` menyuntikkan key langsung ke instance model via `agent.__fork()` + `agent.__updateModel()`.
  - Pesan error ramah Bahasa Indonesia jika model Google Gemini dipilih tanpa memasukkan API key (status 400).
  - Klasifikasi error 401 ke kode `PROVIDER_AUTH` dengan panduan memeriksa API key di Pengaturan.
- **Badges pada Model Selector**: Tampilan badge penjelas (`Google`, `Free`) di dropdown pemilih model `PromptInputSelect`.

## 2026-09-07 — Refactor UI ala FasioPOS (home kartu agent + estetika atelier menyeluruh)

### Added
- **Home landing pemilih agent** (`ui/src/components/AgentHome.tsx`, `ui/src/lib/agents.ts`): `App.tsx` kini render landing dulu (6 kartu agent) — klik kartu → masuk `ChatWindow`, tombol ← kembali ke daftar. Kartu: header gradient gelap premium per-agent + glow radial + badge uppercase + ikon frosted + tombol frosted ArrowUpRight + footer CTA "Mulai →".
- **Metadata agent terpusat** (`ui/src/lib/agents.ts`): `AGENTS_META` (label, desc, detail, badge, tools, gradient, glow, ikon) dipakai `AgentHome`.
- **Token estetika atelier** (`ui/src/index.css`): utilitas `.shadow-atelier-xs/-atelier/-hover/-modal` (soft shadow multi-stop), `.no-scrollbar`, `.tabular-numbers`.

### Changed
- **Header chat** (`ChatWindow`, `GasControllerChat`): `bg-white/90 backdrop-blur-md`, brand box `size-9 rounded-xl bg-stone-900 shadow-atelier-xs`, badge model jadi pill stone uppercase, status dot tanpa ring, tombol util `rounded-xl active:scale-95`.
- **Nav switch agent** jadi segmented pill ala FasioPOS (`bg-stone-100/90 rounded-2xl shadow-inner p-1`; aktif `bg-white shadow-atelier-xs font-bold`).
- **Tombol kembali GAS disatukan**: bar "Semua Agent" terpisah dihapus; `GasControllerChat` terima prop `onBackHome` dan render panah ← di header seperti agent lain (tidak makan tempat).
- **Bubble & input**: bubble user `bg-white border-stone-200/80 shadow-atelier`; footer `bg-white/70`, kotak input `bg-stone-50/80 focus:bg-white focus:ring-stone-400/30 shadow-atelier-xs`; tombol kirim `rounded-xl bg-stone-900 active:scale-[0.98]`; suggestion jadi pill `rounded-xl bg-stone-100 font-bold`.
- **Kartu & progres**: base shadcn `Card` → `rounded-3xl border-stone-200/80 shadow-atelier` (otomatis menaikkan kartu HITL + Plan); `Plan` `shadow-none` → `shadow-atelier`; `Queue`/`FileTree`/`Task`/`ChainOfThought` membesar radius + shadow; trigger Reasoning jadi pill hover; kartu workflow `data-*` jadi kartu putih `rounded-2xl shadow-atelier` + badge status uppercase.
- **Markdown/kode**: blok `pre` `rounded-2xl` + border + shadow, inline code tint `#F3F1EC`, `CodeBlock` `rounded-2xl shadow-atelier`.
- **Panel preview GAS**: header kolom kanan + switcher Preview/Code segmented atelier, sidebar file `bg-white/50`, background `#F7F6F3`.
- **Polish akhir**: scrollbar editorial 5px ala FasioPOS (light + dark); tooltip shadcn jadi kartu `rounded-xl bg-stone-950 shadow-atelier`; sistem toast minimal (`Toaster.tsx` + `toast()`, kartu `stone-950 rounded-2xl shadow-atelier-modal` kanan-bawah, auto-hilang 2,6 dtk) terpasang di salin jawaban/kode + simpan checkpoint.
- **Dedup maintainability**: `ChatWindow` memakai `AGENTS_META` terpusat (hapus duplikat daftar agent); `CopyAction` diekstrak ke komponen bersama (`CopyAction.tsx`) dipakai `ChatWindow` + `GasControllerChat` (sekaligus perbaiki error-handling clipboard di GAS).
- **Pecah `GasControllerChat` (1081 → ~900 baris)**: konstanta + helper (`MODE_LABELS`, `SUGGESTIONS`, `QUICK_ACTIONS`, `toolLabel()`, `languageForPath()`, `FileInfo`) pindah ke `lib/gas.ts`; panel kanan Preview/Code pindah ke `GasPreviewPanel.tsx` (prop-driven, tanpa ubah perilaku).
- **Landing home gaya hero emerald gelap** (referensi landing VPS): `AgentHome` dibangun ulang — panel hero `rounded-[2rem] border-white/10` + glow emerald radial, headline display `Plus Jakarta Sans` (putih + abu), CTA putih, kolase kartu kaca melayang (status backend/frontend, cluster, kode, bar chart, CPU/memory/network + animasi float), trust-bar 4 sel, grid kartu agent kaca gelap hover emerald. Kartu agent disederhanakan (ikon + badge + label + detail + CTA) dengan glow emerald ala hero yang menyala saat hover.
- Dokumentasi: sinkronisasi `01-arsitektur`, `02-backend`, `03-frontend`, `04-kendala-solusi` (#28–#29), `05-index`, `README`, `AGENTS.md`.

### Fixed
- **Error chat gagal sunyi** (kredit habis tak memunculkan apa-apa): backend `POST /chat/:agentId` kini memetakan error provider via `models/provider-errors.ts` → `{ error, code }` (`INSUFFICIENT_CREDIT` 402, `RATE_LIMITED` 429, `PROVIDER_UNAVAILABLE` 503, `MODEL_NOT_FOUND` 400, `NOT_FOUND` 404); perbaiki `getAgentById` yang melempar sehingga cabang 404 mati dan selalu jadi 500 kosong. Frontend: `chatFetch` (`lib/chat-errors.ts`) melempar Error berkode → kartu `ChatErrorCard` per-tone (kredit/rate/provider/generik + chip kode + retry) + penjaga respons kosong (stream putus tanpa isi). Kode `INSUFFICIENT_CREDIT` disiapkan untuk sistem kredit BOLO kelak.

### Verified
- `npx tsc --noEmit` (ui) → OK; `npx vite build` → sukses (2436 modul, ~9–11 dtk); frontend `:3000` → 200.

## 2026-09-06 — Modernisasi UI + refactor bundle JS + izin tool 1× + dedup Code.gs

### Added
- **Font Lato + palet natural** (`ui/index.html`, `ui/src/index.css`): satu keluarga font, primer hijau lembut (oklch), grid 24px, divider halus, badge minimalis (`letter-spacing`, warna `color-mix` sadar dark-mode).
- **Badge model aktif** di header `ChatWindow` & `GasControllerChat` (`modelLabel()`) — transparansi override model Mastra.
- **ThemeToggle** (`ui/src/components/ThemeToggle.tsx`, dipakai kedua header) + script tema awal anti-FOUC di `index.html` + persist `localStorage` — varian `.dark` yang sudah ada kini terjangkau.
- **Tombol "Coba lagi"** saat error chat (`regenerate({ body: { model } })`); pesan error kini generik + detail teknis collapsible.
- **Opsi "Selalu izinkan"** di kartu approval GAS: `session.setPermissionForTool(tool, 'allow')` → auto-approve di sisa sesi (cukup izin 1×); badge `· selalu diizinkan` di langkah tool (hidrasi via `getPermissions`).
- **CodeBlock collapsible** (`Markdown.tsx`): blok kode ber-`language-*` yang panjang (>25 baris / >1500 karakter) terlipat + tombol salin; berlaku semua agen.
- **Navigasi deploy GAS**: kartu "📦 Instruksi berikutnya" ringkas (potong di marker `## Kode`), tombol "Lihat kode di panel Code", chip mengambang "Instruksi deploy".
- **Toggle Chat/Preview di mobile** + kolom chat responsif (`w-full → 340 → 380 → 420px`) + state error koneksi controller ("Muat ulang").
- **Registry highlight modular** (`ui/src/lib/highlight.ts`): `highlight.js` core + 11 bahasa; `Markdown.tsx` tanpa `rehype-highlight`/`lowlight`.
- **SSE heartbeat** backend: `withSseHeartbeat(..., 15000)` di route `/chat/:agentId` (anti-putus saat reasoning/tool lama).
- **Instruksi anti-duplikasi**: controller + `gas-builder` melarang output isi file utuh di chat (rujuk panel Preview/Code).

### Changed
- Agent switcher pindah dari footer ke **nav sticky di bawah header** (satu wrapper sticky, tanpa offset hardcoded); footer kini sticky bottom berisi PromptInput saja.
- Ikon agen emoji → ikon outline Lucide yang konsisten; avatar + empty state memakai kontainer `primary/10`.
- `useChat` memakai `throttle: 50` (batasi re-render).
- Kolom chat GAS `25%` → lebar baca nyaman; panel preview sticky + empty state konsisten.
- Vite `manualChunks` (`react/ai/md/ui/mastra-vendor`); `GasControllerChat` via `React.lazy` (chunk `@mastra/client-js` ditunda hingga agen GAS dipilih).
- Dokumentasi: sinkronisasi `01-arsitektur`, `02-backend`, `03-frontend`, `04-kendala-solusi` (#24–#27), `05-index`.

### Removed
- Dependensi `rehype-highlight` (+ transitif `lowlight` ±40 grammar) via `npm uninstall`.
- Cabang `isWorkflowAgent` yang mati di `ChatWindow.tsx` (tidak terjangkau dari daftar agen).

### Fixed
- Approval tool yang meminta izin berulang-ulang untuk tool yang sama.
- Import ganda `ThemeToggle` di `ChatWindow.tsx` (error babel `already been declared`).

### Verified
- `vite build` sukses tanpa warning chunk: initial `index` ±280 + `ai` ±185 + `md` ±178 + `ui` ±169 kB (dari monolit 1.290 kB); `mastra-vendor` ±352 + `GasControllerChat` ±27 kB lazy.
- Helper highlight lolos uji runtime node (alias `html` ok, bahasa tak dikenal → fallback polos).
- Smoke: frontend `:3000` → 200, `POST /chat/customer-service-agent` → 200.

## 2026-09-05 — GAS Builder menjadi satu agent vibe coding (ala Lovable)

### Added
- **Instruksi vibe coding di level controller** (`controller/gas-controller.ts`): agent = satu agent vibe coding GAS; aksi dulu, jelaskan singkat; di mode `build` **WAJIB** `validate-gas-code` + `preview-gas-app` setelah menulis/mengubah kode agar hasil langsung tampil di panel preview; revisi = ubah file yang ada; mode `plan` hanya bertanya bila detail penting kurang (maks 2-3 pertanyaan).
- **Quick actions** di `GasControllerChat.tsx` — chip siap-kirim: "Ubah tampilan lebih modern", "Koreksi bug", "Tambah fitur", "Siapkan deploy" (mempercepat alur prompt → preview → ubah).
- **Label mode ramah** (`MODE_LABELS`) — mode plan/build/review/deploy tampil sebagai "Merencanakan/Membangun/Meninjau/Mendesploy" di header.
- Dokumentasi: baris baru `docs/04-kendala-solusi.md` #22 (typecheck OOM di mesin padat) & #23 (konsistensi path workspace agent vs tool); gotcha AGENTS.md #7/#8/#10-#12 disempurnakan; sync `01-arsitektur`, `02-backend`, `03-frontend`, `05-index`.

### Changed
- Mode `plan` di `gas-controller`: instruksi lebih fokus (tanya singkat bila perlu, langsung `submit_plan` bila permintaan jelas) + `transitionsTo: 'build'`.
- Mode `review`: kini bisa langsung perbaiki + update preview sesuai permintaan user (bukan hanya laporan).
- Mode `deploy`: instruksi menekankan langkah demi langkah untuk user awam termasuk re-deploy setelah perubahan.

### Fixed
- Typos kecil di `gas-controller.ts` ("prapergunakan" → "perbarui").
- Dokumentasi yang tertinggal disinkronkan: skills `gas-webapp`/`gas-best-practices` (sudah lama diganti `gas-appscript`), baris vite proxy, struktur folder controller/routes di AGENTS.md & 01-arsitektur.
- Typecheck penuh kini **bersih** (mesin idle): `npm run typecheck` root OK; `ui` `npm run build` (tsc -b + vite) OK. Tiga bug tipe lama di `ui/src/components/ChatWindow.tsx` diperbaiki (hanya tipe, tanpa ubah logika): render `step.output` bertipe `unknown` dalam JSX (`&&` → `!= null &&`) dan akses `.text` di union `UIMessagePart` (`parts.find(isTextUIPart)?.text`).

### Verified
- `npm run typecheck` (root, tsc --noEmit) — lulus tanpa error.
- `ui` `npm run build` — `tsc -b && vite build` sukses (2624 modul, build ~9 dtk).

## 2026-09-05 — Improvement GAS Builder (AI Elements + Mastra lanjutan)

### Added
- **Skill baru**: `ai-elements` (`skill/ai-elements.md`) — katalog komponen AI Elements + status vendor; `appscript` (`skill/appscript.md`) — panduan lengkap Google Apps Script.
- **Agent skill**: `gas-appscript` (`src/mastra/skills/gas-appscript.ts`) menggantikan `gas-webapp` + `gas-best-practices`.
- **GasControllerChat (UI)**:
  - `PromptInput` + model selector (`PromptInputSelect`, `session.switchModel`).
  - `Reasoning` (minimize default), `ChainOfThought` (tool activity), `Suggestion` (empty state), `Conversation` (auto-scroll).
  - Panel **Preview/Code** (tab segmented) — `FileTree` + syntax highlighting (highlight.js); preview via `<iframe src>`.
  - Kartu **"Instruksi berikutnya"** di dasar chat (nama file + langkah deploy).
  - `Queue` untuk daftar tugas (task tools).
- **Mastra lanjutan**: Observational Memory, Goal judge, TaskSignalProvider (task tools).
- **Sandbox & preview nyata**: `LocalSandbox` di workspace (`execute_command`), `previewUrl` + route `GET /gas-preview/:file`.

### Changed
- `gas-bundle-tool`: `INSTRUKSI.md` kini menyertakan "Yang perlu disiapkan user" (nama spreadsheet/sheet hasil ekstraksi kode).

### Fixed
- `preview.html` tidak lagi muncul di struktur file (artefak internal dieksklusi dari `listWorkspaceFiles()`).
- Mode Code kini punya shortcut "Lihat Preview".

### Removed
- `skills/gas-webapp.ts` & `skills/gas-best-practices.ts` (digantikan `gas-appscript.ts`).

## 2026-09-04 — GAS Builder (Fase 1 & 2)

### Added
- **Agent `gas-builder`** — `createCodingAgent` + `buildBasePrompt` + instruksi domain GAS.
- **Tools**: `preview-gas-app`, `validate-gas-code`, `build-gas-bundle` + state `gas-project-store`.
- **Memory & storage**: `Memory` (working memory schema project) + `LibSQLStore` (`file:./mastra.db`).
- **Workspace**: `Workspace` + `LocalFilesystem` (`./gas-workspace`).
- **Skills**: `gas-webapp`, `gas-best-practices` (`createSkill`).
- **Subagent**: `gas-reviewer`; **Workflow**: `gas-build-workflow`.
- **AgentController `gas-controller`** — modes plan/build/review/deploy + HITL (`ask_user`/`submit_plan`/tool approval) + `stateSchema` + subagent.
- **Bridge route** `POST /gas-controller/chat` (session events → AI SDK SSE) + integrasi **`@mastra/client-js`** (HITL penuh).
- **Frontend**: entri agent `gas-builder` & `gas-controller`; Generative UI cards (`GasPreviewCard`, `GasBundleCard`, `GasValidateCard`).
- **`.gitignore`** (`.env`, `mastra.db`, `gas-workspace/`, `node_modules/`, `.mastra/`, dll).

### Changed
- Storage dari in-memory → **libSQL** (persisten).

## 2026-09-04 (awal) — Fondasi GAS Builder

### Added
- Rencana pengembangan `docs/plans/2026-09-04-gas-builder.md`.
- Deps: `@mastra/libsql`, `@mastra/memory`, `@mastra/client-js`.
