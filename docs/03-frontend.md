# 03 — Sistem Frontend

Dokumen ini menjelaskan sistem frontend (UI) di folder `ui/`. Frontend memakai pola **Agentic UI** ala **AI SDK UI**: jawaban AI dirender sebagai markdown, hasil tool dirender sebagai **komponen visual khusus** (Generative UI), dan seluruh tampilan chat memakai komponen **AI Elements** (pustaka komponen resmi AI SDK di atas shadcn/ui).

## Cara Menjalankan

```bash
cd ui
npm install      # sekali saja
npm run dev      # menjalankan Vite dev server
```

Frontend berjalan di `http://localhost:3000`. Pastikan backend Mastra (port 4111) sudah berjalan terlebih dahulu.

## Stack & Versi

| Teknologi | Versi | Fungsi |
|---|---|---|
| React | 19.x | UI framework (wajib untuk AI Elements) |
| Vite | 5.4 | Dev server & build |
| Tailwind CSS | 4.x | Styling (via plugin `@tailwindcss/vite`) |
| shadcn/ui | (vendor) | Base komponen (`button`, `tooltip`, `collapsible`, `scroll-area`, dll) |
| AI Elements | (vendor) | Komponen chat (`Message`, `Conversation`, `PromptInput`, `Reasoning`, `Suggestion`) |
| `ai` / `@ai-sdk/react` | 5.x / 2.x | Hook `useChat` (AI SDK v5) |
| `@mastra/client-js` | 1.43 | Klien HTTP untuk `AgentController` (sesi + HITL) — dipakai `GasControllerChat` |

> **Catatan AI Elements:** AI Elements resmi menargetkan React 19 + Tailwind 4 (+ Next.js). Proyek ini **Vite** + React 19 + Tailwind 4, sehingga komponen AI Elements di-*vendor* (disalin) ke `src/components/ai-elements/` dan diadaptasi (import `@/components/ui/*` & `@/lib/utils`, render markdown memakai `react-markdown` yang sudah ada, bukan `streamdown`). Ini menjaga bundle tetap ringan tanpa `shiki`/`katex`/`mermaid`.

## Struktur File

