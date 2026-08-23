import { createClient } from "@insforge/sdk";

export const insforge = createClient({
  baseUrl: process.env.REACT_APP_INSFORGE_URL,
  anonKey: process.env.REACT_APP_INSFORGE_ANON_KEY,
});

// Normalize an InsForge `pedagang` row into the shape the buyer UI expects.
export const normVendor = (p, buyer, minPriceMap = {}) => ({
  id: p.id,
  name: p.nama_lapak,
  type: p.jenis, // keliling | menetap
  category: p.kategori,
  rating: p.rating || 0,
  total_ulasan: p.total_ulasan || 0,
  is_online: p.is_online,
  lat: p.latitude,
  lng: p.longitude,
  photo_url: p.foto_url || "",
  desc: p.deskripsi || "",
  phone: p.phone || "",
  price_from: minPriceMap[p.id] ?? null,
  distance_km:
    buyer && p.latitude != null && p.longitude != null
      ? haversineKm(buyer.lat, buyer.lng, p.latitude, p.longitude)
      : null,
  eta_min: null,
});

export function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.asin(Math.sqrt(a)) * 100) / 100;
}

export const etaFromKm = (d) => (d == null ? null : Math.max(2, Math.round(d * 4)));
