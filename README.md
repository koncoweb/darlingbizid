# Darling

Aplikasi mobile-first untuk pedagang makanan Indonesia (keliling & menetap) dan pembeli: feed video, peta, panggil gerobak, paket borong, kasir, laporan.

## Stack

- **Frontend:** React 19, CRA + CRACO, Tailwind, shadcn, TanStack Query
- **Backend:** [InsForge](https://insforge.dev) (Postgres + RLS + Auth). Tidak ada FastAPI.

Project InsForge: `https://f9erf4m8.ap-southeast.insforge.app`

## Menjalankan frontend

```bash
cd frontend
yarn install
# set REACT_APP_INSFORGE_URL, REACT_APP_INSFORGE_ANON_KEY, REACT_APP_GOOGLE_MAPS_API_KEY
yarn start
```

## Cabang

- `main` — snapshot awal (masih menyertakan FastAPI legacy)
- `removafastapi` — FastAPI/Mongo dan halaman POS lama dihapus; UI hanya InsForge
