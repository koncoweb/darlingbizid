---
name: mastra-connections
description: Panduan Connections di Mastra (Open Source) untuk menghubungkan agent dengan sistem eksternal: MCP (tools/resources, detail lengkap MCPClient/MCPServer/OAuth/elicitation/keamanan), A2A (agent-to-agent lintas framework/vendor), ACP (coding agent seperti Claude Code/OpenCode), dan SDK agents (Claude/Cursor/OpenAI SDK). Gunakan saat agent perlu mendelegasikan kerja ke runtime/agent lain atau memakai tool eksternal.
version: 1.1.0
license: MIT
---

# Mastra Connections — Skill

Panduan menghubungkan Mastra dengan **agent remote, coding agent, runtime SDK provider, dan tool/aset eksternal**. Sumber: https://mastra.ai/docs/connections/overview

## Pilih Jenis Koneksi

Pilih berdasarkan **siapa yang menguasai agent runtime** dan apa yang perlu dipertukarkan.

| Jenis | Pakai saat | Package |
|---|---|---|
| **MCP** | Hubungkan agent ke tool/resource eksternal, ATAU expose agent/tool/workflow Mastra ke sistem MCP lain | `@mastra/mcp` |
| **A2A** | Delegasikan kerja ke agent remote lintas service/framework/vendor/bahasa | `@mastra/core/a2a` + `@mastra/client-js` |
| **ACP** | Jalankan coding agent (Claude Code, Cline, OpenCode) sebagai tool/subagent | `@mastra/acp` |
| **SDK agents** | Register agent berbasis Claude/Cursor/OpenAI SDK; runtime milik provider SDK | `@mastra/claude` / `@mastra/cursor` / `@mastra/openai` |

> **Open Source First:** MCP stdio (command lokal), ACP (proses coding agent lokal), dan SDK agents = jalan lokal/self-host. Registri MCP hosted (Klavis, mcp.run, dll.) dan A2A remote = boundary eksternal — pakai hanya bila perlu.

## MCP — Tool & Resource Eksternal

Model Context Protocol: hubungkan agent ke tool/resource eksternal (`MCPClient`) atau expose Mastra ke klien MCP lain (`MCPServer`).

```bash
npm install @mastra/mcp@latest
```

### Connect ke MCP server (`MCPClient`)

```typescript
import { MCPClient } from '@mastra/mcp'

export const mcpClient = new MCPClient({
  id: 'my-mcp-client',          // unik; wajib bila ada banyak instance config sama
  timeout: 30_000,              // timeout global (default 60000)
  servers: {
    wikipedia: { command: 'npx', args: ['-y', 'wikipedia-mcp'] },   // stdio (lokal)
    weather: {
      url: new URL('https://weather.example.com/mcp'),               // streamable HTTP (fallback SSE)
      requestInit: { headers: { Authorization: `Bearer ${process.env.WEATHER_API_KEY}` } },
    },
  },
})

const assistant = new Agent({
  id: 'assistant',
  model: 'openai/gpt-5.6-sol',
  tools: await mcpClient.listTools(),   // static tools, namespaced serverName_toolName
})
```

**Definisi server (`MastraMCPServerDefinition`):**

| Opsi | Transport | Fungsi |
|---|---|---|
| `command`, `args` | stdio | Jalankan server sebagai subproses lokal |
| `env`, `inheritDefaultEnv` | stdio | Env untuk subproses (default whitelist kurasi, bukan env penuh) |
| `url`, `requestInit`, `eventSourceInit` | HTTP | URL + config fetch/SSE |
| `fetch` | HTTP | Custom fetch (auth dinamis / forward kredensial per-request via param ke-3 `requestContext`) |
| `allowedHosts` | HTTP | Allowlist host yang boleh dihubungi (SSRF protection) |
| `authProvider` | HTTP | Provider OAuth (`MCPOAuthClientProvider`) |
| `requireToolApproval` | — | `true` / fungsi dinamis |
| `forwardInstructions`, `instructionsMaxLength` | — | Suntik instruksi server ke system prompt agent |
| `timeout`, `logger`, `capabilities`, `enableServerLogs`, `protocolVersion` | — | Misc |

**Static vs runtime tools:**

