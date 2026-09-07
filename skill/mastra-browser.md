---
name: mastra-browser
description: Panduan kemampuan Browser di Mastra (Open Source) untuk agent yang menavigasi web, berinteraksi dengan elemen, mengisi form, dan mengekstrak data. UTAMAKAN browser LOKAL (AgentBrowser berbasis Playwright / BrowserViewer berbasis Chrome lokal) sebelum memakai platform eksternal/cloud (Firecrawl, Browserbase/Stagehand). Mencakup element refs, screenshot, screencast, recording, CDP URL, dan pemilihan provider.
version: 1.0.0
license: MIT
---

# Mastra Browser — Skill

Panduan memberi agent kemampuan **mengontrol browser**: navigasi situs, interaksi elemen, isi form, submit data, ekstrak data, dan otomasi workflow web multi-langkah. Sumber: https://mastra.ai/docs/browser

## Prinsip: Local First

**Utamakan browser lokal** (berjalan di mesin sendiri via Playwright) sebelum beralih ke platform cloud eksternal. Ini selaras dengan pendekatan Open Source/self-host proyek ini.

| Prioritas | Provider | Backend | Sifat |
|---|---|---|---|
| 1 (pilih ini) | **AgentBrowser** `@mastra/agent-browser` | Playwright + Chromium **lokal** | SDK provider utama; accessibility-first element targeting |
| 2 (CLI/workspace) | **BrowserViewer** `@mastra/browser-viewer` | Chrome **lokal** via Playwright | Untuk agent yang menggerakkan CLI (agent-browser/browser-use/browse) lewat sandbox |
| 3 | Stagehand `@mastra/stagehand` | Browserbase (**cloud**) native | Natural-language selector; butuh akun Browserbase |
| 4 | FirecrawlBrowser `@mastra/browser-firecrawl` | Firecrawl **cloud** | Sesi browser terhost, tanpa kelola infrastruktur lokal |

> **Aturan praktis:** butuh otomasi web → **AgentBrowser** lokal. Butuh agent CLI → **BrowserViewer** + LocalSandbox. Hanya pakai Stagehand/Firecrawl bila user eksplisit minta natural-language selector atau sesi terhost — keduanya **cloud/berbayar**.

## Kapan Pakai Browser

- Navigasi website & interaksi elemen halaman.
- Isi form & submit data.
- Ekstrak data terstruktur dari halaman.
- Otomasi workflow web multi-langkah.
- Aksi yang butuh browser sungguhan (render JavaScript, alur autentikasi).

## Pilihan 1: AgentBrowser (Lokal, SDK)

Playwright + accessibility tree. Elemen diidentifikasi via **ref** dari accessibility tree (`@e1`, `@e2`), sehingga interaksi andal lintas layout.

```bash
npm install @mastra/agent-browser
```

```typescript
import { Agent } from '@mastra/core/agent'
import { AgentBrowser } from '@mastra/agent-browser'

const browser = new AgentBrowser({ headless: false })

export const browserAgent = new Agent({
  id: 'browser-agent',
  name: 'Browser Agent',
  model: 'openai/gpt-5.6-sol',
  browser,
  instructions: `You are a web automation assistant.

When interacting with pages:
1. Use browser_snapshot to get the current page state and element refs
2. Use the refs (like @e1, @e2) to target elements for clicks and typing
3. After actions, take another snapshot to verify the result`,
})
```

> **Note:** launch lokal (default) butuh binary Chromium via Playwright. `@mastra/agent-browser` biasanya men-download otomatis saat install. Bila gagal `"browser executable is missing"` → jalankan `npx playwright install chromium`.

### Element refs & screenshot

- `browser_snapshot` → teks representasi halaman + ref (`@e1` dst); pakai untuk teks/data terstruktur.
- `browser_screenshot` → PNG untuk model vision (inspeksi visual/layout/warna).
- Nonaktifkan screenshot untuk model tanpa vision: `excludeTools: ['browser_screenshot']`.

## Pilihan 2: BrowserViewer (Lokal, CLI via Workspace)

Untuk agent yang menggerakkan browser lewat **CLI tool** (bukan SDK) di dalam sandbox. BrowserViewer meluncurkan Chrome lokal via Playwright, expose CDP URL, dan otomatis menyuntikkan CDP ke command `workspace_execute_command`.

```bash
npm install @mastra/browser-viewer
# install CLI tool yang dipakai agent, misal:
pip install browser-use
npx skills add browser-use/browser-use --skill browser-use
```

