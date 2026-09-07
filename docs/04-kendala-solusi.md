# 04 — Kendala, Solusi & Pelajaran

Dokumen ini mencatat kendala yang ditemui selama pengembangan, solusi yang diterapkan, dan pelajaran umum tentang framework **Mastra** serta tooling pendukung. Berguna untuk debugging di masa depan dan sebagai referensi bagi AI agent.

## 1. Server Backend Tidak Berjalan (Port 4111 Tidak Mendengar)

**Kendala:** Setelah menjalankan `npm run dev`, port 4111 tidak muncul di `Get-NetTCPConnection`.

**Penyebab:** Script `dev` awalnya adalah `npx tsx src/mastra/index.ts`, yang hanya **membuat instance `Mastra`** tetapi **tidak memulai server HTTP**.

**Solusi:**
1. Install CLI `mastra` (`npm install mastra`).
2. Ubah script `dev` menjadi `mastra dev` di `package.json`.
3. Tambah `mastra.config.ts` untuk konfigurasi port/CORS.

**Pelajaran:** `new Mastra({...})` adalah *definisi konfigurasi*, bukan *server yang berjalan*. Untuk server HTTP mandiri, gunakan CLI `mastra dev` (atau integrasi framework seperti Next.js/Hono).

---

## 2. Versi `@mastra/core` Tidak Cocok dengan CLI `mastra`

**Kendala:** Menjalankan `mastra dev` gagal dengan error:
```
SyntaxError: The requested module '@mastra/core/logger' does not provide an export named 'buildLogRecordData'
```

**Penyebab:** `@mastra/core` terpasang versi lama (1.57.0) sedangkan CLI `mastra@1.27.2` beserta `@mastra/loggers` membutuhkan versi lebih baru.

**Solusi:**
```bash
npm install @mastra/core@latest @mastra/ai-sdk@latest
```
Setelah update, semua sub-package ter-dedupe ke `@mastra/core@1.63.2`.

**Pelajaran:** Ketika menginstall CLI `mastra`, pastikan `@mastra/core` ikut diperbarui ke versi terbaru agar konsisten. Selalu cek dengan `npm ls mastra @mastra/core`.

---

## 3. Path Custom Route Dilarang Diawali `/api`

**Kendala:** Server error:
```
Custom API route "/api/chat/:agentId" must not start with "/api" — that path is reserved for built-in Mastra routes.
```

**Penyebab:** `/api` adalah prefix yang dicadangkan untuk route bawaan Mastra.

**Solusi:** Ubah path dari `/api/chat/:agentId` menjadi `/chat/:agentId`, lalu sesuaikan proxy frontend dari `/api` ke `/chat`.

**Pelajaran:** Jangan gunakan prefix `/api` untuk custom route. Gunakan prefix lain (misal `/chat`, `/custom`) dan samakan di proxy frontend.

---

## 4. Versi AI SDK Tidak Cocok (Backend vs Frontend)

**Kendala:** Frontend gagal compile/run; kode mencampur API lama (`api` string, `sendMessage(string)`) dan API baru (`DefaultChatTransport`, `message.parts`).

**Penyebab:** Folder `ui` awalnya memakai `ai@3` / `@ai-sdk/react@0.0.58` (API lama) padahal `@mastra/ai-sdk` menghasilkan stream **v5**.

**Solusi:**
```bash
cd ui
npm install ai@5 @ai-sdk/react@2
```
Tulis ulang `ChatWindow.tsx` memakai API v5:
- `useChat({ transport: new DefaultChatTransport({ api }) })`
- `sendMessage({ text })` (objek, bukan string)
- baca `message.parts` (bukan `message.content`)

**Pelajaran:** Format stream AI SDK punya versi (v4/v5/v6/v7). `@mastra/ai-sdk` default ke v5. Selaraskan versi `ai` + `@ai-sdk/react` di frontend dengan versi yang dihasilkan backend.

---

## 5. Proses Dev Server Mati Saat Tool CLI Timeout

**Kendala:** Menjalankan `npm run dev` lewat tool CLI membuat proses mati saat timeout tool tercapai, sehingga server tidak "live".

**Solusi:** Jalankan server di background memakai `Start-Process`:
```powershell
Start-Process -FilePath "cmd.exe" -ArgumentList "/c","npm run dev > backend.log 2>&1" `
  -WorkingDirectory "C:\projects\mastra" -WindowStyle Hidden