| | Static | Runtime toolsets |
|---|---|---|
| Method | `await mcpClient.listTools()` | `await mcpClient.listToolsets()` |
| Kapan | Config tetap, kredensial bersama | Per-user/per-request, kredensial bisa beda |
| API agent | `tools` di constructor | `toolsets` di `generate()`/`stream()` |

```typescript
const agent = mastra.getAgent('assistant')
const response = await agent.generate(prompt, {
  toolsets: await userMcpClient.listToolsets(),   // kredensial per-request
})
await userMcpClient.disconnect()
```

**Caching tool definitions (cold start / Redis):**

```typescript
const definitions = await mcp.listToolDefinitions()   // serializable, tanpa fungsi/live client
await cache.set('mcp-tools', JSON.stringify(definitions))

const tools = await mcp.toolsFromDefinitions({ definitions: JSON.parse(await cache.get('mcp-tools')) })
// atau rebuild satu tool: await mcp.toolFromDefinition({ serverName, definition })
```

Metode discovery lain: `listToolsWithErrors()`, `listToolsetsWithErrors()`, `listToolDefinitionsWithErrors()` (return per-server `errors`/`errorDetails` + `durations` bila `perServerTimeoutMs` diset).

### Tool approval

```typescript
const mcpClient = new MCPClient({
  servers: {
    github: {
      url: new URL('https://github.example.com/mcp'),
      requireToolApproval: ({ toolName, args, requestContext, annotations }) => {
        if (toolName === 'list_repos') return false
        if (toolName === 'delete_repo') return args.force === true
        return requestContext?.userRole !== 'admin'
      },
    },
  },
})
```

- `requireToolApproval: true` → semua tool butuh approval.
- Fungsi (boleh async) menerima `{ toolName, args, requestContext, annotations }`.
- **Annotations untrusted** (kecuali server tepercaya): `readOnlyHint`/`destructiveHint`/`idempotentHint` hanya hint, bukan batas keamanan.

### Server instructions (`forwardInstructions`)

Server MCP bisa mengiklankan instruksi. Menyuntikkan ke system prompt agent bersifat **opt-in**:

```typescript
servers: { db: { url, forwardInstructions: true, instructionsMaxLength: 512 } }
```

> Security: instruksi disuntik **verbatim** — bisa jadi prompt injection. Hanya enable untuk server tepercaya; review dulu via `getServerInstructions()`.

### Keamanan (Stdio env + SSRF + prompt injection)

- **Stdio env**: subproses TIDAK mewarisi env penuh — hanya whitelist kurasi (POSIX: `HOME/PATH/...`; Windows: `APPDATA/PATH/TEMP/...`). `inheritDefaultEnv: false` → hanya `env` yang kamu list. API key TIDAK diwarisi kecuali eksplisit.
- **SSRF (`allowedHosts`)**: untuk URL dari config tak-terpercaya. Default fetch path memblok host + redirect hop sebelum dikirim; header `Authorization` tidak dibawa lintas origin. Custom `fetch` di-validate post-hoc via `response.url`.
- **Tool response = input model tak-terpercaya**: sanitasi via input/output processor + `requireToolApproval`.

### OAuth authentication

```typescript
import { MCPClient, MCPOAuthClientProvider, createSimpleTokenProvider } from '@mastra/mcp'

const oauthProvider = new MCPOAuthClientProvider({
  redirectUrl: 'http://127.0.0.1:5533/oauth/callback',
  clientMetadata: { redirect_uris: ['http://127.0.0.1:5533/oauth/callback'], client_name: 'My Client', grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'] },
  onRedirectToAuthorization: url => console.log(`Visit: ${url}`),
})

const mcp = new MCPClient({ servers: { protectedServer: { url, authProvider: oauthProvider } } })

if (mcp.getServerAuthState('protectedServer') === 'needs-auth') {
  await mcp.authenticate('protectedServer')   // browser authorization-code flow
}
```

- Satu `MCPOAuthClientProvider` per server (jangan di-share; state per-server bisa tertimpa).
- `createSimpleTokenProvider(token, ...)` untuk testing/token yang sudah ada.
- Persistent storage: implement interface `OAuthStorage` (get/set/delete).

### Elicitation (client side)

Server bisa minta input terstruktur dari user saat tool jalan:

