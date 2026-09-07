---
name: mastra-storage
description: Panduan Storage (persistence layer) di Mastra (Open Source): libSQL/PostgreSQL/MongoDB, domain storage (memory/workflows/observability/scores/schedules/threadState), instance vs agent-level, composite storage (MastraCompositeStore: default/editor/domains, disable domain, ClickHouse, closing connections), retention/prune, dan pemilihan backend berdasarkan data shape. Gunakan saat agent perlu state yang bertahan setelah restart, memory persisten, atau observability yang tersimpan.
version: 1.1.0
license: MIT
---

# Mastra Storage — Skill

Panduan **storage** (lapisan persistence) Mastra: menjaga memory, workflow state, observability, eval result, schedule, dan long-running agent state tetap ada setelah restart. Sumber: https://mastra.ai/docs/storage

## Kapan Configure Storage

Default Mastra memakai **in-memory store** (hilang saat proses exit) — cocok untuk test/eksperimen singkat. Konfigurasi **persistent adapter** bila:

- Agent perlu mengingat pesan/fakta user lintas restart.
- Workflow suspend & resume setelah restart.
- Traces/metrics/logs/scores/feedback tetap tersedia untuk analisis.
- Schedule & background task lanjut lintas deploy.
- Banyak proses runtime baca/tulis state yang sama.

## Domain Storage

Storage diorganisir dalam **domain**; tiap adapter mengimplementasikan satu atau lebih domain.

| Domain | Isi |
|---|---|
| `memory` | Thread, message, resource, working memory |
| `workflows` | Snapshot workflow untuk suspend/resume |
| `observability` | Traces, spans, metrics, logs, feedback |
| `scores` | Record skor eval |
| `datasets` | Dataset + item (untuk evals/experiments) |
| `experiments` | Run + hasil per-item |
| `backgroundTasks` | Record task + execution state |
| `schedules` | Definisi schedule + trigger history |
| `threadState` | Durable task/goal/thread state |

Adapter support bervariasi per domain. Daftar lengkap: https://mastra.ai/reference/storage/overview

## Pilih Backend Berdasarkan Data Shape

- `memory` — read/write row tiap call → **transactional DB** (libSQL, PostgreSQL, MongoDB).
- `observability` — telemetry volume tinggi + agregasi → **OLAP/analytics** (ClickHouse, DuckDB) atau store khusus.
- `workflows` — snapshot durable → DB persistent yang reliable.
- `scores`/`datasets`/`experiments` — frekuensi rendah, dibaca belakangan.
- `schedules` — butuh adapter yang implement `schedules` domain.

Beda kebutuhan per domain → **composite storage** (routing domain ke backend berbeda).

## Quickstart Lokal (Open Source)

Gunakan **libSQL** file-backed (tanpa server DB terpisah):

```bash
npm install @mastra/libsql@latest
```

```typescript
import { Mastra } from '@mastra/core'
import { LibSQLStore } from '@mastra/libsql'

export const mastra = new Mastra({
  storage: new LibSQLStore({
    id: 'mastra-storage',
    url: 'file:./mastra.db',
  }),
})
```

> **Path absolut** bila `mastra dev` + aplikasi berbagi DB (relative path resolve per working dir):
> `url: 'file:/absolute/path/to/project/mastra.db'`

Mastra otomatis `init()` (buat schema) saat storage di-pass ke `Mastra`. Untuk storage standalone tanpa `Mastra`, panggil `await storage.init()` eksplisit, lalu `storage.getStore('memory')` untuk akses domain store.

**URL libSQL:**

| URL | Kapan |
|---|---|
| `file:./mastra.db` | Dev lokal (file) |
| `:memory:` | Test (reset saat proses berubah) |
| `libsql://...turso.io` + `authToken` | Remote (Turso — cloud) |

> **Warning:** file storage tidak jalan di serverless ephemeral. Untuk serverless butuh remote DB (Turso). Utamakan file lokal untuk self-host/dev.

## Produksi

PostgreSQL default yang baik untuk kebanyakan tim:

