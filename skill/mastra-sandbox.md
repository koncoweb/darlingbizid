---
name: mastra-sandbox
description: Panduan Sandbox, Filesystem, dan Code Mode di Mastra (Open Source) untuk AGENT YANG MENG-GENERATE / MENJALANKAN KODE. Mencakup LocalSandbox (native isolation), tool file (read/write/edit/grep), execute_command, createCodeMode (orchestration kode), transport in-process (isolated-vm/quickjs), resolver per user/thread, background process, lifecycle/persistence, dan keamanan network/credential. Gunakan saat agent perlu menulis, menjalankan, atau menguji kode secara aman.
version: 2.0.0
license: MIT
---

# Mastra Sandbox — Skill (untuk Agent Penghasil Kode)

Panduan memberi agent lingkungan untuk **menulis, menjalankan, dan menguji kode** secara terisolasi. Sumber: https://mastra.ai/docs/sandbox/overview + https://mastra.ai/docs/agents/code-mode

## Kapan Pakai

- Agent harus menulis file kode, menjalankan shell/git/build/test, atau instal dependency.
- Clone repo + kerja di lingkungan terpisah.
- Komputasi multi-tool yang lebih akurat dijalankan sebagai kode (bukan token prediction).
- Proses PDF/presentasi/dokumen dengan library khusus.

> Hanya butuh baca/tulis/search file (tanpa eksekusi command) → pakai **filesystem** langsung (lihat `LocalFilesystem`).

## Pola Dasar: Coding Agent + LocalSandbox

```typescript
import { Agent } from '@mastra/core/agent'
import { LocalSandbox, Workspace } from '@mastra/core/workspace'

export const codingAgent = new Agent({
  id: 'coding-agent',
  name: 'Coding agent',
  instructions: 'Use the sandbox to complete coding tasks.',
  model: 'openai/gpt-5.6-sol',
  workspace: new Workspace({
    sandbox: new LocalSandbox({ workingDirectory: './workspace' }),
  }),
})

await codingAgent.generate('List the files in the sandbox directory')
```

> **Warning:** `LocalSandbox` default menjalankan command **langsung di host** (tidak terisolasi/aman). Aktifkan native isolation untuk kode tak-terpercaya (lihat bagian Keamanan).

## Dua Kelompok Tool yang Diberikan

### 1. File tools (dari `filesystem` / `mounts`) — WAJIB untuk agent penulis kode

Agent mendapat tool ini saat `filesystem` dikonfigurasi:

| Tool | Fungsi |
|---|---|
| `read_file` | Baca sebagian/seluruh file |
| `write_file` | Buat / timpa file |
| `edit_file` | Ganti teks yang cocok di file |
| `list_files` | List file & direktori |
| `delete` | Hapus file/direktori |
| `file_stat` | Metadata file/direktori |
| `mkdir` | Buat direktori (termasuk parent) |
| `grep` | Cari isi file dengan regex |
| `ast_edit` | Edit kode struktural (butuh `@ast-grep/napi`) |

```typescript
import { LocalFilesystem, Workspace } from '@mastra/core/workspace'

const workspace = new Workspace({
  filesystem: new LocalFilesystem({ basePath: './workspace' }),
})
```

- `LocalFilesystem` membatasi akses dalam `basePath` (default). Tambah `allowedPaths` untuk path di luar root.
- `readOnly: true` → Mastra menghapus tool tulis. `contained: false` hanya bila akses host penuh disengaja.
- `edit_file` = safe replace; `ast_edit` untuk refactor struktural.

### 2. Sandbox/command tools (dari `sandbox`) — untuk build/test/run

| Tool | Fungsi |
|---|---|
| `execute_command` | Jalankan shell command; return stdout/stderr/exit code. Support `background: true`. |
| `get_process_output` | Output proses background (tail, wait). |
| `kill_process` | Hentikan proses background. |

## Sandbox + Filesystem Bersamaan (mounts)

Untuk program yang butuh akses file **dan** command di path yang sama:

```typescript
import { Workspace, LocalFilesystem, LocalSandbox } from '@mastra/core/workspace'

const workspace = new Workspace({
  sandbox: new LocalSandbox({ workingDirectory: './workspace' }),
  mounts: {
    '/workspace': new LocalFilesystem({ basePath: './persistent' }),
  },
})
```

- `mounts` membuat `CompositeFilesystem` (router path virtual). `LocalSandbox` pakai symlink.
- Tanpa mount, file tools + command tools tetap bisa digabung lewat passing isi file antar tool call.
- `filesystem` dan `mounts` jangan dikonfigurasi bersamaan → error `INVALID_CONFIG`.