```typescript
await mcpClient.elicitation.onRequest('serverName', async request => {
  // request.message + request.requestedSchema
  return { action: 'accept', content: { name: 'John', email: 'j@example.com' } }
  // atau { action: 'decline' } / { action: 'cancel' }
})
```

### Resource & prompt (`mcpClient.resources` / `mcpClient.prompts`)

- `resources.list()` / `.templates()` / `.read(serverName, uri)` / `.subscribe()` / `.unsubscribe()` / `.onUpdated()` / `.onListChanged()`.
- `prompts.list()` / `.get({ serverName, name, args, version })` / `.onListChanged()`.
- `mcpClient.progress.onUpdate(serverName, handler)` untuk progress notification tool (aktif bila `enableProgressTracking`, default true).

### Instance management (anti memory leak)

- Bikin >1 instance config **identik tanpa `id`** → throw error. Tambah `id` unik, atau `disconnect()` dulu sebelum recreate.

### Expose Mastra sebagai MCP server (`MCPServer`)

```typescript
import { MCPServer } from '@mastra/mcp'

export const mcpServer = new MCPServer({
  id: 'my-mcp-server',
  name: 'My MCP Server',
  version: '1.0.0',
  tools: { weatherTool },          // → tool langsung
  agents: { assistant },           // → tool `ask_assistant` (WAJIB punya description non-empty)
  workflows: { weatherWorkflow },  // → tool `run_weatherWorkflow` (WAJIB description)
})

export const mastra = new Mastra({ mcpServers: { mcpServer } })
```

- Agent/workflow di-convert jadi tool (`ask_<key>` / `run_<key>`); `description` kosong → throw saat init. Nama bentrok → tool eksplisit menang.
- `resources` (`listResources`/`getResourceContent`/`resourceTemplates`), `prompts` (`listPrompts`/`getPromptMessages`), `appResources` untuk MCP Apps.

**Transport:**

```typescript
await server.startStdio()                       // stdio (subproses / npx)
await server.startHTTP({ url, httpPath, req, res })  // streamable HTTP
// startSSE()/startHonoSSE() = deprecated (HTTP+SSE), gunakan startHTTP()
```

- **Serverless** (Cloudflare/Edge/Lambda): `startHTTP({ ..., options: { serverless: true } })` → stateless per-request. `serverlessStreaming: true` untuk progress notification request-scoped. Elicitation/subscription/notif butuh session → tidak jalan di serverless legacy path.
- `protocolVersion: '2026-07-28'` untuk revisi stateless baru (dual-era handler + `cacheHints`).

**Akses context MCP dalam tool** (auth info, session):

```typescript
execute: async (input, context) => {
  const mcpExtra = context?.mcp?.extra ?? context?.requestContext?.get('mcp.extra')
  const authInfo = mcpExtra?.authInfo   // { token, clientId, scopes, extra.user }
}
```

- Populasi `authInfo` otomatis bila `server.auth` diset (`MastraJwtAuth`); custom via `server.mcpOptions.setRequestAuth`.

**Dynamic tool management, logging, progress, elicitation (server side):**

```typescript
await server.toolActions.add({ searchTool })   // tambah saat runtime + notifikasi klien
await server.toolActions.remove(['searchTool'])
await server.sendLoggingMessage({ level: 'info', data: {...} })

execute: async (input, context) => {
  await context.mcp.log('debug', 'Fetching', { input })
  await context.mcp.progress({ progress: i + 1, total: n, message: '...' })
  const result = await context.mcp.elicitation.sendRequest({ message, requestedSchema })
  return result
}
```

**OAuth protection** (protect server kamu): `createOAuthMiddleware({ oauth: { resource, authorizationServers, validateToken }, mcpPath })`.

### Publish stdio server package

Entry point terpisah yang memanggil `startStdio()`, lalu daftarkan di `bin`:

```typescript
#!/usr/bin/env node
import { mcpServer } from './server'
mcpServer.startStdio().catch(err => { console.error(err); process.exit(1) })
```

```json
{ "bin": { "my-mcp-server": "dist/stdio.js" }, "files": ["dist"] }
```

Klien memakainya via `command: 'npx', args: ['-y', '@your-org/my-mcp-server@1.0.0']`.

### MCP Apps (UI interaktif)

