# Database InsForge

Indeks: [README.md](README.md) · Keputusan: [DECISIONS.md](DECISIONS.md)

| | |
| --- | --- |
| Project | Darling `003e7a2d-2ab0-4b1d-a7e6-9e529350d1ad` |
| API | `https://f9erf4m8.ap-southeast.insforge.app` |
| Schema | `public` saja. Jangan ubah `auth` / `storage` / `system` |

Env frontend: `REACT_APP_INSFORGE_URL`, `REACT_APP_INSFORGE_ANON_KEY` (lihat `frontend/.env.example`).

## Migrasi

```bash
npx -y @insforge/cli db migrations new nama-dengan-hyphen
npx -y @insforge/cli db migrations up <file>
```

Nama file: `YYYYMMDDHHMMSS_huruf-kecil-hyphen.sql`. Jangan `BEGIN`/`COMMIT` di file.

Sudah apply: [`../migrations/20260826043932_tighten-paket-borong.sql`](../migrations/20260826043932_tighten-paket-borong.sql)

## Tabel

| Tabel | Isi |
| --- | --- |
| `profiles` | User app. `id` = `auth.users.id` |
| `pedagang` | `jenis` keliling\|menetap, `is_online`, lat/lng, rating, `user_id` |
| `menu` | `harga` integer Rupiah, `tersedia` |
| `ulasan` | Review; trigger rating pedagang |
| `panggilan` | Summon gerobak |
| `lokasi_darmaji` | Titik ambil (sekolah, kampus, warung) |
| `pedagang_lokasi_darmaji` | N:N |
| `paket_borong_gerobak` | Paket **menetap**. `terambil` / `total_porsi` |
| `paket_borong_menu` | Isi paket |
| `pesanan_darmaji` | `paket_id`, `qty`, `metode_bayar`, `status`, `total_harga` |
| `item_pesanan` | Baris menu |
| `video_promo` | Feed. `pedagang_id`, `paket_id` opsional |
| `video_likes` | Like |
| `follows` | Belum dipakai UI pembeli |

**Tidak ada** tabel `notifikasi`.

## RPC — wajib untuk patungan

```ts
insforge.database.rpc("ikut_paket_borong", { p_paket_id, p_qty, p_catatan })
insforge.database.rpc("batal_pesanan_borong", { p_pesanan_id })
```

| Fungsi | Efek |
| --- | --- |
| `ikut_paket_borong` | Lock paket, cek menetap + sisa, insert pesanan+item, `terambil += qty`, return id |
| `batal_pesanan_borong` | Hanya `pending` milik sendiri; `status=batal`; kuota kembali |

`SECURITY DEFINER`. Anon tidak boleh execute. **Jangan** `UPDATE terambil` dari klien.

## RLS (ringkas)

- Baca publik: pedagang, menu, lokasi, paket, video
- Insert panggilan/pesanan: `pembeli_id = auth.uid()`
- Tulis paket: pemilik lapak

## Belum di backend

Edge functions kosong · realtime kosong · email custom tidak dipakai.