```typescript
import { PostgresStore } from '@mastra/pg'

export const mastra = new Mastra({
  storage: new PostgresStore({
    id: 'mastra-storage',
    connectionString: process.env.DATABASE_URL,
  }),
})
```

MongoDB:

```typescript
import { MongoDBStore } from '@mastra/mongodb'

export const mastra = new Mastra({
  storage: new MongoDBStore({
    id: 'mastra-storage',
    uri: process.env.MONGODB_URI,
    dbName: process.env.MONGODB_DB_NAME,
  }),
})
```

Panduan produksi:
- Managed DB dengan backup/monitoring/connection pooling.
- **Jangan** pakai `file:./mastra.db` di multi-process production.
- Route domain volume tinggi (`observability`) ke backend khusus via composite storage.
- Konfigurasi **retention** + panggil `storage.prune()` dari scheduler/maintenance job.
- Pilih provider berdasarkan domain yang dipakai (schedule butuh adapter `schedules`).

## Configuration Scope

### Instance-level

Dibagi oleh semua agent/workflow/observability/evals/schedule di instance `Mastra` yang sama:

```typescript
export const mastra = new Mastra({ storage: new PostgresStore({ ... }) })
```

### Agent-level

Dikonfigurasi di `Memory`; override storage instance **hanya untuk memory agent itu**:

```typescript
import { Agent } from '@mastra/core/agent'
import { Memory } from '@mastra/memory'
import { PostgresStore } from '@mastra/pg'

export const supportAgent = new Agent({
  id: 'support-agent',
  model: 'openai/gpt-5.6-sol',
  memory: new Memory({
    storage: new PostgresStore({
      id: 'support-agent-storage',
      connectionString: process.env.SUPPORT_AGENT_DATABASE_URL,
    }),
  }),
})
```

## Composite Storage

`MastraCompositeStore` (termasuk di `@mastra/core`) menyusun domain storage dari **provider berbeda**. Domain class di-export dari tiap package storage (`MemoryLibSQL`, `WorkflowsPG`, `ScoresPG`, `MemoryStorageMongoDB`, `ObservabilityStorageClickhouse`, dll.).

### Basic composition

```typescript
import { MastraCompositeStore } from '@mastra/core/storage'
import { WorkflowsPG, ScoresPG } from '@mastra/pg'
import { MemoryLibSQL } from '@mastra/libsql'
import { Mastra } from '@mastra/core'

export const mastra = new Mastra({
  storage: new MastraCompositeStore({
    id: 'composite',
    domains: {
      memory: new MemoryLibSQL({ url: 'file:./local.db' }),
      workflows: new WorkflowsPG({ connectionString: process.env.DATABASE_URL }),
      scores: new ScoresPG({ connectionString: process.env.DATABASE_URL }),
    },
  }),
})
```

### Dengan `default` storage (fallback)

```typescript
const pgStore = new PostgresStore({ id: 'pg', connectionString: process.env.DATABASE_URL })

export const mastra = new Mastra({
  storage: new MastraCompositeStore({
    id: 'composite',
    default: pgStore,                          // fallback untuk domain tak di-override
    domains: {
      memory: new MemoryLibSQL({ url: 'file:./local.db' }),   // override domain ini
    },
  }),
})
```

### Mixed backends (memory/workflow di MongoDB, observability ke ClickHouse)

```typescript
import { ObservabilityStorageClickhouse } from '@mastra/clickhouse'
import { MemoryStorageMongoDB, WorkflowsStorageMongoDB } from '@mastra/mongodb'

export const mastra = new Mastra({
  storage: new MastraCompositeStore({
    id: 'composite',
    domains: {
      memory: new MemoryStorageMongoDB({ uri: process.env.MONGODB_URI, dbName: 'mastra_memory' }),
      workflows: new WorkflowsStorageMongoDB({ uri: process.env.MONGODB_URI, dbName: 'mastra_workflows' }),
      observability: new ObservabilityStorageClickhouse({
        url: process.env.CLICKHOUSE_URL,
        username: process.env.CLICKHOUSE_USERNAME,
        password: process.env.CLICKHOUSE_PASSWORD,
      }),
    },
  }),
})
```

