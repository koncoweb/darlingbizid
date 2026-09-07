---
name: mastra-memory
description: Panduan mengkonfigurasi Memory di Mastra (Open Source) agar agent mengingat riwayat percakapan, preferensi, dan fakta. Mencakup message history, Observational Memory, working memory, semantic recall, multi-user threads, multi-agent scoping, dan storage. Gunakan saat membangun percakapan multi-turn yang perlu konteks lintas sesi.
version: 1.0.0
license: MIT
---

# Mastra Memory — Skill

Panduan konfigurasi **Memory** di Mastra. Sumber: https://mastra.ai/docs/memory/overview

## Konsep

Memory memungkinkan agent mengingat pesan user, balasan agent, dan hasil tool lintas interaksi. Fitur:

| Fitur | Fungsi |
|---|---|
| Message history | Simpan riwayat pesan (default on) |
| Observational Memory | Kompres riwayat lama jadi observasi padat (background agent) |
| Working memory | Data user terstruktur (nama, preferensi, goals) |
| Semantic recall | Ambil pesan relevan berdasarkan makna, bukan kata kunci |
| Multi-user threads | Bagikan satu thread antar banyak user |

**Kapan pakai:** percakapan multi-turn yang perlu merujuk pertukaran sebelumnya atau mengingat preferensi/fakta. **Skip** untuk request single-turn yang independen.

## Quickstart

1. Install dependency:
```bash
npm install @mastra/memory@latest @mastra/libsql@latest
```

2. Tambah storage ke instance Mastra (**wajib** — memory butuh storage):
```typescript
import { Mastra } from '@mastra/core'
import { LibSQLStore } from '@mastra/libsql'

export const mastra = new Mastra({
  storage: new LibSQLStore({ id: 'mastra-storage', url: ':memory:' }),
})
```

3. Buat `Memory` dan pass ke agent:
```typescript
import { Agent } from '@mastra/core/agent'
import { Memory } from '@mastra/memory'

export const memoryAgent = new Agent({
  id: 'memory-agent',
  name: 'Memory Agent',
  memory: new Memory({ options: { lastMessages: 20 } }),
})
```

> **Penting:** selalu beri `id` pada `LibSQLStore`.

## Message History

Pass `memory` dengan `resource` + `thread` saat generate:

```typescript
await memoryAgent.generate('Ingat, warna favorit saya biru.', {
  memory: { resource: 'user-123', thread: 'conversation-123' },
})

// Recall dengan resource + thread yang sama
const res = await memoryAgent.generate("Apa warna favorit saya?", {
  memory: { resource: 'user-123', thread: 'conversation-123' },
})
// "Warna favoritmu biru."
```

- `resource` — identifier stabil untuk user/entitas.
- `thread` — ID yang mengisolasi percakapan/sesi tertentu.

> **Warning:** tiap thread punya owner (`resourceId`) yang **tidak bisa diubah** setelah dibuat. Jangan pakai ulang thread ID yang sama untuk owner berbeda.

## Observational Memory

Untuk percakapan panjang, riwayat mentah memenuhi context window. Observational Memory menjalankan **background agent** yang mengompres pesan lama jadi observasi padat.

```typescript
const memoryAgent = new Agent({
  memory: new Memory({
    storage: getStorage(),
    options: {
      observationalMemory: {
        model: 'openai/gpt-5-mini',      // model untuk observasi/refleksi
        scope: 'thread',                  // 'thread' | 'resource'
        observation: { messageTokens: 300, bufferTokens: 150 },
        reflection: { observationTokens: 800 },
      },
    },
  }),
})
```

- Bentuk objek memberi kontrol buffer/refleksi; bentuk boolean (`true`) tetap didukung untuk default.
- **Wajib storage** (di instance Mastra atau Agent constructor).

## Working Memory & Semantic Recall

- **Working memory** — data user terstruktur, diinjeksi sebagai system message. Default `scope: 'resource'`.
- **Semantic recall** — ambil pesan relevan secara semantik. Butuh vector store + embedder.

### Working Memory dengan Schema (state bidireksional)

Definisikan schema Zod agar user & agent sama-sama bisa mengedit state; perubahan di-surface via event `STATE_DELTA`.

```typescript
const agent = new Agent({
  memory: new Memory({
    storage: getStorage(),
    options: {
      workingMemory: {
        enabled: true,
        scope: 'thread',   // 'thread' | 'resource'
        schema: z.object({
          recipe: z.object({
            ingredients: z.array(z.object({ icon: z.string(), name: z.string(), amount: z.string() })),
            instructions: z.array(z.string()),
          }),
        }),
      },
    },
  }),
})
```

## Multi-User Threads

Bagikan satu thread antar banyak user. Detail: https://mastra.ai/docs/memory/multi-user-threads

## Multi-Agent Memory Scoping

Saat supervisor mendelegasikan ke subagent, Mastra **mengisolasi memory subagent otomatis**:

- **Thread ID** — unik per delegasi (subagent mulai riwayat bersih).
- **Resource ID** — `{parentResourceId}-{agentName}` (stabil lintas delegasi; fakta resource-scoped persisten).
- **Memory instance** — subagent tanpa memory mewarisi memory supervisor; memory sendiri menang bila didefinisikan.

### Share memory antar agent (di luar delegasi)

```typescript
// Resource-scoped (working memory + semantic recall + observations berbagi)
await researcher.generate('...', { memory: { resource: 'project-42', thread: 'research-session' } })
await writer.generate('...', { memory: { resource: 'project-42', thread: 'writing-session' } })

// Thread-scoped (bagikan riwayat penuh — observational memory default)
// pakai resource + thread yang sama
```

## Switch Memory per Request

```typescript
const premiumMemory = new Memory()
const standardMemory = new Memory()

const memoryAgent = new Agent({
  memory: ({ requestContext }) => {
    const tier = requestContext.get('user-tier')
    return tier === 'enterprise' ? premiumMemory : standardMemory
  },
})
```

## Observability

Enable tracing untuk monitor/debug memory. Buka Studio → tab Observability → buka trace LLM call span untuk lihat pesan/observasi yang dimasukkan ke konteks.

## Catatan Open Source

- `@mastra/memory` + `@mastra/libsql` (SQLite) = self-host, tanpa cloud.
- Storage `:memory:` untuk dev; pakai `file:./mastra.db` (persisten) atau `@mastra/pg` (Postgres self-host) untuk produksi.
- Hindari managed storage cloud kecuali diminta.

### LibSQLStore — URL & AuthToken

```typescript
new LibSQLStore({
  id: 'mastra-storage',
  url: process.env.TURSO_DATABASE_URL || 'file:./.mastra-demo.db',
  authToken: process.env.TURSO_AUTH_TOKEN || '',   // kosong untuk file lokal
})
```

| URL | Keterangan |
|---|---|
| `file:./mastra.db` | SQLite lokal (persisten) |
| `file::memory:` | In-memory (dev, non-persisten) |
| `libsql://my-db-xyz.turso.io` | Turso cloud (perlu `authToken`) |

> Selalu beri `id` pada `LibSQLStore`; `authToken` wajib hanya untuk URL `libsql://`.

## Referensi

- Overview: https://mastra.ai/docs/memory/overview
- Memory Class: https://mastra.ai/reference/memory/memory-class
- Observational Memory: https://mastra.ai/docs/memory/observational-memory
- Working Memory: https://mastra.ai/docs/memory/working-memory
- Semantic Recall: https://mastra.ai/docs/memory/semantic-recall
- Multi-User Threads: https://mastra.ai/docs/memory/multi-user-threads
- Memory Processors: https://mastra.ai/docs/memory/memory-processors