```
Lalu verifikasi dengan `Get-NetTCPConnection -LocalPort 4111 -State Listen`.

**Pelajaran:** Di lingkungan yang membunuh proses foreground saat timeout, gunakan background process dengan redirect log ke file untuk inspeksi.

---

## 6. PowerShell Tidak Mendukung `&&` dan Utilitas Unix

**Kendala:** Perintah seperti `cd x && npm install`, `grep`, `head`, `ls -la` gagal di shell PowerShell.

**Solusi:**
- Gunakan `workdir` (parameter tool) daripada `cd`.
- Ganti `grep` → `Select-String`, `head` → `Select-Object -First`, `ls -la` → `Get-ChildItem`.
- Untuk chaining: pisahkan menjadi beberapa pemanggilan tool, atau pakai `;`/`if ($?) {}`.

**Pelajaran:** Selalu asumsikan shell adalah PowerShell 5.1 di Windows; hindari sintaks bash-isme (`&&`, `||`, `grep`, `ls -la`).

---

## 7. OpenRouter Model Gratis Sering Rate-Limited / Overloaded

**Kendala:** Panggilan ke `openrouter/poolside/laguna-s-2.1:free` dan `nvidia/nemotron-3-ultra-550b-a55b:free` gagal dengan HTTP 429 (rate-limited) atau 502 (upstream overloaded).

**Solusi:** Berganti ke model gratis yang lebih stabil: `openrouter/cohere/north-mini-code:free`. Menambahkan fallback/retry bila perlu.

**Pelajaran:**
- Model `:free` di OpenRouter berbagi pool dan tidak dijamin ketersediaan.
- Siapkan strategi fallback model, atau gunakan API key berbayar untuk stabilitas produksi.
- Perhatikan error 429 (`isRetryable`) untuk implementasi retry dengan backoff.

---

## 8. Storage In-Memory Tidak Persisten

**Kendala:** Warning saat startup:
```
No `storage` configured on Mastra — falling back to an in-memory store.
```

**Dampak:** Riwayat percakapan dan state spreadsheet hilang saat restart; tidak aman multi-user.

**Solusi (sudah diterapkan):** Tambah storage adapter persisten `@mastra/libsql`:
```bash
npm install @mastra/libsql @mastra/memory
```
lalu konfigurasikan `storage` di `Mastra` (lihat `src/mastra/memory/gas-memory.ts` dan `src/mastra/index.ts`):
```typescript
import { LibSQLStore } from '@mastra/libsql'
const storage = new LibSQLStore({ id: 'gas-storage', url: 'file:./mastra.db' })
export const mastra = new Mastra({ storage, /* ... */ })
```
File `mastra.db` di-ignore dari git (`.gitignore`).

**Pelajaran:** Untuk produksi, selalu konfigurasi storage persisten. In-memory hanya untuk development/tes.

---

## 9. Keamanan Tool `calculator` (Evaluasi `Function`)

**Kendala/Risiko:** `calculator-tool.ts` memakai `Function('return (...)' )()` yang mengeksekusi kode arbitrer.

**Risiko:** Potensi code injection jika input dari pengguna tidak tersanitasi.

**Rekomendasi:** Ganti dengan parser ekspresi aman (misal `mathjs` atau parser manual) untuk lingkungan produksi.

**Pelajaran:** Hindari `eval`/`Function` pada input tak-terpercaya. Gunakan library evaluasi ekspresi yang aman.

---

## 10. Switch Agent Tidak Berefek (useChat Tidak Membuat Ulang Chat)

**Kendala:** Klik tombol switch agent tidak mengubah apa pun; percakapan tetap ke agent awal.

**Penyebab:** `useChat` di `@ai-sdk/react@2` membuat instance `Chat` hanya sekali (via `useRef`) dan hanya membuat ulang jika opsi `id` berubah. Mengubah `transport.api` (path `/chat/:agentId`) saat render **tidak** membuat ulang chat, sehingga request tetap ke agent awal.

**Solusi:** Tambahkan `id: agentId` pada `useChat`:
```ts
useChat({
  id: agentId,
  transport: new DefaultChatTransport({ api: `/chat/${agentId}` }),
})
```
Dengan `id`, chat baru dibuat setiap `agentId` berubah (riwayat ikut di-reset).

**Pelajaran:** Di AI SDK v5, `useChat` tidak reaktif terhadap perubahan `transport`. Kunci ulang chat dengan `id` bila ingin mengganti endpoint/agent secara dinamis.

---

## 11. Migrasi CSS Custom → Tailwind 4 (AI Elements)

**Konteks:** Awalnya frontend memakai **CSS custom** (tanpa Tailwind), sehingga kelas utilitas Tailwind (`bg-primary`, `px-3`, `text-sm`) tidak berefek apa pun.

**Perubahan:** Demi mengadopsi **AI Elements** (butuh Tailwind 4 + shadcn/ui), frontend di-migrasi ke Tailwind CSS 4:
- `@import "tailwindcss"` + plugin `@tailwindcss/vite`.
- CSS variables shadcn (`:root`/`.dark` oklch) dipetakan ke token Tailwind via `@theme inline`.
- CSS custom yang masih dipakai (kartu tool & markdown: `.tool-card`, `.markdown-body`, `.ss-grid`, `.formula-*`, dst.) tetap dipertahankan di `index.css`, tapi memakai CSS variables shadcn (`--primary`, `--muted`, `--border`) agar konsisten dengan tema.

**Pelajaran:** Setelah migrasi, proyek **memakai Tailwind 4**. Jangan lagi menulis kelas CSS custom untuk komponen baru bila Tailwind mencukupi; gunakan utility Tailwind + token shadcn.

---

## 12. Error 500 "Agent not found" Setelah Menambah Agent

**Kendala:** Setelah menambah agent baru, `POST /chat/:agentId` mengembalikan HTTP 500 dengan error `Agent with id <id> not found`.

**Penyebab:** Server dev (`mastra dev`) masih berjalan dengan bundle lama (`.mastra/output`) yang belum memuat agent baru. Hot-reload tidak selalu me-reload instance `Mastra`.

**Solusi:** Restart backend sepenuhnya (stop proses di port 4111, lalu `npm run dev`). Pastikan tidak ada proses `mastra dev` lama yang menyangkut — cek `Get-Process node` dan port. Lihat `AGENTS.md` bagian "Manajemen Proses".

**Pelajaran:** Setelah menambah/mengubah registrasi agent di `index.ts`, selalu restart backend, bukan mengandalkan hot-reload.

---

## 13. File Orphan `src/components/ChatWindow.tsx` Membuat Typecheck Gagal

**Kendala:** `npm run typecheck` (root) gagal dengan banyak error JSX/React, padahal kode backend benar.

**Penyebab:** Ada file orphan `src/components/ChatWindow.tsx` (salinan lama UI dengan API lama `/api/...` dan `initialMessages`) yang ikut ter-include oleh `tsconfig.json` (`include: ["src/**/*"]`), dan root tidak punya `@types/react`.

**Solusi:** Hapus file orphan (dan folder `src/components`). UI aktif ada di `ui/src`.

**Pelajaran:** Cek `src/` untuk file tidak terpakai yang bisa ikut ter-typecheck. Root tsconfig meng-include semua `src/**/*`.

---

## 14. Override Model Per-Request Tidak Ada di `chatRoute`

**Kendala:** Ingin memilih LLM per request (model selector), tapi `chatRoute`/`handleChatStream` **tidak** menerima `model` di body — `AgentExecutionOptions` (param public `agent.stream`/`generate`) tidak punya field `model` (hanya `InnerAgentExecutionOptions` internal).

**Solusi:** Buat **route custom** dengan `registerApiRoute` dan pakai API internal agent:
```ts
const baseAgent = mastra.getAgentById(agentId)
const agent = baseAgent.__fork()          // clone agent
agent.__updateModel({ model: resolveModelConfig(model) })  // ganti model
const result = await agent.stream(messages)                // MastraModelOutput
const stream = toAISdkStream(result, { from: 'agent' })    // konversi ke stream v5
return new Response(encodeSse(stream), { headers: { 'x-vercel-ai-ui-message-stream': 'v1', ... } })
```
- `__fork()` + `__updateModel()` adalah method public bertanda `__` (internal), tapi bisa dipakai.
- Encode SSE manual: tiap chunk `data: {json}\n\n` + akhiran `data: [DONE]\n\n`, header `content-type: text/event-stream`.
- `agent.stream(messages)` menerima `messages` UIMessage v5 langsung (format `MessageListInput` menerimanya).

**Pelajaran:** Untuk override model/instruksi per-request di Mastra, gunakan `__fork()` + `__updateModel()` + route custom, karena public execution options tidak menyediakannya.

---

## 15. AgentController (Beta) Tidak Punya Route AI SDK Bawaan

**Kendala:** `AgentController` (dari `@mastra/core/agent-controller`, API beta) tidak terintegrasi dengan AI SDK `chatRoute`/`toAISdkStream`. Endpointnya ada di `/api/agent-controller/<key>/...` (singular), bukan `/api/agent-controllers`.

**Dampak:** Tidak bisa langsung pakai `useChat` di frontend; interaksi HITL (`ask_user`/`submit_plan` suspension, tool approval) butuh sesi persisten.

**Solusi:**
1. Frontend pakai **`@mastra/client-js`** (`MastraClient({ baseUrl: '' })` + proxy Vite `/api` → 4111): `session.create()`, `session.subscribe()`, `session.sendMessage()`, `session.approveTool()`, `session.respondToToolSuspension()`.
2. Alternatif tanpa HITL: bridge route `POST /gas-controller/chat` (`routes/gas-controller-chat.ts`) yang memetakan session events → AI SDK SSE.
3. Kunci registrasi = **key** di `agentControllers` (bukan `id` controller) — samakan agar tidak bingung.

**Pelajaran:** `@mastra/client-js` mengekspos `MastraClient`, `agentControllerMessageText`, `isKnownAgentControllerEvent`, tapi **bukan** kelas `AgentControllerSession` (hanya `AgentControllerSessionState`). Di frontend, referensi sesi pakai tipe longgar.

---

## 16. Suspension HITL Menggantung pada Bridge Satu-Shot SSE

**Kendala:** Saat `plan` mode memakai `ask_user`/`submit_plan`, bridge route satu-shot SSE menggantung — run berakhir `agent_end` berstatus `suspended` dan stream tidak pernah `finish`.

**Penyebab:** `submit_plan`/`ask_user` men-suspend run dan menunggu resume; bridge fire-and-forget `respondToToolSuspension` tidak menyelesaikan resume sebelum stream ditutup.

**Solusi:** Gunakan `@mastra/client-js` (sesi persisten) untuk HITL — `agent_end` berstatus `suspended` **bukan** terminal; tunggu resume yang memicu run baru hingga `agent_end` `complete`. Di bridge, `agent_end` `suspended` tidak boleh menutup stream.

**Pelajaran:** HITL (suspension) adalah model interaksi dua arah yang tidak cocok dengan request/response SSE satu-shot. Untuk HITL penuh, pakai sesi persisten (`client-js`) atau `AgentController` server-side + subscribe.

---

## 17. Reasoning Kosong pada Model Non-Reasoning

**Kendala:** Bagian `reasoning` di pesan agent (`message_update`) ada tetapi kosong (`{"reasoning":"","details":[]}`) — user tidak melihat alur berpikir LLM.

**Penyebab:** Model `deepseek-v4-pro` (via Sumopod) tidak mengeluarkan reasoning terlihat secara default.

**Solusi:** Andalkan **tool activity** (`tool_start`/`tool_end` events) sebagai indikator "agent sedang bekerja", bukan reasoning LLM. Untuk reasoning terlihat, gunakan model reasoning-capable (mis. `gpt-5` dengan `reasoningEffort`) atau aktifkan `sendReasoning`.

**Pelajaran:** Indikator progres yang andal untuk agent berbasis tool adalah **alur tool**, bukan reasoning teks.

---

## 18. Manual SSE Encoding di Route Custom (Refactor #1)

**Kendala:** Route custom `/chat/:agentId` memakai manual SSE encoding (`jsonToSseStream` function + `UI_MESSAGE_STREAM_HEADERS` + manual `Response`) yang verbose dan rentan error.

**Solusi:** Ganti dengan `createUIMessageStreamResponse` dari package `ai` (v5):
```typescript
import { createUIMessageStreamResponse } from 'ai'
import { toAISdkStream } from '@mastra/ai-sdk'