```
ui/
├── index.html                      # HTML shell (memuat #root)
├── package.json                    # Dependensi frontend
├── vite.config.ts                  # Konfigurasi Vite + proxy + alias @/ + tailwind
├── tsconfig.json                   # Referensi ke tsconfig.app/node
├── tsconfig.app.json               # TS config app (path alias @/* → src/*)
├── components.json                 # Config shadcn/ui (new-york, alias)
└── src/
    ├── main.tsx                    # Bootstrap React
    ├── App.tsx                     # Root: landing AgentHome (pilih agent) ↔ ChatWindow (chat), via state selectedAgentId
    ├── index.css                   # Tailwind 4 + shadcn CSS vars + token atelier (shadow-atelier-*, no-scrollbar, tabular-numbers) + CSS tool cards
    ├── lib/
    │   ├── utils.ts                # cn() = clsx + tailwind-merge
    │   ├── byok.ts                 # Helper BYOK: getStoredByokKeys(), saveByokKeys(), clearByokKey(), getByokHeaders()
    │   ├── agents.ts               # Metadata 6 agent terpusat (AGENTS_META: label, desc, badge, tools, gradient, glow, ikon)
    │   ├── chat-errors.ts          # chatFetch (Error berkode dari { error, code }) + getChatErrorInfo() per-tone
    │   ├── gas.ts                  # Konstanta + helper GAS (MODE_LABELS, SUGGESTIONS, QUICK_ACTIONS, toolLabel(), languageForPath(), FileInfo)
    │   ├── models.ts               # Katalog model (tier Standard/Extra/Super + provider Google/Sumopod/OpenRouter + badge)
    │   └── highlight.ts            # Registry highlight.js ramping (core + 11 bahasa) + highlightCode()/isSupportedLanguage()
    └── components/
        ├── AgentHome.tsx           # Landing gelap emerald: hero + kolase kartu kaca + tombol Pengaturan (Gear) + trust-bar + grid kartu agent (onPick)
        ├── SettingsModal.tsx       # Modal pengaturan API key BYOK (Google Gemini, OpenRouter, Sumopod) + simpan ke localStorage
        ├── ChatWindow.tsx          # UI chat utama (useChat + headers BYOK + tombol Pengaturan + nav segmented + badge model + ThemeToggle + tombol ← kembali)
        ├── GasPreviewPanel.tsx     # Panel kanan GAS: header + switcher Preview/Code + iframe + FileTree + viewer kode
        ├── Toaster.tsx             # Toast minimal: toast() + stack kanan-bawah (salin jawaban/kode, simpan checkpoint, notifikasi BYOK)
        ├── CopyAction.tsx          # Tombol salin jawaban bersama (dipakai ChatWindow + GasControllerChat)
        ├── ChatErrorCard.tsx       # Kartu error chat berkode per-tone (kredit/rate/provider/generik + retry)
        ├── GasControllerChat.tsx   # Chat GAS multi-mode (client-js + HITL + tombol Pengaturan + Preview/Code + model selector + lazy via React.lazy)
        ├── ThemeToggle.tsx         # Toggle gelap/terang (persist localStorage)
        ├── Markdown.tsx            # Render markdown (react-markdown + registry highlight + CodeBlock collapsible + salin)
        ├── ToolCall.tsx            # Kartu tool generik (fallback)
        ├── ai-elements/            # AI Elements (vendor, diadaptasi)
        │   ├── message.tsx         #   Message, MessageContent, MessageResponse, MessageActions/Action
        │   ├── conversation.tsx    #   Conversation, ConversationContent, EmptyState, ScrollButton
        │   ├── reasoning.tsx       #   Reasoning, ReasoningTrigger, ReasoningContent
        │   ├── chain-of-thought.tsx #  ChainOfThought, Header, Content, Step (langkah dengan status)
        │   ├── plan.tsx           #   Plan, PlanHeader, PlanTitle, PlanDescription, PlanTrigger, PlanContent
        │   ├── task.tsx           #   Task, TaskTrigger, TaskContent, TaskItem, TaskItemFile (daftar tugas collapsible)
        │   ├── shimmer.tsx        #   Shimmer (animasi loading)
        │   ├── checkpoint.tsx     #   Checkpoint, CheckpointIcon, CheckpointTrigger (titik kembali percakapan)
        │   ├── prompt-input.tsx   #   PromptInput, PromptInputTextarea, PromptInputFooter, PromptInputSubmit, PromptInputSelect*
        │   ├── suggestion.tsx      #   Suggestions, Suggestion
        │   ├── file-tree.tsx       #   FileTree, FileTreeFile (struktur file mode Code)
        │   └── queue.tsx           #   Queue, QueueSection, QueueList (daftar tugas)
        ├── ui/                     # Base komponen shadcn/ui
        │   ├── button.tsx
        │   ├── button-group.tsx
        │   ├── separator.tsx
        │   ├── tooltip.tsx
        │   ├── badge.tsx
        │   ├── collapsible.tsx
        │   ├── card.tsx
        │   ├── select.tsx
        │   └── scroll-area.tsx
        └── tools/                  # Generative UI per-tool
            ├── ToolRenderer.tsx        # Dispatcher: nama tool → kartu khusus/fallback
            ├── ToolCardShell.tsx       # Shell kartu status-aware (loading/error/selesai)
            ├── CalculatorCard.tsx      # Kartu kalkulator
            ├── DateTimeCard.tsx        # Kartu tanggal/waktu/zona waktu
            ├── SpreadsheetCard.tsx     # Kartu preview & export spreadsheet
            ├── SpreadsheetBuilderCard.tsx  # Kartu penyusunan spreadsheet (collapse)
            ├── FormulaCard.tsx         # Kartu formula Excel
            ├── GasPreviewCard.tsx      # Kartu preview Web App (iframe srcDoc)
            ├── GasBundleCard.tsx       # Kartu bundle deploy (manifest + instruksi)
            ├── GasValidateCard.tsx     # Kartu hasil validasi kode GAS
            └── spreadsheet-ui.tsx      # Helper grid & tipe spreadsheet (dipakai bersama)
```

## Proxy Vite (`vite.config.ts`)

```typescript
import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: {
    port: 3000,
    host: 'localhost',
    proxy: {
      '/chat': { target: 'http://localhost:4111', changeOrigin: true },
      '/gas-controller': { target: 'http://localhost:4111', changeOrigin: true },
      '/api': { target: 'http://localhost:4111', changeOrigin: true },
    },
  },
})
```