> **Warning:** policy approval file-tool dan command-tool **independen**. `requireApproval` untuk `write_file` tak mencegah `execute_command` menulis path yang sama. Bila file hanya boleh diakses via file tools, disable command tools.

## Konfigurasi Tool (disable/rename/approval)

```typescript
import { LocalSandbox, Workspace, WORKSPACE_TOOLS } from '@mastra/core/workspace'

const workspace = new Workspace({
  sandbox: new LocalSandbox({ workingDirectory: './workspace' }),
  tools: {
    requireApproval: true,   // approval untuk semua generated tool
    [WORKSPACE_TOOLS.SANDBOX.EXECUTE_COMMAND]: { enabled: false },  // disable
    [WORKSPACE_TOOLS.FILESYSTEM.WRITE_FILE]: { requireApproval: true },
  },
})
```

- `{ enabled: false }` per-tool → hapus; top-level `enabled: false` → disable semua (per-tool `enabled: true` override).
- `requireApproval` berlaku global kecuali di-override per-tool.

## Code Mode — Orchestrasi Kode dalam Satu Tool

`createCodeMode()` (id default `execute_typescript`) meminta model menulis fungsi TypeScript yang mengorkestrasi tool kamu sebagai `external_*`, lalu menjalankannya di sandbox. Cocok untuk: mengurangi round-trip multi-tool, menghitung matematika akurat, agregasi hasil besar sebelum dikembalikan ke agent.

```typescript
import { Agent } from '@mastra/core/agent'
import { createCodeMode, createTool } from '@mastra/core/tools'
import { LocalSandbox } from '@mastra/core/workspace'
import { z } from 'zod'

const getTopProducts = createTool({ id: 'getTopProducts', /* ... */ })
const getProductRatings = createTool({ id: 'getProductRatings', /* ... */ })

const { tool, instructions } = createCodeMode({
  tools: { getTopProducts, getProductRatings },
  sandbox: new LocalSandbox(), // WAJIB (jalan di host) — lihat catatan keamanan
})

const agent = new Agent({
  id: 'shop-assistant',
  instructions: ['You are a helpful assistant.', instructions],
  model: 'openai/gpt-5.6-sol',
  tools: { execute_typescript: tool },
})
```

- `createCodeMode()` punya allow-list sendiri — panggil beberapa kali dengan `id` beda untuk scoping least-privilege.
- Transport default menulis program ke host + `node`. Remote sandbox (E2B) butuh transport khusus (`E2BCodeModeTransport`).

### Transport In-Process (tanpa proses eksternal, Open Source)

```typescript
import { createCodeMode } from '@mastra/core/tools'
import { IsolatedVmCodeModeTransport } from '@mastra/isolated-vm'

const { tool, instructions } = createCodeMode(
  { tools }, // tanpa sandbox
  new IsolatedVmCodeModeTransport({ memoryLimitMb: 128 }),
)
```

- `IsolatedVmCodeModeTransport` (V8 isolate, native addon) — butuh flag `--no-node-snapshot` di Node 20+.
- `QuickJsCodeModeTransport` (WASM, tanpa native addon) untuk serverless — lebih lambat.

## Akses Sandbox dari Tool / Workflow Step

```typescript
import { createTool } from '@mastra/core/tools'

export const startServerTool = createTool({
  id: 'start-server',
  execute: async ({ command }, ctx) => {
    if (!ctx.workspace || !ctx.requestContext) throw new Error('Butuh workspace execution context')
    const sandbox = await ctx.workspace.resolveSandbox({ requestContext: ctx.requestContext })
    if (!sandbox?.processes) throw new Error('Sandbox tidak mendukung background process')
    const server = await sandbox.processes.spawn(command)
    return { pid: server.pid }
  },
})
```

## LocalSandbox — Native Isolation (Keamanan)

```typescript
const sandbox = new LocalSandbox({
  workingDirectory: './workspace',
  isolation: 'seatbelt',   // macOS (sandbox-exec); 'bwrap' di Linux (Bubblewrap)
  nativeSandbox: {
    allowNetwork: false,
    readOnlyPaths: ['./reference-data'],
  },
})
```

- Cek ketersediaan: `LocalSandbox.detectIsolation()`.
- `nativeSandbox` mengontrol network, read-only/writable path, write ke working dir, system binaries.
- Native isolation block network default (kecuali `allowNetwork: true`).

## Sandbox per User / Thread (Resolver)