const result = await agent.stream(messages)
const stream = toAISdkStream(result, { from: 'agent', version: 'v5' }) as ReadableStream
return createUIMessageStreamResponse({ stream })
```
Tambah `version: 'v5'` di `toAISdkStream` untuk kompatibilitas tipe. Type cast `as ReadableStream` diperlukan karena type mismatch internal versi.

**Pelajaran:** Pakai helper resmi AI SDK untuk encoding SSE, jangan manual. Lebih ringkas, terstandarisasi, dan kurang bug.

---

## 19. Tool GAS Tanpa Progress Feedback (Refactor #2)

**Kendala:** Tool GAS (`preview-gas-app`, `validate-gas-code`, `build-gas-bundle`) berjalan tanpa feedback progres ke frontend — user tidak tahu tool sedang apa selama operasi lama.

**Solusi:** Tambah `data-tool-progress` custom events via `context.writer.custom()` di setiap tool:
```typescript
await context?.writer?.custom({
  type: 'data-tool-progress',
  data: { status: 'in-progress', message: 'Membangun HTML preview...', step: 'build' }
})
```
Event diterima frontend sebagai part `data-tool-progress`, bisa dirender sebagai spinner + pesan.

**Pelajaran:** Untuk tool yang butuh waktu (>1 detik), selalu emit progress events. UX jauh lebih baik (tidak terkesan macet).

---

## 20. Gas-Builder Agent Error: ObservationalMemory Butuh threadId

**Kendala:** Agent `gas-builder` (dibuat dengan `createCodingAgent`) error saat dipakai via route `/chat/gas-builder`:
```
Processor workflow gas-builder-input-processor failed...
ObservationalMemory (scope: 'thread') requires a threadId, but none was found in RequestContext or MessageList.
```

**Penyebab:** `gasMemory` dikonfigurasi dengan `observationalMemory.scope: 'thread'`, yang butuh `threadId` di RequestContext. Route custom `/chat/:agentId` tidak mengelola session/thread (berbeda dengan `AgentController` yang punya session management internal).

**Solusi:** Ubah `observationalMemory.scope` dari `'thread'` ke `'resource'` di `src/mastra/memory/gas-memory.ts`:
```typescript
observationalMemory: {
  model: 'openrouter/cohere/north-mini-code:free',
  scope: 'resource',  // pakai resourceId dari agent config, bukan threadId
}
```
`resourceId` tersedia otomatis dari konfigurasi agent, tidak perlu thread management manual.

**Pelajaran:** 
- `observationalMemory.scope: 'thread'` butuh session/thread management (cocok untuk AgentController).
- `observationalMemory.scope: 'resource'` cocok untuk agent standalone yang dipakai via route custom tanpa session.
- Pilih scope sesuai arsitektur penggunaan agent.

---

## 21. Middleware RequestContext for Custom Data

**Kendala:** Tidak ada cara standar untuk meneruskan data kustom dari frontend ke tool melalui `RequestContext` selain `threadId` dan `resourceId`.

**Solusi:** Tambah middleware yang mengekstrak `body.data` dari permintaan POST dan menetapkan setiap pasangan kunci-nilai ke `RequestContext`. Sekarang frontend bisa mengirim data kustom via `prepareSendMessagesRequest` yang akan tersedia di tool sebagai `context.requestContext.get('key')`.

**Contoh Frontend:**
```typescript
const { messages, sendMessage } = useChat({
  transport: new DefaultChatTransport({
    api: '/chat/agentId',
    prepareSendMessagesRequest({ messages }) {
      return {
        body: {
          messages: [messages[messages.length - 1]],
          data: {
            userId: 'user123',
            preferences: { theme: 'dark' }
          }
        }
      }
    }
  })
});
```

**Contoh Tool:**
```typescript
export const myTool = createTool({
  // ...
  execute: async (inputData, context) => {
    const userId = context.requestContext.get('userId')
    const theme = context.requestContext.get('preferences')?.theme
    // ...
  }
});
```

**Pelajaran:** Middleware Mastra memungkinkan penetapan data arbitrer ke `RequestContext` yang dapat diakses oleh tool, agent, dan workflow. Ini berguna untuk meneruskan konteks seperti informasi pengguna, preferensi, atau data sesi yang tidak termasuk dalam `threadId` atau `resourceId`.

---

1. **Model sebagai string** — Selalu `'provider/model'` (misal `sumopod/deepseek-v4-pro`, `openrouter/...`), bukan objek provider. Mastra menyelesaikan API key dari environment (`SUMOPOD_API_KEY`, `OPENROUTER_API_KEY`, dll).
2. **Tool wajib `createTool()`** — Objek tool biasa gagal diam-diam. Selalu pakai `createTool` dengan `id`, `description`, `inputSchema`, `outputSchema`, `execute`.
3. **`toModelOutput`** — Gunakan untuk membentuk ringkasan yang lebih kecil bagi model, sambil menjaga hasil lengkap untuk aplikasi.
4. **Route chat dinamis + model override** — Route custom `POST /chat/:agentId` (bukan `chatRoute`) agar bisa menerima `model` di body; default `'default'` = modelChain agent.
5. **`mastra dev` vs `tsx`** — `tsx src/mastra/index.ts` hanya membuat instance; gunakan `mastra dev` untuk server HTTP sebenarnya.
6. **Storage & Memory** — Aktifkan secara eksplisit; default in-memory.
7. **Konsistensi versi** — `@mastra/core`, `mastra` CLI, dan `@mastra/ai-sdk` harus sejalan; `ai`/`@ai-sdk/react` frontend harus cocok dengan versi stream backend.
8. **CORS & proxy** — Pakai proxy Vite di dev untuk menghindari masalah CORS; `cors: { origin: '*' }` hanya untuk dev.
9. **Heartbeat SSE** — Stream AI yang bisa idle lama wajib keep-alive (`withSseHeartbeat`), jangan andalkan default proxy/LB.
10. **Izin tool 1×** — Manfaatkan policy `allow` per-tool (`setPermissionForTool`) yang persisten di sesi; jangan matikan approval global atau memaksa klik berulang.
11. **Artefak vs tampilan** — Simpan artefak lengkap di file (INSTRUKSI.md self-contained), tampilkan ringkas + navigasi di chat (potong duplikasi, collapsible, chip lompat).

---

## 22. Typecheck `tsc` (root & ui) OOM di Mesin Padat — Bukan Error Kode

**Kendala:** `npm run typecheck` di root (typescript-go / `typescript@7`) crash dengan native stack dump Go (`addTypeToUnion`/`getUnionTypeWorker` di `typescript-go/internal/checker`), dan `ui` `npm run build` (`tsc -b`, `typescript@5.6`) crash `FATAL ERROR: ... Allocation failed - JavaScript heap out of memory`. Keduanya terjadi **padahal tidak ada error kode**.

**Penyebab:** Mesin sedang padat (~30 proses node/MCP berjalan: dev server, Chrome DevTools MCP, Playwright, dll.), sehingga proses typecheck kehabisan memori. Ini masalah lingkungan, bukan sintaks/tipe.

**Solusi:**
1. Verifikasi dengan cara ringan: run esbuild transform untuk file yang diedit
   ```powershell
   & "node_modules\@esbuild\win32-x64\esbuild.exe" "src\mastra\file.ts" --format=esm --outfile=$null
   & "ui\node_modules\@esbuild\win32-x64\esbuild.exe" "ui\src\components\X.tsx" --loader:.tsx=tsx --jsx=automatic --format=esm --outfile=$null
   ```
   (exit 0 = file valid secara sintaks/tipe dasar).
2. Verifikasi runtime: server hidup + endpoint 200 (mis. `Invoke-WebRequest http://localhost:4111/gas-preview/preview.html`).
3. Jalankan typecheck penuh hanya saat mesin idle (tutup MCP/terminal lain). `NODE_OPTIONS=--max-old-space-size=4096` **tidak** selalu menolong kalau sudah OOM di level OS (crash "Zone Allocation failed" dari V8).

