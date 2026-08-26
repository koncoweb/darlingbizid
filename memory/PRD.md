# darling — Aplikasi Pedagang (PRD)

## Problem Statement
Small "Pedagang" app for Indonesian street food vendors (pedagang keliling: gerobak bakso/mie ayam, and menetap: lapak/warung/kios) to manage their micro business: supplies (bahan baku, plastik, bumbu), simple bill of material (BoM) to estimate producible products, Point of Sale, and simple finances. Buyer side (future) can find & summon nearest pedagang (gojek-like). All UI in Bahasa Indonesia, mobile-first web app.

## Pedagang Types (penting)
- Ada 2 jenis pedagang:
  1. **Keliling** (gerobak bakso, mie ayam, siomay, es cendol, sate keliling, dll) — bergerak, BISA DIPANGGIL oleh pembeli (jika sedang aktif/online).
  2. **Menetap / Tetap** (kantin, warung, lapak, kios, dll) — lokasi tetap, TIDAK bisa dipanggil; pembeli mengunjungi/melihat rute.
- Di peta sisi pembeli, KEDUA jenis ditampilkan (marker oranye = keliling bisa dipanggil, abu-abu = keliling tidak aktif, hijau = menetap). Hanya pedagang keliling yang aktif yang punya tombol "Panggil Pedagang".

## User Choices
- MVP focus: Vendor (Pedagang) side first.
- Auth: None (no login) for now.
- Maps: Interactive Google Maps (key provided by user).
- Payment: Cash only (tunai); future Indonesian payment gateway.
- Sample data: Yes (seeded).

## Architecture
- Backend: **InsForge only** (Postgres + RLS + Auth). Frontend React talks directly to InsForge via `@insforge/sdk`. FastAPI + MongoDB has been removed.
- Frontend: React 19 + react-router + react-query + Tailwind + shadcn, Phosphor icons, Recharts, @react-google-maps/api. Mobile-first (max-w-md), buyer bottom nav 4 tabs.

## Data Models
- Supply (bahan baku): name, category, unit, stock, min_stock, cost_per_unit
- Product (menu + BoM): name, price, category, image_url, bom[{supply_id, qty}], active; estimation computed from stock
- Sale (POS): items[], total, cash_received, change; deducts supplies via BoM + creates pemasukan tx
- Transaction (finance): type (pemasukan/pengeluaran), amount, category, note, source
- Profile: business_name, owner_name, vendor_type, phone, description, address, lat, lng, photo_url

## Implemented (2026-06)
- Beranda: penjualan hari ini, saldo kas, transaksi, alert stok menipis, estimasi produksi, penjualan terakhir.
- Stok: tab Bahan Baku (CRUD) & Resep/Menu (CRUD with BoM editor + estimasi).
- Kasir (POS): product grid, cart bottom sheet, tunai checkout with quick-cash & kembalian, success modal.
- Keuangan: saldo card, 7-day cash-flow bar chart, transaction history, add/delete manual transactions.
- Profil: edit vendor info, jenis pedagang, interactive Google Map location picker (tap/drag + geolocation).
- Seed data endpoint + auto-seed on startup.
- **Sisi Pembeli (gojek-like, 2026-06)**: peta full-screen semua pedagang (keliling & menetap), filter Semua/Bisa Dipanggil/Menetap, bottom sheet daftar terdekat (haversine), detail vendor. Keliling aktif → "Panggil Pedagang" (POST /summons); menetap/offline → Telepon + Rute. Layar tracking /pembeli/panggil/:id: marker beranimasi menuju pembeli, progress + ETA, batal/selesai. Backend: collection vendors (8 seeded) + summons (status dinamis by elapsed time). Endpoint: GET /vendors/nearby, GET /vendors/{id}, POST /summons (hanya keliling+online, else 400), GET /summons/{id}, POST /summons/{id}/cancel.

## Backlog
- P1: Buyer side — cari & panggil pedagang terdekat (gojek-like) with live map.
- P1: Indonesian payment gateway (QRIS/e-wallet) integration.
- P2: Auth/multi-vendor accounts.
- P2: Struk cetak/share, laporan penjualan per produk, export.

## Next Tasks
- Build buyer-facing nearby-vendors map screen when requested.