```typescript
const workspace = new Workspace({
  sandbox: async ({ requestContext }) => {
    const userId = requestContext.get('user-id') as string
    const sandbox = new DaytonaSandbox({ id: `user-${userId}` })
    await sandbox.start()
    return sandbox
  },
  sandboxCacheKey: ({ requestContext }) => requestContext.get('user-id') as string,
})
```

> **Warning:** Sandbox dari resolver dimiliki aplikasi. Destroy + `workspace.clearSandboxCache(cacheKey)` saat user/thread/session berakhir. `workspace.destroy()` TIDAK destroy resolver-returned sandboxes. Dengan resolver, semua tool diekspos; tool tak didukung backend gagal dengan `SandboxFeatureNotSupportedError`.

## Background Processes

```typescript
const workspace = new Workspace({
  sandbox: new LocalSandbox({ workingDirectory: './workspace' }),
  tools: {
    [WORKSPACE_TOOLS.SANDBOX.EXECUTE_COMMAND]: {
      backgroundProcesses: {
        onStdout: (data, { pid }) => console.log(`[${pid}] ${data}`),
        onStderr: (data, { pid }) => console.error(`[${pid}] ${data}`),
        onExit: ({ pid, exitCode }) => console.log(`Process ${pid} exited: ${exitCode}`),
      },
    },
  },
})
```

- Default: background process mewarisi abort signal agent (stop saat agent disconnect). Set `abortSignal` custom / `null`/`false` agar lanjut.

## Lifecycle & Persistence

| Konfigurasi | Siapa berbagi sandbox |
|---|---|
| Mastra-level | Agent yang mewarisi config dari instance Mastra |
| Agent-level | Semua request agent tsb |
| Resource-scoped resolver | Satu sandbox per resource ID |
| Thread-scoped resolver | Thread mempertahankan sandbox lintas request |

- **Start**: `workspace.init()` hanya untuk static sandbox (surfacing error saat startup). Resolver sandbox mulai sendiri saat request.
- **Hooks**: `onStart` / `onStop` / `onDestroy`.
- **Cleanup**: `mastra.shutdown()` (custom server) / `workspace.destroy()` (standalone).
- **Persistence**: backend-specific; file/proses tidak dijamin bertahan. `id` bukan jaminan lintas backend.

## Network & Credential Safety

- Network policy bervariasi per backend — cek sebelum run kode tak-terpercaya.
- Remote: `sandbox.networking?.getPortUrl(8000)` untuk expose port preview.
- Contoh Daytona: `networkBlockAll: true` + `domainAllowList: 'registry.npmjs.org,api.github.com'`.

Env var hanya untuk command yang butuh, scoped ke task:

```typescript
await sandbox.executeCommand('node', ['scripts/download-reports.js'], {
  env: { REPORTS_READ_TOKEN: process.env.REPORTS_READ_TOKEN },
})
```

## Gotcha

1. `LocalSandbox` default = command jalan di **host** tanpa isolasi. Untuk kode tak-terpercaya wajib `isolation` (seatbelt/bwrap) atau transport in-process.
2. `filesystem` + `mounts` tak boleh bareng → `WorkspaceError INVALID_CONFIG`.
3. Sandbox resolver harus di-destroy manual + `clearSandboxCache` (bukan `workspace.destroy()`).
4. Code mode butuh `sandbox` eksplisit (LocalSandbox) ATAU transport in-process (isolated-vm/quickjs) — remote sandbox butuh transport khusus.
5. `ast_edit` hanya muncul bila `@ast-grep/napi` terinstall.

## Catatan Open Source (Self-host)

- `LocalSandbox` (Seatbelt/Bubblewrap) + `LocalFilesystem` + `Workspace` = self-host aman, tanpa cloud.
- `IsolatedVmCodeModeTransport` / `QuickJsCodeModeTransport` = isolasi in-process, tanpa proses eksternal.
- Docker sandbox = self-host container.
- Hindari E2B/Daytona/Modal/Platform sandbox (cloud) kecuali perlu skala/boundary eksternal.

## Referensi

- Sandbox overview: https://mastra.ai/docs/sandbox/overview
- Code mode: https://mastra.ai/docs/agents/code-mode
- Filesystem: https://mastra.ai/docs/sandbox/filesystem
- Search: https://mastra.ai/docs/sandbox/search
- Computer use: https://mastra.ai/docs/sandbox/computer
- LocalSandbox: https://mastra.ai/reference/workspace/local-sandbox
- createCodeMode: https://mastra.ai/reference/tools/create-code-mode
- SandboxProcessManager: https://mastra.ai/reference/workspace/process-manager
- Workspace class: https://mastra.ai/reference/workspace/workspace-class