**Pelajaran:** Jangan panik melihat typecheck OOM di mesin padat — itu bukan berarti kode salah. Pakai esbuild + uji runtime sebagai verifikasi cepat, dan jadwalkan typecheck penuh saat mesin kosong.

---

## 23. Path Workspace GAS (agent vs tool) Harus Konsisten

**Kendala:** Workspace GAS didefinisikan `basePath: './gas-workspace'` relatif. Mastra `LocalFilesystem` me-resolve basePath relatif **relatif ke folder `public`** milik runtime Mastra, sehingga file yang ditulis agent (via `mastra_workspace_write_file`) berakhir di `src/mastra/public/gas-workspace/`. Sementara tool GAS (`gas-project-store.ts`) membaca/menulis via `path.join(process.cwd(), './gas-workspace')`.

**Penyebab:** Resolusi path relatif berbeda antara `LocalFilesystem` (public-root) dan `fs` langsung (cwd). Jika server dijalankan dengan cwd yang tidak sama dengan root proyek, preview/bundle akan salah baca (404 file) meskipun agent "menulis" sukses.

**Solusi (status saat ini):** Server selalu dijalankan `mastra dev` dengan **cwd = root proyek** (`C:\projects\mastra`), sehingga `process.cwd() + '/gas-workspace'` dan lokasi aktual file konsisten (terverifikasi: `GET /gas-preview/Code.gs` → 200). Jangan mengubah cara `mastra dev` dijalankan atau memindahkan start-directory-nya.