### Disable domain (`false`)

Set domain ke `false` → tidak di-persist (TIDAK fallback ke `default`/`editor`):

```typescript
storage: new MastraCompositeStore({
  id: 'composite',
  default: pgStore,
  domains: { observability: false },   // jangan simpan traces/spans
})
```

### Options

| Opsi | Fungsi |
|---|---|
| `id` | Identifier unik instance |
| `default` | Adapter fallback untuk domain tak di-override |
| `editor` | Adapter untuk domain Editor (stored agents, prompt blocks, scorers, MCP client/server, workspaces, skills); prioritas di atas `default`, di bawah override domain |
| `domains` | Override per-domain (menang atas `editor` & `default`); `false` = disable |
| `disableInit` | `true` → nonaktifkan auto-init, wajib panggil `init()` manual |

### Initialization

- Di-pass ke `Mastra` → `init()` otomatis (init tiap domain independen).
- Standalone: `await storage.init()` eksplisit, lalu `storage.getStore('memory')` untuk akses domain store.

### Closing connections

`close()` melepas koneksi semua store (default, editor, tiap domain). Saat di-pass ke `Mastra`, `shutdown()` memanggil `close()`:

```typescript
process.on('SIGTERM', async () => { await mastra.shutdown() })
```

> Store yang dibangun **hanya untuk menyuplai satu domain** tidak bisa diakses lewat composite. Simpan referensinya & `close()` sendiri (misal `clickhouseStore.close()` setelah `mastra.shutdown()`).

### Use case: dev lokal vs produksi per domain

```typescript
domains: {
  memory: process.env.NODE_ENV === 'development'
    ? new MemoryLibSQL({ url: 'file:./dev.db' })
    : new MemoryPG({ connectionString: process.env.DATABASE_URL }),
  workflows: new WorkflowsPG({ connectionString: process.env.DATABASE_URL }),
  scores: new ScoresPG({ connectionString: process.env.DATABASE_URL }),
}
```

### Use case: observability ke ClickHouse (volume tinggi)

Observability bisa membanjiri DB general-purpose (satu interaksi = ratusan span). Route ke ClickHouse:

```typescript
import { ObservabilityStorageClickhouseVNext } from '@mastra/clickhouse'

domains: {
  // ...memory/workflows/scores ke PG
  observability: new ObservabilityStorageClickhouseVNext({
    url: process.env.CLICKHOUSE_URL,
    username: process.env.CLICKHOUSE_USERNAME,
    password: process.env.CLICKHOUSE_PASSWORD,
  }),
}
```

- `ObservabilityStorageClickhouseVNext` = implementasi current; `ObservabilityStorageClickhouse` = legacy (masih didukung).
- **Replicated ClickHouse** (self-managed multi-replica): set `replication: { cluster: 'production_cluster' }` → emit `ReplicatedMergeTree` + `ON CLUSTER`. Jangan set di ClickHouse Cloud (cloud rewrite ke `SharedMergeTree`).
- Wajib composite bila provider storage tak mendukung observability (Convex, DynamoDB, Cloudflare, dll.).

## Retention & `prune()`

Storage tumbuh tanpa batas secara default. Gunakan retention opt-in (age-based per tabel) + `prune()`:

```typescript
import { LibSQLStore } from '@mastra/libsql'

const storage = new LibSQLStore({
  id: 'mastra-storage',
  url: 'file:./mastra.db',
  retention: {
    memory: {
      messages: { maxAge: '30d' },
      threads: { maxAge: '90d', batchSize: 500 },
    },
    observability: { spans: { maxAge: '7d' } },
  },
})

// Mastra TIDAK menjalankan prune otomatis — wire ke cron/scheduler sendiri.
const results = await storage.prune({ maxRows: 50_000, pauseMs: 50 })
for (const r of results) console.log(`${r.domain}.${r.table}: deleted ${r.deleted}, done=${r.done}`)
```

