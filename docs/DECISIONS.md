# Keputusan terkunci

Ubah hanya jika user **eksplisit** minta.

## Produk

1. Fokus **pembeli**. App pedagang dibuat terpisah.
2. Dua jenis lapak, dua aksi:
   - **Keliling** → panggil gerobak ke pin pembeli. Bayar tunai pas ketemu. Tidak ada ongkir.
   - **Menetap** → paket borong / patungan. Ambil di lokasi kantin. Bayar tunai pas ambil.
3. Bukan ojek makanan, bukan delivery.
4. Bahasa Indonesia, mobile-first (`max-w-md`).
5. Peta **Google Maps JS API** saja. Bukan Leaflet/OSM.

## Backend

6. **InsForge only** (Postgres + RLS + `@insforge/sdk`). Bukan Supabase, bukan Firebase.
7. Schema change = migrasi CLI. Bukan `db query` untuk DDL.
8. Insert SDK wajib array: `.insert([{ ... }])`.
9. Kuota paket **hanya** RPC `ikut_paket_borong` / `batal_pesanan_borong`. Jangan `UPDATE terambil` dari klien.
10. Tidak ada tabel `notifikasi`. Push ke gerobak **ditunda**.
11. Payment gateway (QRIS) **belum**. `metode_bayar` default `tunai`.

## Navigasi

12. Kalau pedagang sudah diketahui (video, borong, panggil), buka **`/lapak/:id`**. Jangan lempar ke list peta atau katalog `/borong`.
13. `/lapak/:id` = satu pin + sheet. **Tanpa** list Terdekat, **tanpa** filter Semua/Keliling/Menetap.
14. `?from=borong` = paket borong di **atas** sheet.
15. Tombol **Paket borong** di video hanya jika pedagang itu punya baris di `paket_borong_gerobak`. Kalau tidak: **Lihat lapak**.

## UI

16. Jangan emoji sebagai ikon chrome.
17. Interaksi penting punya `data-testid`.