**Pelajaran:** Saat memakai `LocalFilesystem` dengan `basePath` relatif, pastikan cara server dijalankan (cwd) tetap sesuai asumsi tool yang membaca `process.cwd()`. Untuk produksi (start-directory tidak terkontrol), ubah alat baca/tulis ke `ctx.workspace` agar tidak bergantung `process.cwd()` (lihat `docs/02-backend.md` "Catatan path").

---

## 24. Stream SSE Terputus Saat Reasoning/Tool Lama (Idle Disconnect)

**Kendala:** Respons agent yang lama (reasoning panjang / tool lambat) kadang berhenti di tengah jalan tanpa error jelas — khas koneksi idle yang ditutup proxy/LB.

**Penyebab:** Route custom `/chat/:agentId` me-return stream SSE mentah tanpa keep-alive.

**Solusi:** Bungkus respons dengan `withSseHeartbeat` dari `@mastra/ai-sdk` (2026-09-06):
```typescript
import { toAISdkStream, withSseHeartbeat } from '@mastra/ai-sdk'
return withSseHeartbeat(createUIMessageStreamResponse({ stream }), 15000)
```
Komentar SSE tiap 15 dtk menjaga koneksi tetap hidup.

**Pelajaran:** Untuk stream AI yang bisa idle lama, selalu pasang heartbeat/SSE keep-alive, jangan mengandalkan default server/proxy.