- Request `/chat/*` dari browser diteruskan ke `http://localhost:4111/chat/*` (hindari CORS).
- Alias `@/*` → `src/*` untuk import shadcn/AI Elements (`@/components/ui/button`, dst).

## ChatWindow — Komponen Utama (AI Elements)

File: `ui/src/components/ChatWindow.tsx`

### Hook `useChat` (AI SDK v5)

```typescript
const { messages, sendMessage, status, error } = useChat({
  id: agentId,                          // kunci chat per agent (reset riwayat saat ganti agent)
  throttle: 50,                         // batasi re-render saat streaming
  transport: new DefaultChatTransport({
    api: `/chat/${agentId}`,            // path relatif, diproxy ke backend
    prepareSendMessagesRequest({ messages, id }) {
      return {
        body: {
          messages: [messages[messages.length - 1]],
          model: modelId,
          threadId: `thread-${agentId}-${Date.now()}`,
          resourceId: `user-${agentId}`,
        },
      }
    },
  }),
})
```

> **Catatan:** `prepareSendMessagesRequest` mengirim `threadId` dan `resourceId` ke backend untuk mendukung `observationalMemory` (scope: 'resource') di agent `gas-builder`. Model selector dikirim via `body.model` (override per-request).

### Mengirim Data Kustom

Selain `threadId` dan `resourceId`, Anda bisa mengirim data kustom melalui `prepareSendMessagesRequest` yang akan tersedia di tool sebagai `context.requestContext.get('key')`.

Contoh:
```typescript
const { messages, sendMessage } = useChat({
  transport: new DefaultChatTransport({
    api: `/chat/${agentId}`,
    prepareSendMessagesRequest({ messages, id }) {
      return {
        body: {
          messages: [messages[messages.length - 1]],
          model: modelId,
          threadId: `thread-${agentId}-${Date.now()}`,
          resourceId: `user-${agentId}`,
          data: {
            userId: 'user123',
            preferences: { theme: 'dark' }
          }
        }
      }
    },
  }),
})
```

Di tool, Anda bisa mengakses data ini:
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

### Struktur Layout (komponen AI Elements + estetika atelier FasioPOS)

```
<AgentHome> landing gelap emerald (font display Plus Jakarta Sans): hero rounded-[2rem] (headline putih+abu, CTA putih, kolase kartu kaca status/stat + animasi float) + trust-bar 4 sel + grid kartu agent kaca (onPick → ChatWindow)
<ChatWindow> (diakses via App state selectedAgentId; tombol ← kembali ke landing)
<header> atelier: tombol ← (bila dari landing) + box ikon stone-900 + nama agent + pill model + status dot | ThemeToggle + unduh + checkpoint
<nav>          segmented pill (bg-stone-100/90 rounded-2xl shadow-inner; aktif bg-white shadow-atelier-xs)
<Conversation> (bg #F7F6F3)              ← StickToBottom otomatis
  <ConversationContent>
    <ConversationEmptyState> + <Suggestions>/<Suggestion> (pill stone rounded-xl)
    <Message from={role}>
      <MessageContent>                 ← user: kartu putih rounded-2xl shadow-atelier; assistant: teks markdown
        <MessageResponse>              ← teks markdown (assistant, blok kode panjang collapsible)
        <Reasoning>/<ReasoningTrigger>/<ReasoningContent>  ← trigger pill, alur berpikir (collapsible)
        <ToolRenderer>                 ← Generative UI per-tool (kartu tool-card rounded-3xl shadow-atelier)
        <Plan>/<Task>                  ← kartu rencana eksekusi rounded-3xl shadow-atelier
      </MessageContent>
      <MessageActions><MessageAction> ← tombol salin (tooltip)
    </Message>
  </ConversationContent>
  <ConversationScrollButton>           ← tombol frosted bg-white/80 rounded-full
<footer sticky atelier>  <PromptInput> kotak bg-stone-50/80 focus:bg-white ring-stone-400/30 + model selector + tombol kirim stone-900 rounded-xl
```

### Render `message.parts`

Setiap pesan punya `parts` array. Tipe part (dengan type guard resmi dari `ai@5`):

