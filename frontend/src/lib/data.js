import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

export const api = axios.create({ baseURL: API });

export const rupiah = (n) =>
  "Rp " + Math.round(n || 0).toLocaleString("id-ID");

export const rupiahShort = (n) => {
  n = n || 0;
  if (n >= 1000000) return "Rp " + (n / 1000000).toFixed(1).replace(".0", "") + "jt";
  if (n >= 1000) return "Rp " + (n / 1000).toFixed(0) + "rb";
  return "Rp " + Math.round(n);
};

export const GMAPS_KEY = process.env.REACT_APP_GOOGLE_MAPS_API_KEY;

export const km = (d) => (d == null ? "" : d < 1 ? `${Math.round(d * 1000)} m` : `${d.toFixed(1)} km`);

export const FOOD_FALLBACK =
  "https://images.unsplash.com/photo-1504674900247-0877df9cc836?crop=entropy&cs=srgb&fm=jpg&q=85&w=500";
export const onImgError = (e) => {
  if (e.currentTarget.src !== FOOD_FALLBACK) {
    e.currentTarget.onerror = null;
    e.currentTarget.src = FOOD_FALLBACK;
  }
};