- `maxAge`: string ber-suffix (`ms/s/m/h/d/w`) atau ms. `batchSize` default 1000.
- `prune()` batched, bounded, resumable, cancellable (`signal`); aman untuk tabel jutaan row. Tidak reclaim disk (tidak `VACUUM`).
- Satu tabel tanpa policy = disimpan selamanya. `PruneResult.done: false` → masih ada row, panggil `prune()` lagi.
- Index anchor dibuat lazy saat `prune()` pertama (bukan `init()`).

**Retention hanya untuk growth tables** (riwayat percakapan, telemetry, job/run record, fire history) — bukan user-authored artifacts/config.

**Tabel retention-eligible (anchor):**

| Domain | Table key | Anchor | Ukur |
|---|---|---|---|
| `memory` | `threads`/`messages`/`resources` | `createdAt` | Umur |
| `threadState` | `threadState` | `updatedAt` | Inactivity |
| `observability` | `spans` | `startedAt` | Umur span |
| `workflows` | `workflowSnapshot` | `updatedAt` | Inactivity |
| `backgroundTasks` | `backgroundTasks` | `completedAt` | Sejak selesai (in-flight NULL tak di-prune) |
| `experiments` | `experiments` | `completedAt` | Sejak selesai (cascade hasil) |
| `schedules` | `triggers` | `actual_fire_at` | Umur fire history |

> `observational_memory` tidak punya timestamp anchor → tidak bisa age-prune.

**MongoDB TTL index** (alternatif `prune()` — zero-maintenance, fixed period):

```typescript
const storage = new MongoDBStore({
  id: 'mongodb-storage',
  uri: process.env.MONGODB_URI!,
  dbName: process.env.MONGODB_DB_NAME!,
  indexes: [
    { collection: 'mastra_messages', keys: { createdAt: 1 }, options: { expireAfterSeconds: 30 * 24 * 60 * 60 } },
    { collection: 'mastra_ai_spans', keys: { startedAt: 1 }, options: { expireAfterSeconds: 7 * 24 * 60 * 60 } },
  ],
})
```

## Supported Providers (Open Source First)

| Provider | Sifat | Kapan |
|---|---|---|
| **libSQL** (`@mastra/libsql`) | File SQLite lokal / remote | Dev & self-host default |
| **PostgreSQL** (`@mastra/pg`) | Self-host via Docker / managed | Produksi default |
| **MongoDB** (`@mastra/mongodb`) | Self-host / managed | Produksi |
| DuckDB / ClickHouse | OLAP lokal/cloud | Observability volume tinggi |
| Turso / Neon / Upstash / Aurora / D1 / Convex | Cloud managed | Hanya bila perlu (serverless/scale) |

> **Open Source First:** libSQL (file), PostgreSQL (Docker), MongoDB (Docker), DuckDB = self-host. Turso/Neon/Upstash/Mastra Platform = cloud berbayar — hindari default.

## Gotcha

1. Tanpa storage, `Memory` dan workflow suspend/resume **tidak persisten** (in-memory).
2. `file:./mastra.db` di multi-process / serverless → tidak aman; pakai path absolut untuk berbagi dev + Studio.
3. `prune()` **tidak otomatis** — wajib di-wire ke scheduler sendiri; Mastra tidak menjalankannya.
4. `prune()` tidak reclaim disk — perlu `VACUUM` (self-host libSQL) / `VACUUM FULL` (Postgres) / `compact` (MongoDB).
5. Retention hanya untuk growth tables; `observational_memory` tak bisa age-prune.
6. Agent-level storage hanya override `memory` domain agent itu.

## Referensi

- Storage overview: https://mastra.ai/docs/storage
- Storage reference (domains/schemas): https://mastra.ai/reference/storage/overview
- Composite storage: https://mastra.ai/reference/storage/composite
- Retention: https://mastra.ai/reference/storage/retention
- libSQL: https://mastra.ai/integrations/databases/libsql
- PostgreSQL: https://mastra.ai/integrations/databases/postgresql
- MongoDB: https://mastra.ai/integrations/databases/mongodb
- ClickHouse: https://mastra.ai/integrations/databases/clickhouse
