# Arsitektur (pembeli)

Indeks: [README.md](README.md) · Keputusan: [DECISIONS.md](DECISIONS.md)

## Produk

Darling = jajan kaki lima di sekitar pembeli. Gerobak **datang**, atau pembeli **datang ke kantin**. Bukan delivery.

| Jenis | Pin peta | Aksi |
| --- | --- | --- |
| **Keliling** | Oranye = online, abu = offline | Panggil ke pin biru. Tunai pas ketemu |
| **Menetap** | Hijau | Paket borong. Ambil di lokasi. Tunai pas ambil |
| Pembeli | Biru | Geolokasi (fallback Jakarta Selatan `-6.302, 106.79`) |

## Stack

- Peta: Google Maps JavaScript API (bukan Leaflet/OSM)
- Auth + data: InsForge (`@insforge/sdk`) + RLS
- UI repo ini: React 19, CRA + CRACO, Tailwind, TanStack Query (`frontend/`)
- Preview fitur terbaru: TanStack Start (App Builder) — rute di bawah adalah **target** yang harus diikuti

## Rute target

| Path | Layar | List pedagang? |
| --- | --- | --- |
| `/` atau `/pembeli` | Peta + Terdekat + filter | Ya, katalog |
| `/lapak/:id` | Satu lapak (pin + sheet) | **Tidak** |
| `/video` atau `/` (CRA lama) | Feed `video_promo` | Tidak; CTA ke lapak |
| `/borong` | Katalog paket per sekolah/kampus | Tidak |
| `/borong/pesanan/:id` | Tracking patungan | Tidak |
| `/panggil/:id` | Tracking gerobak | Tidak |
| `/akun` | Masuk, riwayat | Tidak |

Query `/lapak/:id`: `?from=borong` (paket di atas sheet), `?paket=<uuid>` (siap buka join jika login).

Bottom nav: **Peta · Video · Borong · Akun**.

## Alur

```text
Peta → tap pin/kartu → sheet lapak
  keliling online → konfirmasi panggil → insert panggilan → /panggil/:id
  menetap         → blok Paket borong di sheet → join RPC → /borong/pesanan/:id

Video
  Keliling              → Panggil pedagang → /lapak/:id
  Menetap + ada paket   → Paket borong     → /lapak/:id?from=borong
  Menetap tanpa paket   → Lihat lapak      → /lapak/:id
  (tanpa list katalog)

Borong: nama kantin → /lapak/:id · Ikut patungan → join paket itu
Panggil: kartu gerobak → /lapak/:id
```

## Status

**Panggilan:** menunggu → diterima → menuju/otw → tiba → selesai.  
**Patungan:** pending → dikonfirmasi → diproses → selesai. `batal` mengembalikan kuota. Bayar: `tunai`.

## Auth

Publik: peta, video, katalog borong.  
Login: panggil, ikut patungan, like video.

## Belum

App pedagang · push notifikasi · realtime posisi gerobak · payment gateway.
