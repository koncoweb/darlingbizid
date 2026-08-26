# Kontrak agent — Darling pembeli

Repo: `koncoweb/darlingbizid`. Branch kerja pembeli: `removafastapi` dan turunannya.

## Wajib baca sebelum kode

1. [README.md](README.md) — indeks
2. [DECISIONS.md](DECISIONS.md) — jangan dilanggar
3. [ARCHITECTURE.md](ARCHITECTURE.md) — rute + alur
4. [DATABASE.md](DATABASE.md) — skema / RPC
5. [FILES.md](FILES.md) — file mana yang diedit
6. Skill InsForge: `insforge` + `insforge-cli` (bukan tebak API)

## Dua pohon kode

| Pohon | Isi |
| --- | --- |
| `frontend/` | CRA historis (React Router). Masih jalan, tapi **bukan** target fitur baru pembeli. |
| Preview App Builder | TanStack Start — tempat fitur `/lapak/:id`, borong RPC, tracking. Port ke repo ini dengan mengikuti ARCHITECTURE + DECISIONS. |

Jangan menambah Supabase/Firebase. Jangan menghidupkan FastAPI.

## Rute target (pembeli)

`/` peta katalog · `/lapak/:id` satu pedagang · `/video` · `/borong` · `/borong/pesanan/:id` · `/panggil/:id` · `/akun`

Deep-link: ke `/lapak/:id` (opsional `?from=borong&paket=<uuid>`). Jangan lempar ke list kalau pedagang sudah diketahui.

## Backend

- Project Darling, host `https://f9erf4m8.ap-southeast.insforge.app`
- Insert SDK: `.insert([{ ... }])`
- Patungan: RPC `ikut_paket_borong` / `batal_pesanan_borong` — bukan `UPDATE terambil`
- DDL: `npx -y @insforge/cli db migrations new` lalu `up`. File contoh: `migrations/20260826043932_tighten-paket-borong.sql`