| Tipe part | Guard | Render |
|---|---|---|
| `text` | `isTextUIPart` | `MessageResponse` (markdown, assistant) / teks polos (user) |
| `reasoning` | `isReasoningUIPart` | `Reasoning` + `ReasoningTrigger` + `ReasoningContent` |
| `tool-*` / `dynamic-tool` | `isToolOrDynamicToolUIPart` | `ToolRenderer` (Generative UI) |
| `data-*` | `isDataUIPart` | Kotak data JSON |
| `data-tool-progress` | `isDataUIPart` | **Progress indicator** (spinner + pesan) — dipakai tool GAS untuk feedback real-time |

> **Catatan `data-tool-progress`**: Tool GAS (`preview-gas-app`, `validate-gas-code`, `build-gas-bundle`) mengirim custom events ini via `context.writer.custom()`. Frontend bisa filter part dengan `part.type === 'data-tool-progress'` dan render `part.data.message` dengan spinner saat `status === 'in-progress'`.

### Fitur

- **Landing pemilih agent** — `App.tsx` pegang `selectedAgentId: string | null`; `null` = `AgentHome` (grid kartu dari `AGENTS_META`), klik kartu → `ChatWindow key={agentId}`; tombol ← di header kembali ke landing. Nav pill di `ChatWindow` tetap bisa ganti agent tanpa lewat landing.
- **Header atelier** — `bg-white/90 backdrop-blur-md`, box ikon `stone-900 rounded-xl shadow-atelier-xs`, badge model pill stone uppercase, tombol kembali ← + util `rounded-xl active:scale-95` (berlaku identik di `GasControllerChat` via prop `onBackHome` — tanpa bar tambahan).
- **Auto-scroll** via `use-stick-to-bottom` (Conversation).
- **Reasoning collapsible** — semua `reasoning` part dikonsolidasi jadi **satu** blok `Reasoning` (teks di-`join`), agar tidak muncul banyak indikator "Thinking…" (khas model reasoning-effort tinggi). Auto-terbuka saat reasoning streaming (`isReasoningStreaming` = part terakhir adalah `reasoning`) dan auto-tertutup saat selesai.
- **Suggestion chips** saat percakapan kosong.
- **Tombol salin** bersama (`CopyAction.tsx`, dipakai `ChatWindow` + `GasControllerChat`) via `MessageAction` + toast konfirmasi; salin blok kode (`CodeBlock`) juga toast.
- **Toast minimal** (`Toaster.tsx`, dipasang sekali di `App.tsx`): `toast(pesan)` → tumpukan kanan-bawah, kartu `stone-950 rounded-2xl shadow-atelier-modal`, auto-hilang 2,6 dtk (maks 3 tampil).
- **Tooltip atelier** (`ui/tooltip.tsx`): kartu `rounded-xl bg-stone-950 shadow-atelier` + panah senada.
- **Ulangi (retry)** — `MessageAction` dengan `regenerate()` dari `useChat` pada pesan assistant terakhir (merender ulang respons).
- **PromptInput** — textarea auto-resize (`field-sizing-content`), Enter=kirim/Shift+Enter=baris baru, dan tombol kirim **status-aware** (`PromptInputSubmit`): panah (ready) → spinner (submitted) → ikon stop `SquareIcon` (streaming, memanggil `stop()`) → `X` (error).
- **Model selector** — dropdown `PromptInputSelect` di kiri footer, dikelompokkan per tier (`Standard`/`Extra`/`Super` dari `ui/src/lib/models.ts`) + opsi `Default`. Pilihan dikirim sebagai `model` di body request (`sendMessage({ text }, { body: { model } })`) dan dibaca backend untuk override LLM.
- **Kursor streaming** — bilah `animate-pulse` di akhir pesan yang sedang stream.
- **Switch agent** — segmented pill di nav sticky bawah header (ganti agent mereset chat via `id: agentId` + `key`). Ikon agen = outline Lucide yang konsisten.
- **Nav pill memakai `AGENTS_META`** (`lib/agents.ts`) — satu sumber daftar agent untuk landing + nav (tambah/ubah agent cukup di satu file).
- **Badge model aktif** — pill stone `modelLabel(modelId)` di header sebagai trust signal override model.
- **ThemeToggle** — tombol gelap/terang di header (`ThemeToggle.tsx`, persist `localStorage`, script anti-FOUC di `index.html`).
- **Error generik + retry** — digantikan kartu error berkode (`ChatErrorCard.tsx`): `chatFetch` (`lib/chat-errors.ts`) membaca `{ error, code }` backend dan melempar Error berkode → kartu per-tone (kredit amber / rate sky / provider rose / generik) + chip kode + detail teknis collapsible + tombol retry. **Penjaga respons kosong**: bila stream selesai tanpa isi dan tanpa error, tampil kartu "Tidak ada respons yang diterima" + retry (menutup kasus gagal sunyi saat kredit habis di tengah stream).
- **Blok kode collapsible** — lihat bagian GasControllerChat (berlaku semua agen) + tombol salin per blok.
- **Progress Plan** — saat AI mengerjakan tugas berat (tool/reasoning), tampil kartu `Plan` (judul "Rencana eksekusi" dengan shimmer saat streaming, collapsible) berisi daftar langkah (`Task` per langkah, collapsible, `defaultOpen` untuk langkah aktif) dengan status `complete`/`active`/`pending` + spinner animasi, agar UI tidak terkesan macet. Langkah diturunkan dari `message.parts` (tool calls → langkah, `create-spreadsheet` diagregasi jadi "N langkah").
- **Checkpoint** — tombol bookmark di header untuk menyimpan titik percakapan manual, plus **checkpoint otomatis tiap `AUTO_CHECKPOINT_EVERY` (6) pesan** (saat respons selesai, `status === 'ready'`). Titik dirender sebagai `Checkpoint` (ikon + separator) dengan tombol "Kembali" yang memakai `setMessages()` untuk memotong riwayat ke titik tersebut (titik yang lebih baru ikut terhapus).
- **Unduh percakapan** — `ConversationDownload` di header mengekspor riwayat chat sebagai Markdown (`percakapan.md`) via utilitas `messagesToMarkdown`.