---

## 25. Approval Tool Meminta Izin Berulang-Ulang

**Kendala:** Di GAS Builder, kartu "Konfirmasi izin" muncul setiap kali agent memanggil tool yang sama (mis. tulis file berkali-kali dalam satu sesi build).

**Penyebab:** Harness Mastra menyetel `requireToolApproval: true` di setiap run dan policy default tiap tool adalah `ask` — perilaku framework, bukan bug.

**Solusi:** Tambah opsi **"Selalu izinkan"** di kartu approval (2026-09-06): sebelum `approveTool`, panggil `session.setPermissionForTool(toolName, 'allow')` (API resmi `@mastra/client-js`). Policy tersimpan di state sesi sehingga pemanggilan berikutnya auto-approve; "Izinkan sekali" mempertahankan perilaku lama. Langkah tool yang selalu diizinkan diberi label `· selalu diizinkan` (hidrasi awal via `session.getPermissions()`).

**Pelajaran:** `resolveToolApproval` framework mengenal policy `allow` per-tool yang persisten di sesi — manfaatkan untuk "izin 1×", jangan mematikan approval global (keamanan) atau memaksa user klik berulang (UX).

---

## 26. Code.gs Duplikat di Panel Chat Menenggelamkan Instruksi Deploy

**Kendala:** Setelah tool selesai generate kode, snippet `Code.gs` utuh tampil di panel chat padahal panel Preview/Code + FileTree sudah punya — kartu "📦 Instruksi berikutnya" terdorong ke bawah dan tidak terlihat.