```typescript
import { Mastra } from '@mastra/core/mastra'
import { Agent } from '@mastra/core/agent'
import { Workspace, LocalSandbox } from '@mastra/core/workspace'
import { BrowserViewer } from '@mastra/browser-viewer'

const workspace = new Workspace({
  sandbox: new LocalSandbox({ workingDirectory: './workspace' }),
  browser: new BrowserViewer({ cli: 'browser-use', headless: false }),
})

export const browserAgent = new Agent({
  id: 'browser-agent',
  model: 'openai/gpt-5.6-sol',
  workspace,
  instructions: `You are a web automation assistant.
Use browser-use commands to navigate and interact with websites.`,
})
```

**CLI yang didukung** (`cli` option):

| CLI | Install | CDP flag |
|---|---|---|
| `agent-browser` | `npm install -g agent-browser` + `npx skills add vercel-labs/agent-browser` | `--cdp` |
| `browser-use` | `pip install browser-use` + `npx skills add browser-use/browser-use --skill browser-use` | `--cdp-url` |
| `browse` | `npm install -g browse` + `browse skills install` | `--ws` |

## Pilihan Cloud (hanya bila perlu)

Semua SDK provider bisa terhubung ke layanan browser cloud.

**Firecrawl Browser Sandbox (native):**

```typescript
import { FirecrawlBrowser } from '@mastra/browser-firecrawl'

const browser = new FirecrawlBrowser({ apiKey: process.env.FIRECRAWL_API_KEY })
```

**Browserbase (Stagehand native):**

```typescript
import { StagehandBrowser } from '@mastra/stagehand'

const browser = new StagehandBrowser({
  env: 'BROWSERBASE',
  apiKey: process.env.BROWSERBASE_API_KEY,
  projectId: process.env.BROWSERBASE_PROJECT_ID,
})
```

**CDP URL (provider apa pun, local/remote):**

```typescript
import { AgentBrowser } from '@mastra/agent-browser'

const browser = new AgentBrowser({
  cdpUrl: process.env.BROWSER_CDP_URL, // lokal atau layanan CDP apa pun
  headless: true,
})
```

## Screencast (live video ke Studio)

Stream video browser ke Mastra Studio. Butuh WebSocket (`ws` + `@hono/node-ws`) — tidak kompatibel serverless (Cloudflare Workers), jadi tidak di-bundle default.

```bash
npm install ws @hono/node-ws
```

```typescript
const browser = new AgentBrowser({
  screencast: { enabled: true, format: 'jpeg', quality: 80, maxWidth: 1280, maxHeight: 720 },
})
```

> Tanpa `ws`/`@hono/node-ws`, screencast nonaktif tapi fitur browser lain tetap jalan.

## Recording (Beta)

AgentBrowser & StagehandBrowser bisa merekam sesi (review/debug). Tambah `outputDir` untuk mengaktifkan tool `browser_record` + `browser_record_caption`.

```typescript
import { join } from 'node:path'
import { AgentBrowser } from '@mastra/agent-browser'

const browser = new AgentBrowser({
  recording: { outputDir: join(process.cwd(), 'browser-recordings') },
})
```

- Format Motion-JPEG AVI (tanpa `ffmpeg`). Durasi default 30s (hard cap 120s).
- Frame max 1024×720, caption ≤ 80 char, satu recording aktif per proses.
- `outputPath` custom harus absolut dan tetap di dalam `recording.outputDir`.

## Stagehand — Natural Language (cloud-leaning)

Bila butuh targeting natural-language ("press the login button"), Stagehand pakai AI. Tools: `stagehand_navigate`, `stagehand_act`, `stagehand_extract`, `stagehand_observe`, `stagehand_screenshot`.

```typescript
import { StagehandBrowser } from '@mastra/stagehand'

const browser = new StagehandBrowser({
  headless: false,
  model: 'openai/gpt-5.6-sol',
})
```

> Di Mastra, Stagehand = **Browserbase-native (cloud)**. Pakai hanya bila user minta natural-language selector — default tetap AgentBrowser lokal.

## Gotcha

1. Error `"browser executable is missing"` → `npx playwright install chromium`.
2. Screencast butuh `ws` + `@hono/node-ws`; tidak jalan di serverless.
3. Model tanpa vision → `excludeTools: ['browser_screenshot']` (atau `stagehand_screenshot`).
4. Recording maksimal 1 sesi per proses; `outputPath` wajib absolut & di dalam `outputDir`.
5. BrowserViewer hanya meluncurkan Chrome; CLI tool (browser-use dst) harus di-install terpisah.

## Referensi

- Browser overview: https://mastra.ai/docs/browser
- AgentBrowser: https://mastra.ai/integrations/browsers/agent-browser
- BrowserViewer: https://mastra.ai/integrations/browsers/browser-viewer
- Stagehand: https://mastra.ai/integrations/browsers/stagehand
- Firecrawl: https://mastra.ai/integrations/browsers/firecrawl
- MastraBrowser reference: https://mastra.ai/reference/browser/mastra-browser
