import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { GoogleMap, Marker, Polyline, useJsApiLoader } from "@react-google-maps/api";
import { Star, X, CheckCircle, Truck, ForkKnife } from "@phosphor-icons/react";
import { GMAPS_KEY, onImgError } from "@/lib/data";
import { insforge } from "@/lib/insforge";
import { MAP_STYLE, vendorIcon, buyerIcon } from "@/pembeli/mapHelpers";

const STATUS = {
  menunggu: { label: "Menunggu konfirmasi pedagang...", stage: "wait" },
  diterima: { label: "Pedagang menerima panggilanmu 🎉", stage: "go" },
  menuju: { label: "Pedagang sedang menuju lokasimu", stage: "go" },
  otw: { label: "Pedagang sedang menuju lokasimu", stage: "go" },
  tiba: { label: "Pedagang telah tiba di lokasimu!", stage: "done" },
  sampai: { label: "Pedagang telah tiba di lokasimu!", stage: "done" },
  selesai: { label: "Panggilan selesai. Terima kasih!", stage: "done" },
  ditolak: { label: "Panggilan ditolak pedagang", stage: "cancel" },
  batal: { label: "Panggilan dibatalkan", stage: "cancel" },
};

export default function SummonTracking() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isLoaded } = useJsApiLoader({ googleMapsApiKey: GMAPS_KEY });

  const { data, isError } = useQuery({
    queryKey: ["panggilan", id],
    queryFn: async () => {
      const { data, error } = await insforge.database
        .from("panggilan")
        .select("id, status, lat_pembeli, lng_pembeli, catatan, created_at, pedagang:pedagang_id(id, nama_lapak, jenis, kategori, foto_url, latitude, longitude, rating, total_ulasan, is_online)")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    refetchInterval: (q) => (q.state.data ? 4000 : false),
    retry: false,
  });

  if (isError || (data === null)) {
    return (
      <div className="h-screen flex flex-col items-center justify-center gap-4 p-8 text-center" data-testid="summon-error">
        <div className="text-lg font-semibold font-display">Panggilan tidak ditemukan</div>
        <p className="text-sm text-muted-foreground">Panggilan mungkin sudah kedaluwarsa atau tidak dapat diakses.</p>
        <button data-testid="summon-error-back" onClick={() => navigate("/pembeli")} className="h-12 px-6 rounded-2xl bg-primary text-white font-bold active:scale-95 transition-transform">Kembali ke Peta</button>
      </div>
    );
  }
  if (!data) return <div className="h-screen flex items-center justify-center text-muted-foreground">Memuat panggilan...</div>;

  const vendor = data.pedagang || {};
  const st = STATUS[(data.status || "menunggu").toLowerCase()] || { label: data.status, stage: "wait" };
  const buyer = { lat: data.lat_pembeli, lng: data.lng_pembeli };
  const vPos = { lat: vendor.latitude, lng: vendor.longitude };
  const hasCoords = buyer.lat != null && vPos.lat != null;
  const center = hasCoords ? { lat: (buyer.lat + vPos.lat) / 2, lng: (buyer.lng + vPos.lng) / 2 } : buyer;
  const done = st.stage === "done";
  const cancelled = st.stage === "cancel";
  const vObj = { type: vendor.jenis, is_online: vendor.is_online };

  return (
    <div className="relative h-screen w-full max-w-md mx-auto bg-background overflow-hidden">
      <div className="absolute inset-0">
        {isLoaded && hasCoords && (
          <GoogleMap mapContainerStyle={{ width: "100%", height: "100%" }} center={center} zoom={14}
            options={{ disableDefaultUI: true, styles: MAP_STYLE, gestureHandling: "greedy", clickableIcons: false }}>
            <Polyline path={[vPos, buyer]} options={{ strokeColor: "#FF6B00", strokeWeight: 4, strokeOpacity: 0.6 }} />
            <Marker position={buyer} icon={buyerIcon()} zIndex={999} />
            <Marker position={vPos} icon={vendorIcon(vObj)} />
          </GoogleMap>
        )}
      </div>

      <div className="absolute top-6 left-4">
        <button data-testid="tracking-back-btn" onClick={() => navigate("/pembeli")} className="h-11 w-11 rounded-full bg-white shadow-md flex items-center justify-center active:scale-90 transition-transform">
          <X size={20} weight="bold" />
        </button>
      </div>

      <div className="absolute bottom-0 left-0 right-0 bg-white rounded-t-3xl shadow-[0_-4px_24px_rgba(0,0,0,0.1)] p-5" data-testid="summon-status-card">
        <div className="flex items-center gap-2">
          {done ? <CheckCircle size={22} weight="fill" className="text-secondary" /> : <Truck size={22} weight="fill" className={`text-primary ${st.stage === "wait" ? "animate-pulse" : ""}`} />}
          <span className="font-bold font-display text-lg" data-testid="summon-status-label">{st.label}</span>
        </div>
        {st.stage === "wait" && <p className="mt-2 text-sm text-muted-foreground">Pedagang akan segera menerima panggilanmu. Tetap di halaman ini.</p>}

        <div className="mt-4 flex items-center gap-3 border-t border-border pt-4">
          <div className="h-14 w-14 rounded-2xl overflow-hidden bg-muted flex-shrink-0">
            {vendor.foto_url ? <img src={vendor.foto_url} onError={onImgError} alt={vendor.nama_lapak} className="h-full w-full object-cover" /> : <div className="h-full w-full bg-primary/10 flex items-center justify-center"><ForkKnife size={22} className="text-primary" /></div>}
          </div>
          <div className="flex-1 min-w-0">
            <div className="font-semibold truncate">{vendor.nama_lapak}</div>
            <div className="text-xs text-muted-foreground capitalize">{vendor.kategori} · {vendor.jenis}</div>
            <div className="flex items-center gap-2 text-xs mt-0.5">
              <span className="flex items-center gap-1 text-amber-500 font-semibold"><Star size={12} weight="fill" />{Number(vendor.rating || 0).toFixed(1)}</span>
            </div>
          </div>
        </div>

        <button data-testid="tracking-done-btn" onClick={() => navigate("/pembeli")} className={`mt-4 w-full h-13 min-h-[52px] rounded-2xl font-bold active:scale-95 transition-transform ${done ? "bg-secondary text-white" : cancelled ? "bg-muted" : "border border-border"}`}>
          {done ? "Selesai" : cancelled ? "Kembali" : "Kembali ke Peta"}
        </button>
      </div>
    </div>
  );
}