**Penyebab (ganda):**
1. `gas-bundle-tool` menanam seluruh `Code.gs` ke dalam `instructions` (`INSTRUKSI.md`, bagian `## Kode`), lalu frontend me-render-nya utuh.
2. Instruksi agent hanya melarang lemah ("jangan hanya menampilkan kode di chat") sehingga model sesekali menempel kode utuh.

**Solusi (2026-09-06, `INSTRUKSI.md` tetap lengkap):**
- Frontend memotong `bundle.instructions` di marker `\n## Kode` + tombol "Lihat kode di panel Code" (auto-pilih `Code.gs`, tab Code) + chip "Instruksi deploy" untuk lompat ke kartu.
- `Markdown.tsx`: blok kode panjang (>25 baris / >1500 karakter) jadi `CodeBlock` collapsible + tombol salin (berlaku semua agen).
- Instruksi `gas-controller` + `gas-builder` diperketat: larangan eksplisit menampilkan isi file utuh di chat.

**Pelajaran:** Artefak lengkap (untuk copy-paste/deploy) dan tampilan chat (untuk dibaca) punya kebutuhan berlawanan — simpan lengkap di file, tampilkan ringkas + navigasi di chat.

---

## 27. Chunk JS 1,29 MB (Warning Vite dari highlight.js)

**Kendala:** `vite build` warning: satu chunk `index-*.js` 1.290 kB (gzip 367 kB).

**Penyebab (ganda):**
1. `rehype-highlight` → `lowlight/lib/common` (±40 grammar highlight.js) ikut terbundel.
2. Satu chunk monolit: React + AI SDK + markdown + `@mastra/client-js` + UI tercampur; `@mastra/client-js` (±352 kB) dimuat di awal padahal hanya dipakai agen GAS.

**Solusi (2026-09-06):**
- `ui/src/lib/highlight.ts`: registry ramping (`highlight.js/lib/core` + 11 bahasa relevan); `Markdown.tsx` render `code` ber-`language-*` via helper; `npm uninstall rehype-highlight` (ikut membuang `lowlight`; modul 2625→2434).
- `vite.config.ts` `manualChunks`: `react/ai/md/ui/mastra-vendor`; `GasControllerChat` via `React.lazy` + fallback spinner.
- Hasil: initial `index` ±280 + `ai` ±185 + `md` ±178 + `ui` ±169 kB; `mastra-vendor` ±352 + `GasControllerChat` ±27 kB lazy; warning hilang, semua chunk <500 kB.

**Pelajaran:** Jangan impor paket highlight/full-umum "demi gampang" — daftarkan hanya bahasa yang relevan dengan domain app; pisahkan dependensi rute-spesifik (lazy) dari bundle awal.

---

## 28. Refactor visual menyeluruh tanpa mem-fork komponen vendor (2026-09-07)

**Konteks:** Seluruh UI (home, header, nav, bubble, tool cards, markdown, panel GAS) diseragamkan ke estetika atelier FasioPOS (kartu `rounded-3xl`, soft shadow berlapis, radius `xl/2xl/3xl`).

**Solusi:**
- Ubah **komponen base + token CSS sekali**, permukaan ikut semua: base shadcn `Card` → `rounded-3xl shadow-atelier` (kartu HITL + Plan otomatis naik kelas); token `.shadow-atelier-*`/`.no-scrollbar` di `index.css` dipakai via class Tailwind biasa.
- Komponen vendor AI Elements **tidak di-fork logikanya** — hanya `className` (pill, radius, shadow, warna stone + varian `dark:`).
- Metadata tampilan agent dipusatkan di `ui/src/lib/agents.ts` (`AGENTS_META`) agar `AgentHome` dan `ChatWindow` tidak menduplikasi daftar agent.

**Pelajaran:** Untuk refactor visual skala aplikasi, sentuh lapisan terbawah dulu (base + token), lalu per-komponen hanya override presentasi; satu sumber metadata tampilan mencegah daftar agent bercabang dua.

---

