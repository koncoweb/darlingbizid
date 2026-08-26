# Peta file

Indeks: [README.md](README.md).

## Repo ini (`frontend/` — CRA)

| Path | Fungsi |
| --- | --- |
| `frontend/src/pembeli/PembeliMap.jsx` | Peta katalog |
| `frontend/src/pembeli/VendorDetailSheet.jsx` | Sheet lapak |
| `frontend/src/pembeli/PaketBorong.jsx` | Katalog patungan |
| `frontend/src/pembeli/VideoFeed.jsx` | Feed video |
| `frontend/src/pembeli/SummonTracking.jsx` | Tracking panggilan |
| `frontend/src/pembeli/Akun.jsx` | Akun |
| `frontend/src/pedagang/` | Panel pedagang (sekunder, app terpisah nanti) |
| `frontend/src/lib/insforge.js` | Client SDK |
| `migrations/` | SQL InsForge |
| `docs/` | Dokumentasi |
| `memory/PRD.md` | PRD produk |

Fitur baru pembeli harus mengikuti rute di [ARCHITECTURE.md](ARCHITECTURE.md) (`/lapak/:id`, paket di atas sheet, RPC borong). CRA lama masih memakai path `/pembeli/*` — samakan perilaku, jangan kembalikan list katalog saat pedagang sudah diketahui.

## Preview TanStack (App Builder, acuan implementasi)

| File | Fungsi |
| --- | --- |
| `buyer-map.tsx` | Katalog peta |
| `lapak-page.tsx` | Satu pedagang, tanpa list |
| `vendor-sheet.tsx` | Sheet; menetap: paket di atas |
| `video-feed.tsx` | CTA ke `/lapak/$id` |
| `borong-page.tsx` / `borong-join-sheet.tsx` / `borong-order.tsx` | Patungan + RPC |
| `summon-confirm.tsx` / `summon-tracking.tsx` | Panggil gerobak |
| `lib/borong.ts` | `ikut_paket_borong`, `fetchPedagangIdsWithPaket` |
| `lib/vendors.ts` | Katalog + `fetchVendorById` |

## Jangan

- Insert patungan lewat `.from("pesanan_darmaji")` — pakai RPC
- Dari video, navigasi ke katalog `/borong` atau peta list — pakai `/lapak/:id`
- Client Supabase / Firebase
- Commit `.env` / `.insforge/project.json`
