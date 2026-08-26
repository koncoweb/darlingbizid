# Darling — frontend pembeli

UI React (CRA + CRACO) untuk aplikasi pembeli Darling. Peta memakai **Google Maps**; data live dari InsForge.

## Env

Salin `.env.example` ke `.env` di folder ini:

```
REACT_APP_INSFORGE_URL=https://f9erf4m8.ap-southeast.insforge.app
REACT_APP_INSFORGE_ANON_KEY=
REACT_APP_GOOGLE_MAPS_API_KEY=
```

Tanpa `REACT_APP_GOOGLE_MAPS_API_KEY`, peta tidak bisa dimuat.

## Scripts

```bash
yarn install
yarn start    # dev
yarn build    # production
```

## Peta (`src/pembeli/`)

| File | Peran |
| --- | --- |
| `PembeliMap.jsx` | Peta full-screen, filter, daftar terdekat, geolokasi |
| `mapHelpers.js` | Gaya peta Google, ikon pin keliling/menetap/pembeli |
| `VendorCard.jsx` | Kartu di bottom sheet |
| `VendorDetailSheet.jsx` | Detail lapak + menu + panggil / rute |
| `SummonTracking.jsx` | Tracking panggilan gerobak |

Pin: **oranye** keliling online, **abu-abu** keliling offline, **hijau** menetap, **biru** posisi pembeli.

Loader peta: `useJsApiLoader` dari `@react-google-maps/api` dengan key `GMAPS_KEY` (`src/lib/data.js`).

## Data

`src/lib/insforge.js` — klien `@insforge/sdk`. Tabel utama peta: `pedagang`, `menu`. Jarak dihitung haversine di klien.