## 29. Error provider (kredit habis) gagal sunyi di panel chat (2026-09-07)

**Kendala:** Saat kredit AI provider habis, panel chat tidak menampilkan apa-apa. Dua penyebab lapis:
1. Backend: `agent.stream()` yang melempar tidak ditangkap → framework mengembalikan 500 kosong tanpa pesan; `getAgentById` untuk ID tak dikenal juga melempar (bukan `undefined`) sehingga cabang 404 tidak pernah tercapai.
2. Frontend: `DefaultChatTransport` bawaan tidak membaca body JSON error, dan stream yang putus di tengah jalan meninggalkan pesan asisten kosong tanpa error.

**Solusi:**
- `src/mastra/models/provider-errors.ts`: `classifyProviderError()` memetakan pesan/status provider → `{ code, status, message }` ID (`INSUFFICIENT_CREDIT` 402, `RATE_LIMITED` 429, `PROVIDER_AUTH` 500, `MODEL_NOT_FOUND` 400, `PROVIDER_UNAVAILABLE` 503, `INTERNAL` 500); `getAgentById` dibungkus try/catch → 404 `NOT_FOUND`.
- `ui/src/lib/chat-errors.ts`: `chatFetch` (custom `fetch` untuk transport) membaca `{ error, code }` lalu melempar Error berkode; `getChatErrorInfo()` memetakan ke judul/deskripsi per-tone.
- `ChatErrorCard.tsx`: kartu error per-tone (kredit/rate/provider/generik) + chip kode + detail collapsible + retry; penjaga respons kosong di `ChatWindow` (`showEmptyResponse`) menutup kasus stream mati tanpa isi.

**Pelajaran:** Setiap kegagalan LLM harus punya kontrak error end-to-end (kode + status + pesan ID) — jangan andalkan pesan mentah provider atau asumsi SDK. Kode `INSUFFICIENT_CREDIT` dirancang agar sistem kredit BOLO kelak bisa memakai jalur UI yang sama.

---

## 30. Integrasi Fitur BYOK (Bring Your Own Key) & Resolusi Kunci Dinamis (2026-09-07)

**Kebutuhan:** Pengguna ingin memakai API key pribadi (Google Gemini, OpenRouter, Sumopod) tanpa menghilangkan model default bawaan sistem dan tanpa menyimpan kunci di database server.

**Tantangan & Solusi:**
1. **Keamanan & Privasi:** Kunci disimpan hanya di browser client (`localStorage` key `bolo_byok_keys`) dan diteruskan per-request melalui header HTTP kustom (`x-byok-gemini`, `x-byok-openrouter`, `x-byok-sumopod`, `x-byok-sumopod-url`).
2. **Dynamic Key Resolution:** Backend membaca header di `/chat/:agentId` dan meneruskannya ke `resolveModelConfig(modelId, byok)`. Jika model `google/*` dipilih dan key tersedia, dikembalikan `{ id: entry.id, apiKey }` yang di-override via `agent.__fork()` + `agent.__updateModel({ model })`.
3. **Pesan Validasi Ramah Pengguna:** Jika pengguna memilih model Google Gemini tanpa memasukkan kunci di menu Pengaturan, backend melempar error deskriptif dalam Bahasa Indonesia: *"Google Gemini API key belum disetel. Masukkan API key di menu Pengaturan (BYOK)..."* (status 400). Jika kunci tidak valid, error 401 dipetakan ke `PROVIDER_AUTH` yang mengarahkan user memeriksa kunci di Pengaturan.
4. **UI Settings & Model Badges:** Modal Pengaturan (icon Gear) dapat diakses dari header `AgentHome`, `ChatWindow`, dan `GasControllerChat`. Model eksternal/BYOK di PromptInput footer diberi badge penjelas (`Google`, `Free`).

**Pelajaran:** Menyuntikkan konfigurasi model per-request lewat `__fork()` dan custom headers adalah cara terbersih mendukung multi-tenancy BYOK di Mastra tanpa repot menyimpan credential rahasia pengguna di backend.

---

## Checklist Debug Cepat

- [ ] Server hidup? `Get-NetTCPConnection -LocalPort 4111 -State Listen`
- [ ] Frontend hidup? `Get-NetTCPConnection -LocalPort 3000 -State Listen`
- [ ] Preview GAS bisa diakses? `Invoke-WebRequest http://localhost:4111/gas-preview/preview.html` → 200 (cek konsistensi path workspace)
- [ ] Versi cocok? `npm ls mastra @mastra/core @mastra/ai-sdk`
- [ ] Path route tidak pakai `/api`?
- [ ] `.env` berisi `SUMOPOD_API_KEY` & `OPENROUTER_API_KEY` yang benar?
- [ ] Log backend: `Get-Content backend.log`
- [ ] Log frontend: `Get-Content ui/frontend.log`
