# Darling — PRD

Dokumen teknis: [`../docs/README.md`](../docs/README.md).  
Keputusan: [`../docs/DECISIONS.md`](../docs/DECISIONS.md).

## Problem

Pembeli cari jajan kaki lima: **keliling** (gerobak) dan **menetap** (kantin). Lihat di peta, panggil gerobak yang aktif, atau ikut paket borong sekolah/kampus.

UI Bahasa Indonesia, mobile-first (`max-w-md`).

## Jenis pedagang

| | Keliling | Menetap |
| --- | --- | --- |
| Pin | Oranye online / abu offline | Hijau |
| Aksi | Panggil ke pin pembeli | Paket borong, ambil di lokasi |
| Bayar (sekarang) | Tunai pas ketemu | Tunai pas ambil |

Titik biru = pembeli. Bukan ojek makanan; tidak ada ongkir panggil.

## Pilihan produk

- MVP = **pembeli**. App pedagang terpisah. Notifikasi ke gerobak ditunda.
- Peta = Google Maps JS API (bukan OSM/Leaflet).
- Lihat peta tanpa akun. Login untuk panggil / patungan / like.
- Bayar tunai. QRIS backlog.
- Data live InsForge. Bukan Supabase/Firebase. Bukan mock.

## Architecture

- Backend: InsForge (Postgres + RLS + `@insforge/sdk`).
- Frontend repo: React 19 + CRA (`frontend/`).
- Project: `https://f9erf4m8.ap-southeast.insforge.app`

## Skema (ringkas)

`profiles`, `pedagang`, `menu`, `lokasi_darmaji`, `paket_borong_gerobak` + `paket_borong_menu`, `pesanan_darmaji` + `item_pesanan` (`paket_id`, `qty`, `metode_bayar`), `panggilan`, `ulasan`, `video_promo`, `follows`, `video_likes`.

Patungan atomik: RPC `ikut_paket_borong` / `batal_pesanan_borong`. Detail: [`../docs/DATABASE.md`](../docs/DATABASE.md).

## Rute target

| Path | Layar |
| --- | --- |
| Peta | Katalog |
| `/lapak/:id` | Satu pedagang, tanpa list. `?from=borong` & `?paket=` |
| `/video` | Feed. CTA paket hanya jika kantin punya paket |
| `/borong` | Katalog patungan |
| `/borong/pesanan/:id` | Tracking pesanan |
| `/panggil/:id` | Tracking gerobak |
| `/akun` | Akun pembeli |

Bottom nav: Peta · Video · Borong · Akun.

## Auth

Email/password + Google. Verifikasi email OFF.

Akun uji seed: `buyer.test@darling.app` / `darling123`. Pedagang: `merchant.test@darling.app` / `darling123`.

---

## Riwayat

- 2026-06 — pembeli + InsForge; panel pedagang; paket borong awal
- 2026-08 — `removafastapi`: FastAPI/Mongo + POS lama dihapus
- 2026-08 — pembeli: peta native, panggil gerobak, patungan RPC, `/lapak/:id` dari video tanpa list, paket di atas sheet kantin

## Backlog

- P1: Gateway bayar (QRIS) — setelah tunai panggil + borong stabil
- P2: Realtime posisi gerobak
- P2: App pedagang terpisah
- P2: Notifikasi (belum ada tabel)

## Cabang

- `main` — snapshot FastAPI
- `removafastapi` — InsForge, fokus pembeli