## Generative UI per-Tool

File dispatcher: `ui/src/components/tools/ToolRenderer.tsx` (tidak berubah — sama seperti sebelum migrasi). Kartu khusus:

| Tool | Komponen | Visual |
|---|---|---|
| `calculatorTool` / `calculator` | `CalculatorCard` | Ekspresi + hasil besar |
| `datetimeTool` / `datetime` | `DateTimeCard` | Tanggal/waktu + badge zona waktu |
| `create-spreadsheet` / `spreadsheetBuilderTool` | `SpreadsheetBuilderCard` | Aktivitas terkini + grid final (collapse) |
| `preview-spreadsheet` / `export-excel` | `SpreadsheetCard` | Stats + preview / ringkasan formula |
| `excel-functions` | `FormulaCard` | Formula + penjelasan + validasi |
| `preview-gas-app` | `GasPreviewCard` | Preview Web App dalam iframe (`srcDoc`) |
| `build-gas-bundle` | `GasBundleCard` | Manifest `appsscript.json` + instruksi deploy |
| `validate-gas-code` | `GasValidateCard` | Daftar issue validasi kode |
| lainnya | `ToolCall` | Kartu JSON collapsible |

Kartu tool memakai CSS custom (kelas `tool-card*`, `ss-*`, `formula-*`) yang didefinisikan di `index.css` dengan **CSS variables shadcn** (`--primary`, `--muted`, `--border`, dst) + **token atelier**: `.tool-card` = `rounded-3xl` + `shadow-atelier` (soft shadow multi-stop ala FasioPOS).

## Styling (`index.css`) — sistem atelier (2026-09-07)

Referensi estetika: desain statis FasioPOS (kartu putih `rounded-3xl`, soft shadow berlapis, radius `xl/2xl/3xl`, tombol frosted `bg-white/80 backdrop-blur-md`, pill uppercase `tracking`, ritme `p-6/gap-6`).