## InsForge Integration (Phase 1 — 2026-06)
- Backend asli pengguna = **InsForge** (Postgres + RLS + Auth). Frontend React sekarang bicara LANGSUNG ke InsForge via `@insforge/sdk` (retire FastAPI/Mongo untuk sisi pembeli).
- CLI + skills terpasang & linked ke project "Darling" (`https://f9erf4m8.ap-southeast.insforge.app`). Env di `frontend/.env` (REACT_APP_INSFORGE_URL/ANON_KEY). craco: `resolve.fallback.crypto=false` untuk SDK.
- **Auth**: email/password + Google OAuth (redirect URLs sudah di-allowlist via `insforge.toml`). `AuthProvider`/`useAuth` + `AuthSheet` (login/daftar/Google). Email verification OFF.
- **Sisi Pembeli pindah ke data asli**: `/pembeli` membaca tabel `pedagang` (+ min harga dari `menu`), jarak dihitung haversine di client. Detail menampilkan `menu` per pedagang. "Panggil Pedagang" → insert ke `panggilan` (RLS: pembeli_id=auth.uid(); hanya keliling+is_online). Tracking `/pembeli/panggil/:id` membaca `panggilan` (embed `pedagang`) + poll status.
- Skema InsForge (14 tabel): profiles, pedagang, menu, lokasi_darmaji, paket_borong_gerobak(+menu), pesanan_darmaji(+item_pesanan), panggilan, ulasan(+trigger rating), video_promo, follows, video_likes.
- Test buyer: buyer.test@darling.app / darling123. Vendor keliling+online satu-satunya di data: "Cilok Goreng Mas 83".

## Homepage Short-Video (TikTok-style) — upgrade (2026-06)
- `VideoFeed` (halaman `/`) ambil dari `video_promo` (InsForge), embed `pedagang` (nama, jenis, is_online, kategori, koordinat).
- Info pedagang + kategori/jenis di setiap slide; **caption singkat dengan "selengkapnya"** (expand/collapse).
- **Tombol Beli kontekstual**: pedagang **menetap** → "Paket Darmaji" (→ `/pembeli/borong`); pedagang **keliling** → "Panggil Pedagang" (insert `panggilan` pakai geolokasi → layar tracking `/pembeli/panggil/:id`; butuh login, tolak jika offline).
- Like via `video_likes` (RLS + trigger). Data & media (MP4 Cloudinary) semua dari InsForge.
- Terverifikasi (Playwright): 10 slide, caption toggle, menetap→"Paket Darmaji", keliling→"Panggil Pedagang"→tracking. (Ditambah 1 video promo untuk pedagang keliling agar varian Panggil tampil.)

## Semua UI → InsForge (Fase — 2026-06)
- Seluruh UI kini memakai data InsForge; backend FastAPI+Mongo tidak lagi dirujuk UI mana pun.
- **Kasir** (`KasirTab`): grid dari `menu` (InsForge); bayar tunai → tulis `pesanan_darmaji` (status 'selesai') + `item_pesanan`. Lokasi default diambil dari `pedagang_lokasi_darmaji` (fallback `lokasi_darmaji` pertama) karena `pesanan_darmaji.lokasi_id` NOT NULL.
- **Laporan** (`LaporanTab`, ganti "Keuangan"): omzet total & hari ini, grafik 7 hari, transaksi terakhir — dihitung dari `pesanan_darmaji`.
- **Stok/BoM (bahan baku) DIHAPUS**: skema InsForge tidak punya tabel bahan baku/BoM, jadi UI mengikuti skema (tidak ada tab Stok). Pengeluaran juga tidak ada tabelnya → Laporan fokus omzet/pemasukan.
- Nav panel pedagang: Pesanan · Kasir · Laporan · Lapak (semua InsForge).
- Terverifikasi (Playwright): Kasir tampil menu InsForge, checkout tersimpan; Laporan omzet Rp84.000 dari `pesanan_darmaji`.

