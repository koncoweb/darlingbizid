# darling — Aplikasi Pedagang (PRD)

## Problem Statement
Small "Pedagang" app for Indonesian street food vendors (pedagang keliling: gerobak bakso/mie ayam, and menetap: lapak/warung/kios) to manage their micro business: supplies (bahan baku, plastik, bumbu), simple bill of material (BoM) to estimate producible products, Point of Sale, and simple finances. Buyer side (future) can find & summon nearest pedagang (gojek-like). All UI in Bahasa Indonesia, mobile-first web app.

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

## Backlog
- P1: Buyer side — cari & panggil pedagang terdekat (gojek-like) with live map.
- P1: Indonesian payment gateway (QRIS/e-wallet) integration.
- P2: Auth/multi-vendor accounts.
- P2: Struk cetak/share, laporan penjualan per produk, export.

## Next Tasks
- Build buyer-facing nearby-vendors map screen when requested.