- **Tailwind CSS 4** via `@import "tailwindcss"` + plugin `@tailwindcss/vite`.
- **`@import "tw-animate-css"`** untuk animasi `animate-in/out` (tooltip, reasoning).
- **CSS variables shadcn** (`:root` + `.dark`) dalam oklch, dipetakan ke token Tailwind via `@theme inline` (jadi utilitas seperti `bg-primary`, `text-muted-foreground`, `border-border` berfungsi).
- **Utilitas atelier**: `.shadow-atelier-xs` (1px/4px), `.shadow-atelier` (kartu), `.shadow-atelier-hover` (hover kartu), `.shadow-atelier-modal` (modal/toast) — dipakai via class Tailwind biasa; `.no-scrollbar` (scroller pill); `.tabular-numbers` (angka tabular).
- **Scrollbar editorial**: global 5px, thumb `#E2DED5` hover `#CFC8BC`, track transparan (+ varian dark) — meniru FasioPOS.
- **Kartu & permukaan**: base shadcn `Card` (`ui/card.tsx`) = `rounded-3xl border-stone-200/80 shadow-atelier` — otomatis menaikkan kartu HITL, Plan, dan Queue; bubble user `bg-white shadow-atelier`; kartu workflow `data-*` = kartu putih `rounded-2xl shadow-atelier-xs` + badge status uppercase.
- **CSS custom** untuk kartu tool & markdown (`.tool-card`, `.markdown-body`, `.ss-grid`, `.formula-*`, `.calculator-*`, `.datetime-*`, `.spinner`) yang memakai variable shadcn agar konsisten dengan tema; blok `pre` = `rounded-2xl` + border + shadow, inline code tint `#F3F1EC`.
- Warna primer default = hijau natural lembut (oklch). Ganti `--primary` di `:root` untuk mengubah aksen.
- **Code-splitting** (`ui/vite.config.ts` → `manualChunks`): `react-vendor`, `ai-vendor`, `md-vendor`, `ui-vendor`, `mastra-vendor` — chunk awal masing-masing <500 kB, tanpa warning Vite.

## Dependensi Frontend (`ui/package.json`)

| Package | Fungsi |
|---|---|
| `react` / `react-dom` (19) | UI framework |
| `@ai-sdk/react` (2.x) + `ai` (5.x) | Hook `useChat` + transport + type guard |
| `tailwindcss` + `@tailwindcss/vite` (4.x) | Styling utility |
| `radix-ui` | Primitif (collapsible, tooltip, scroll-area, slot, separator) |
| `class-variance-authority` + `clsx` + `tailwind-merge` | `cn()` + varian komponen shadcn |
| `lucide-react` | Ikon |
| `tw-animate-css` | Animasi shadcn |
| `use-stick-to-bottom` | Auto-scroll conversation |
| `react-markdown` + `remark-gfm` + `remark-breaks` + `highlight.js` | Render markdown + syntax highlight (registry ramping di `src/lib/highlight.ts`: core + 11 bahasa; `Markdown.tsx` me-render `code` ber-`language-*` via helper, tanpa `rehype-highlight`/`lowlight`) |
| `@mastra/client-js` (1.43) | Klien `AgentController`: sesi, subscribe event, HITL (di-split sebagai chunk `mastra-vendor`, dimuat malas via `React.lazy` saat agen GAS dipilih) |

> **Penting versi:** Frontend memakai AI SDK **v5** (`ai@5`, `@ai-sdk/react@2`) agar cocok dengan stream v5 yang dihasilkan route custom `/chat/:agentId` (via `toAISdkStream`). Jangan mencampur dengan `ai@7`.

## GasControllerChat — Chat GAS Multi-mode (client-js + HITL)

`ChatWindow` merender `<GasControllerChat />` saat agent yang dipilih adalah `gas-controller` (bukan memakai `useChat`). Komponen ini memakai `@mastra/client-js` untuk sesi `AgentController` dengan **Human-in-the-loop penuh**.

### Alur data

```
GasControllerChat ── MastraClient({ baseUrl: '' })
   │  POST /api/agent-controller/gas-controller/sessions/...  (proxy Vite → 4111)
   │  subscribe (SSE): message_update, tool_start/end, mode_changed, approval/suspend
   ▼
session.sendMessage / approveTool / respondToToolSuspension
```

### Fitur