Tool serve HTML via resource `ui://`. Set `mcp._meta.ui.resourceUri` + daftarkan HTML di `appResources`:

```typescript
const calculatorTool = createTool({
  id: 'calculatorWithUI',
  mcp: { _meta: { ui: { resourceUri: 'ui://calculator/main' } } },
  execute: async () => ({
    content: [{ type: 'text', text: 'Result shown in app.' }],
    structuredContent: { result: 42 },
  }),
})

const mcpServer = new MCPServer({
  tools: { calculatorTool },
  appResources: { 'ui://calculator/main': { name: 'Calculator', htmlPath: './calculator.html' } },
})
```

- Model lihat `content`, app terima `structuredContent`. HTML pakai `App` dari `@modelcontextprotocol/ext-apps` (`ontoolinput`, `callServerTool`, `sendMessage`, `connect`).
- Server MCP eksternal dengan MCP Apps: `mcpClient.toMCPServerProxies()` → register ke `mcpServers`.

### MCP Registries (hosted, external)

Klavis AI, mcp.run, Composio, Smithery, Apify, Ampersand — simpan signed URL/API key di env. Utamakan `npx`/command lokal bila ada.

## A2A — Agent-to-Agent Remote

Protokol v0.3 (default) + v1.0. Agent card JSON di `.well-known` untuk discovery.

### Konsumsi A2A sebagai subagent (`A2AAgent`)

```typescript
import { Agent } from '@mastra/core/agent'
import { A2AAgent } from '@mastra/core/a2a'

const remoteWeatherAgent = new A2AAgent({
  url: 'https://weather.example.com/api/.well-known/weather-agent/agent-card.json',
  headers: { Authorization: `Bearer ${process.env.WEATHER_AGENT_TOKEN}` },
  retries: 2, backoffMs: 250, maxBackoffMs: 1000, timeoutMs: 30_000,
})

export const supportAgent = new Agent({
  id: 'support-agent',
  model: 'openai/gpt-5.6-sol',
  agents: { remoteWeatherAgent },
})
```

- `url` domain → fetch dari `/.well-known/agent-card.json`; multi-agent → pass URL kartu penuh.
- Stream tidak didukung remote → `A2AAgent.stream()` fallback ke non-streaming.

### Panggil endpoint A2A (client SDK)

```typescript
import { MastraClient } from '@mastra/client-js'

const client = new MastraClient({ baseUrl: 'https://agent.example.com' })
const a2a = client.getA2A('weather-agent')
const card = await a2a.getAgentCard()
```

- `sendMessageStream()` → SSE; `resubscribeTask()` untuk lanjut setelah disconnect.
- v1.0: `client.getA2AV1()` + codecs `@mastra/core/a2a/v1` (tambah `listTasks`).

### Human-in-the-loop (HITL)

- Server: agent suspend → task state `input-required` (suspendPayload + resumeSchema).
- Client: `finishReason === 'suspended'` → `resumeGenerate({ ... }, { runId })`.
- Resume butuh storage; task record in-memory (hilang saat restart / non-sticky scaling).

### Push notifications & signed cards

- `a2a.setTaskPushNotificationConfig({ taskId, pushNotificationConfig })` untuk callback URL (best-effort, in-memory).
- Signing: `server.a2a.agentCardSigning` (privateKey + alg); verify client via `getAgentCard({ verifySignature })` atau `verifyAgentCard` di `A2AAgent`.

## ACP — Coding Agent (Claude Code / OpenCode / Cline)

Jalankan coding agent ACP sebagai subagent atau tool. File I/O lewat `Workspace` Mastra.

```bash
npm install @mastra/acp    # butuh @mastra/core >= 1.34.0
```

| Agent | `command` | `args` |
|---|---|---|
| Cline | `cline` | `['--acp']` |
| OpenCode | `opencode` | `['acp']` |
| Gemini CLI | `gemini` | `['--acp']` |

### Sebagai subagent (`AcpAgent`)

```typescript
import { AcpAgent } from '@mastra/acp'
import { Agent } from '@mastra/core/agent'

const codeAgent = new AcpAgent({
  id: 'code-agent',
  name: 'Code Agent',
  description: 'An ACP-compatible coding agent that can inspect and edit files',
  command: 'opencode',
  args: ['acp'],
  cwd: process.cwd(),
})

export const codeSupervisor = new Agent({
  id: 'code-supervisor',
  model: 'openai/gpt-5.6-sol',
  agents: { codeAgent },
})
```

