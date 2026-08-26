# Darling

Aplikasi mobile-first untuk **pembeli** makanan kaki lima di Indonesia. Cari pedagang **keliling** dan **menetap** di peta, panggil gerobak, ikut paket borong, tonton video promo.

**Fokus sekarang: sisi pembeli.** App pedagang akan terpisah.

## Dokumentasi

| | |
| --- | --- |
| Indeks | [docs/README.md](docs/README.md) |
| Agent | [docs/AGENTS.md](docs/AGENTS.md) |
| Keputusan | [docs/DECISIONS.md](docs/DECISIONS.md) |
| Arsitektur | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) |
| Database | [docs/DATABASE.md](docs/DATABASE.md) |
| File kode | [docs/FILES.md](docs/FILES.md) |
| PRD | [memory/PRD.md](memory/PRD.md) |

## Stack

| Lapisan | Teknologi |
| --- | --- |
| Peta | **Google Maps JavaScript API** — oranye keliling, hijau menetap, abu offline, biru pembeli |
| Data | [InsForge](https://insforge.dev) Postgres + RLS + Auth — **bukan** Supabase/Firebase |
| UI | React 19, CRA + CRACO, Tailwind, TanStack Query (`frontend/`) |
| Backend lama | FastAPI + Mongo **sudah dihapus** (cabang `removafastapi`) |

Project: [f9erf4m8.ap-southeast.insforge.app](https://f9erf4m8.ap-southeast.insforge.app)

## Rute target pembeli

| Path | Layar |
| --- | --- |
| Peta | Katalog sekitar |
| `/lapak/:id` | Satu pedagang — tanpa list |
| `/video` | Feed. Paket borong hanya jika kantin punya paket |
| `/borong` | Patungan kantin, tunai pas ambil |
| `/panggil/:id` | Tracking gerobak |
| `/akun` | Masuk, riwayat |

## Aturan singkat

- Keliling = gerobak ke kamu. Menetap = kamu ke kantin.
- Pedagang sudah diketahui → `/lapak/:id`, bukan list.
- Patungan lewat RPC `ikut_paket_borong`.
- Bayar tunai. QRIS belum.

## Menjalankan frontend

Salin `frontend/.env.example` → `frontend/.env`:

```bash
cd frontend && yarn install && yarn start
```

`REACT_APP_INSFORGE_URL` · `REACT_APP_INSFORGE_ANON_KEY` · `REACT_APP_GOOGLE_MAPS_API_KEY`

## Cabang

- `main` — snapshot awal (FastAPI legacy)
- `removafastapi` — InsForge only, fokus pembeli