- **Layout dua kolom responsif** — kiri = chat (`w-full → 340 → 380 → 420px`), kanan = panel preview/code (header + switcher segmented atelier, sidebar file `bg-white/50`); di mobile ada toggle segmented **Chat/Preview** di header (panel preview sebelumnya `hidden` total di mobile).
- **Header atelier + tombol kembali** — sama seperti `ChatWindow` (box `stone-900`, pill model, status mode ramah) + panah ← (`onBackHome`, tanpa bar tambahan) + `ThemeToggle` + toggle Chat/Preview (mobile).
- **State koneksi** — gagal handshake controller → kartu error + "Muat ulang" (tidak buntu di "menghubungkan…").
- **Pesan markdown** — pesan asisten dirender via `Message` + `MessageResponse` (react-markdown), pesan user teks polos; tombol salin via `MessageAction`.
- **Auto-scroll** — `Conversation` (StickToBottom) + `ConversationScrollButton` + chip mengambang "Instruksi deploy" (lompat ke kartu bundle).
- **PromptInput + model selector** — `PromptInputSelect` (Default + tier Standard/Extra/Super) → `session.switchModel('sumopod/{id}', { scope: 'thread' })`.
- **Tool activity** — `tool_start`/`tool_end` dirender sebagai `ChainOfThought` + `ChainOfThoughtStep` (status active/complete + ikon spinner/cek/error); langkah tool yang "Selalu diizinkan" berlabel `· selalu diizinkan` (hidrasi dari `getPermissions`).
- **Task list** — event `task_write`/`task_update`/`task_complete` (TaskSignalProvider) dirender sebagai `Queue` (`QueueList`/`QueueItem` + indikator selesai).
- **Reasoning** — bagian `reasoning` pesan dirender di `Reasoning` dengan `defaultOpen={false}` (minimize default).
- **Suggestion chips** — `Suggestions`/`Suggestion` saat percakapan kosong.
- **HITL**:
  - `tool_approval_required` → kartu Izinkan sekali / Selalu izinkan / Tolak → `session.approveTool`; "Selalu izinkan" memanggil `session.setPermissionForTool(tool, 'allow')` dulu agar tool itu auto-approve di sisa sesi (cukup izin 1×).
  - `tool_suspended` (`submit_plan`) → kartu Setujui rencana / Minta revisi → `session.respondToToolSuspension({ action })`.
  - `tool_suspended` (`ask_user`) → kartu pertanyaan + opsi/input → `session.respondToToolSuspension(answer)`.
- **Quick actions (vibe coding)** — baris chip di atas input (muncul saat siap & idle): "Ubah tampilan lebih modern", "Koreksi bug", "Tambah fitur", "Siapkan deploy" — masing-masing mengirim prompt siap pakai ke sesi (`send(...)`), mempercepat alur prompt → preview → ubah ala Lovable.
- **Label mode ramah** — `MODE_LABELS` memetakan id mode (`plan`/`build`/`review`/`deploy`) ke label Indonesia di header ("Merencanakan", "Membangun", "Meninjau", "Mendesploy").
- **Panel Preview/Code terpisah** (`GasPreviewPanel.tsx`, prop: `mobileView`, `previewMode`, `previewHtml/Url`, `fileTree`, seleksi file) — tab segmented di header + tombol "Lihat Preview" di panel file; output `gasPreviewTool`/`gasBundleTool` (field `html`/`previewUrl` + `fileContents`):
  - **Preview** → iframe (`src=/gas-preview/preview.html` via proxy Vite; fallback `srcDoc`).
  - **Code** → struktur file via `FileTree` (panel kiri) + isi file dengan syntax highlighting (highlight.js).
- **Instruksi berikutnya** — setelah `build-gas-bundle`, kartu "📦 Instruksi berikutnya" muncul di dasar chat: chip nama file + instruksi deploy (markdown) **tanpa blok `## Kode`** (dipotong di marker, kode dilihat via panel Code) + tombol "Lihat kode di panel Code" + chip mengambang "Instruksi deploy" untuk lompat ke kartu.
- **Blok kode collapsible** — `Markdown.tsx` melipat blok kode ber-`language-*` yang panjang (>25 baris / >1500 karakter) jadi `CodeBlock` (header bahasa + jumlah baris + toggle); berlaku di semua agen.

> **Catatan**: `@mastra/client-js` mengekspos `MastraClient`, `agentControllerMessageText`, `isKnownAgentControllerEvent`, dan tipe event — tapi **bukan** kelas `AgentControllerSession` (hanya `AgentControllerSessionState`). Referensi sesi di komponen memakai tipe longgar.

## Workflow Streaming (Refactor #3)

Workflow `gas-build-workflow` sekarang tersedia via route `/workflow/gas-build-workflow` yang menghasilkan stream AI SDK v5 dengan part `data-workflow` dan `data-workflow-step`.

### Frontend Integration (useChat)

