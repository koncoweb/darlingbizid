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
- Backend: FastAPI + MongoDB (motor). UUID string ids, ISO datetime strings. Routes under /api.
- Frontend: React 19 + react-router + react-query + Tailwind + shadcn, Phosphor icons, Recharts, @react-google-maps/api. Mobile-first (max-w-md), bottom nav 5 tabs.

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