### Sebagai tool (`createACPTool`)

```typescript
import { createACPTool } from '@mastra/acp'

const codeAgentTool = createACPTool({
  id: 'code-agent',
  description: 'Use an ACP-compatible coding agent to inspect and edit code',
  command: 'opencode',
  args: ['acp'],
  cwd: process.cwd(),
})
```

- `persistSession` default `true` (proses tetap hidup lintas call); `false` → proses terisolasi per prompt.
- `onPermissionRequest` untuk custom approval; default pilih opsi pertama.
- `getAvailableModels()` / `setModel()` untuk model yang bisa dipilih.

## SDK Agents — Runtime Provider SDK

Register agent berbasis SDK provider; `generate()`/`stream()`/`structuredOutput`/observability tetap via Mastra.

### Claude SDK (`@mastra/claude`)

```bash
npm install @mastra/claude @anthropic-ai/claude-agent-sdk
```

```typescript
import { ClaudeSDKAgent } from '@mastra/claude'
import { createSdkMcpServer } from '@anthropic-ai/claude-agent-sdk'

const claudeSDKAgent = new ClaudeSDKAgent({
  id: 'claude-sdk-agent',
  sdkOptions: {
    model: 'claude-sonnet-4-6',
    cwd: process.cwd(),
    mcpServers: { weather: createSdkMcpServer({ name: 'weather', version: '1.0.0', tools: [getTemperature] }) },
    allowedTools: ['mcp__weather__get_temperature'],   // format mcp__<server>__<tool>
  },
})
```

### Cursor SDK (`@mastra/cursor`)

```bash
npm install @mastra/cursor @cursor/sdk
```

```typescript
import { CursorSDKAgent } from '@mastra/cursor'

const cursorSDKAgent = new CursorSDKAgent({
  id: 'cursor-sdk-agent',
  sdkOptions: {
    apiKey: process.env.CURSOR_API_KEY,
    model: { id: 'gpt-5' },           // WAJIB eksplisit untuk local agent
    local: { cwd: process.cwd() },
    mcpServers,
  },
})
```

### OpenAI SDK (`@mastra/openai`)

```bash
npm install @mastra/openai @openai/agents zod
```

```typescript
import { OpenAISDKAgent } from '@mastra/openai'

const openaiSDKAgent = new OpenAISDKAgent({
  id: 'openai-sdk-agent',
  sdkOptions: { name: 'Repository assistant', instructions: '...', model: 'gpt-5', tools: [getTemperature] },
})
```

### Register & pakai

```typescript
export const mastra = new Mastra({
  agents: { claudeSDKAgent, cursorSDKAgent, openaiSDKAgent },
})

const agent = mastra.getAgentById('cursor-sdk-agent')
const stream = await agent.stream('Inspect this project...')
```

- Resume: Claude `resumeGenerate({ sessionId })`, OpenAI `resumeStream({ previousResponseId })`, Cursor `agentId`.
- `structuredOutput`: Claude & OpenAI support; Cursor throw error (SDK tak expose schema output).

## Gotcha

1. `tools: await mcpClient.listTools()` — harus `await` (async), dan panggil `disconnect()` saat selesai.
2. A2A resume/task & push notification **in-memory** — hilang saat restart / tanpa sticky routing.
3. `AcpAgent` butuh `@mastra/core >= 1.34.0`; flag ACP tiap agent berubah antar rilis (cek docs agent).
4. Cursor local agent wajib set `model` eksplisit.
5. MCP tool response = input tak-terpercaya → sanitasi + approval untuk tool sensitif.

## Referensi

- Connections overview: https://mastra.ai/docs/connections/overview
- MCP: https://mastra.ai/docs/connections/mcp
- MCPClient: https://mastra.ai/reference/tools/mcp-client
- MCPServer: https://mastra.ai/reference/tools/mcp-server
- A2A: https://mastra.ai/docs/connections/a2a
- ACP: https://mastra.ai/docs/connections/acp
- SDK agents: https://mastra.ai/docs/connections/sdk-agents
- MCPClient: https://mastra.ai/reference/tools/mcp-client