```typescript
import { useChat } from '@ai-sdk/react'
import { DefaultChatTransport } from 'ai'
import type { WorkflowDataPart, WorkflowStepDataPart } from '@mastra/ai-sdk'

const { messages, sendMessage, status } = useChat({
  transport: new DefaultChatTransport({
    api: '/workflow/gas-build-workflow',
    prepareSendMessagesRequest({ messages }) {
      return {
        body: {
          inputData: {
            appName: messages[messages.length - 1]?.parts[0]?.text || 'MyApp',
          },
        },
      }
    },
  }),
})

// Render workflow progress
messages.map(message => 
  message.parts.map((part) => {
    if (part.type === 'data-workflow') {
      const data = part.data as WorkflowDataPart['data']
      return <WorkflowProgress workflow={data} />
    }
    if (part.type === 'data-workflow-step') {
      const data = part.data as WorkflowStepDataPart['data']
      return <StepProgress step={data.step} />
    }
  })
)
```

### Data Parts Structure

- **`data-workflow`** — Snapshot lengkap workflow: `{ name, status, steps: { [stepId]: { name, status, output } } }`
- **`data-workflow-step`** — Delta step yang berubah: `{ step: { name, status, output } }`

Frontend bisa render progress bar, step status, dan output real-time saat workflow berjalan.

```bash
cd ui
npm run build      # tsc -b && vite build → dist/
npm run preview    # sajikan hasil build
```

## Cara Menguji UI di Browser

1. Jalankan backend: `npm run dev` (root).
2. Jalankan frontend: `cd ui && npm run dev`.
3. Buka `http://localhost:3000` — landing menampilkan 6 kartu agent.
4. Klik kartu agent (misal "Spreadsheet Expert") lalu ketik permintaan.
5. Jawaban muncul sebagai markdown; hasil tool muncul sebagai kartu visual (kalkulator, waktu, spreadsheet).
6. Pilih **"GAS Builder"** untuk chat GAS (**satu agent vibe coding** ala Lovable): agent menggali kebutuhan singkat → mengajukan rencana (Setujui/Révisi) → membangun → **preview langsung tampil di panel kanan** (WAJIB tiap build) → ubah/tambah via prompt atau quick-action → mode `deploy` memakai `build-gas-bundle` (bundle `appsscript.json` + `INSTRUKSI.md`) untuk bundling. Workflow `gas-build-workflow` tersedia terpisah via route `POST /workflow/gas-build-workflow`.

## Fitur BYOK (Bring Your Own Key)

Fitur BYOK memungkinkan pengguna memasukkan API key pribadi untuk berbagai provider tanpa menghilangkan akun/model default bawaan sistem.

### 1. Akses Pengaturan
- **AgentHome**: Tombol "Pengaturan" (icon Gear) pada header di samping theme toggle.
- **ChatWindow & GasControllerChat**: Tombol icon Gear pada header di samping theme toggle.

### 2. Provider yang Didukung
- **Google Gemini (AI Studio)**: Mendukung `google/gemini-2.5-flash` dan `google/gemini-2.5-pro`. Link langsung ke [Google AI Studio](https://aistudio.google.com/app/apikey).
- **OpenRouter**: Kunci multi-provider (`openrouter/cohere/north-mini-code:free` dan model OpenRouter lainnya). Link ke [OpenRouter Keys](https://openrouter.ai/keys).
- **Sumopod / Custom OpenAI-Compatible**: Kunci kustom dan custom base URL opsional.

### 3. Keamanan & Penyimpanan Client-Side
- Kunci disimpan secara lokal di browser (`localStorage`, key `bolo_byok_keys`).
- Server backend **tidak pernah** menyimpan kredensial user ke database.
- Kunci disuntikkan per-request melalui header HTTP:
  - `x-byok-gemini`
  - `x-byok-openrouter`
  - `x-byok-sumopod`
  - `x-byok-sumopod-url`
- Komponen `useChat` mengirimkan header ini melalui `DefaultChatTransport.prepareSendMessagesRequest`, `sendMessage`, dan `regenerate`.

### 4. Model Selector & Badges
- Model selector di PromptInput footer mengelompokkan model berdasarkan tier (`Standard`, `Extra`, `Super`).
- Model eksternal/BYOK dilengkapi badge yang jelas (contoh badge `Google` untuk Gemini 2.5 Flash/Pro, dan badge `Free` untuk model OpenRouter gratis).