## App Restructure (Fase — 2026-06)
- **Default = Pembeli.** Homepage `/` kini **feed video pendek** (`VideoFeed.jsx`) dari `video_promo` (9 video Cloudinary), snap vertikal, autoplay-on-view, like (`video_likes` RLS own, trigger update like_count), tombol "Lihat di Peta".
- **Buyer bottom nav** (`BuyerBottomNav`): Video `/` · Peta `/pembeli` · Borong `/pembeli/borong` · Akun `/akun`.
- **Akun** (`/akun`): status login/profil; jika sudah punya lapak → tombol "Panel Pedagang"; jika belum → "Buka Lapak / Jadi Pedagang".
- **Panel Pedagang = fitur sekunder** (role pedagang), `/pedagang` dengan bottom nav sendiri: **Pesanan** (Panggilan + Pesanan Borong), **Kasir** (POS InsForge), **Laporan** (omzet), **Lapak** (profil + Menu). Semua InsForge.
- Terverifikasi (Playwright): home 9 slide video + nav; login pedagang dari Akun → panel; Kasir tampil 4 produk, Stok 12 bahan; semua tab jalan tanpa error.

## Roadmap berikutnya (sesuai arahan user)
1. ✅ Sisi Pembeli: peta + cari + panggil (InsForge)  ← selesai
2. ✅ Sisi Pedagang (InsForge): Panel `/pedagang` — kelola menu, terima panggilan, konfirmasi pesanan patungan, profil lapak + buka/tutup (is_online). Legacy Kasir/Stok/BoM/Keuangan belum digabung.
3. ✅ Paket Borong per lokasi sekolah/kampus (`paket_borong_gerobak`) — buyer bisa "Ikut Patungan"
4. ⏭ Video Promo ala TikTok (`video_promo`)

## Panel Pedagang (Fase — 2026-06)
- Rute `/pedagang` (`pedagang/PedagangPanel.jsx`). Gate login (AuthSheet). Jika user belum punya baris `pedagang` → onboarding "Buka Lapak" (insert `pedagang` owner + set `profiles.role='pedagang'`).
- Tab **Panggilan** (`PanggilanTab`): baca `panggilan` where pedagang_id=mine (poll 5s), aksi status menunggu→diterima→menuju→tiba / ditolak (RLS panggilan_pedagang_update).
- Tab **Pesanan** (`PesananTab`): baca `pesanan_darmaji` (embed item_pesanan+menu, pembeli, lokasi), aksi pending→dikonfirmasi→diproses→selesai / ditolak.
- Tab **Menu** (`MenuTab`): CRUD `menu` (owner all) + toggle tersedia.
- Tab **Lapak** (`LapakTab`): edit profil pedagang + toggle is_online (buka/tutup → muncul/tidak di peta pembeli) + set lokasi.
- Entry: chip "Saya Pedagang" di peta pembeli.
- Terverifikasi (Playwright + node SDK): onboarding, menu add, terima panggilan, konfirmasi pesanan — semua lolos RLS. Akun: merchant.test@darling.app / darling123.

## Paket Borong (Fase — 2026-06)
- Layar `/pembeli/borong` (`PaketBorong.jsx`): baca `paket_borong_gerobak` (embed `lokasi_darmaji` & `pedagang`), dikelompokkan per lokasi sekolah/kampus, filter chip per lokasi.
- Kartu paket: gradient dari kolom `gradient[]`, emoji, judul, progress `terambil/total_porsi`, sisa porsi, batas_waktu, harga_per_porsi.
- "Ikut Patungan" (butuh login) → sheet pilih jumlah porsi → insert `pesanan_darmaji` (RLS pembeli_id=auth.uid()) + `item_pesanan` dari `paket_borong_menu`. Progress bar update optimistis (kolom `terambil` hanya bisa diubah pedagang via RLS).
- Entry point: banner gradient "🍱 Paket Borong" di bottom sheet peta pembeli.
- Terverifikasi: 4 paket tampil, join → pesanan+item ter-insert lolos RLS (akun buyer.test).

## Hapus FastAPI (branch `removafastapi` — 2026-08)
- Direktori `backend/` (FastAPI + Mongo + pytest) dihapus.
- Halaman POS lama `frontend/src/pages/{Beranda,Stok,Kasir,Keuangan,Profil}.jsx` dan `BottomNav` 5-tab dihapus (tidak pernah di-route dari `App.js`).
- Axios client `REACT_APP_BACKEND_URL` dihapus dari `lib/data.js`. Frontend hanya `@insforge/sdk`.
