import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { GoogleMap, Marker, Polyline, useJsApiLoader } from "@react-google-maps/api";
import { toast } from "sonner";
import { Star, Phone, X, CheckCircle, Truck } from "@phosphor-icons/react";
import { api, GMAPS_KEY, onImgError } from "@/lib/data";
import { MAP_STYLE, vendorIcon, buyerIcon } from "@/pembeli/mapHelpers";

export default function SummonTracking() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isLoaded } = useJsApiLoader({ googleMapsApiKey: GMAPS_KEY });

  const { data, isError } = useQuery({
    queryKey: ["summon", id],
    queryFn: async () => (await api.get(`/summons/${id}`)).data,
    refetchInterval: (q) => (q.state.data ? 2000 : false),
    retry: false,
  });

  if (isError) {
    return (
      <div className="h-screen flex flex-col items-center justify-center gap-4 p-8 text-center" data-testid="summon-error">
        <div className="text-lg font-semibold font-display">Panggilan tidak ditemukan</div>
        <p className="text-sm text-muted-foreground">Panggilan mungkin sudah kedaluwarsa atau tidak valid.</p>
        <button data-testid="summon-error-back" onClick={() => navigate("/pembeli")} className="h-12 px-6 rounded-2xl bg-primary text-white font-bold active:scale-95 transition-transform">
          Kembali ke Peta
        </button>
      </div>
    );
  }

  if (!data || !data.vendor) {
    return <div className="h-screen flex items-center justify-center text-muted-foreground">Memuat panggilan...</div>;
  }

  const vendor = data.vendor;
  const status = data.status || {};
  const buyer = { lat: data.buyer_lat, lng: data.buyer_lng };
  const origin = { lat: vendor.lat, lng: vendor.lng };
  const p = status.stage === "tiba" ? 1 : status.progress || 0;
  const vendorPos = {
    lat: origin.lat + (buyer.lat - origin.lat) * p,
    lng: origin.lng + (buyer.lng - origin.lng) * p,
  };
  const center = { lat: (buyer.lat + vendorPos.lat) / 2, lng: (buyer.lng + vendorPos.lng) / 2 };
  const arrived = status.stage === "tiba";
  const cancelled = status.stage === "batal";

  const cancel = async () => {
    if (!window.confirm("Batalkan panggilan?")) return;
    await api.post(`/summons/${id}/cancel`);
    toast.success("Panggilan dibatalkan");
    navigate("/pembeli");
  };

  return (
    <div className="relative h-screen w-full max-w-md mx-auto bg-background overflow-hidden">
      <div className="absolute inset-0">
        {isLoaded && (
          <GoogleMap
            mapContainerStyle={{ width: "100%", height: "100%" }}
            center={center}
            zoom={16}
            options={{ disableDefaultUI: true, styles: MAP_STYLE, gestureHandling: "greedy", clickableIcons: false }}
          >
            <Polyline path={[vendorPos, buyer]} options={{ strokeColor: "#FF6B00", strokeWeight: 4, strokeOpacity: 0.7 }} />
            <Marker position={buyer} icon={buyerIcon()} zIndex={999} />
            <Marker position={vendorPos} icon={vendorIcon(vendor)} />
          </GoogleMap>
        )}
      </div>

      <div className="absolute top-6 left-4">
        <button data-testid="tracking-back-btn" onClick={() => navigate("/pembeli")} className="h-11 w-11 rounded-full bg-white shadow-md flex items-center justify-center active:scale-90 transition-transform">
          <X size={20} weight="bold" />
        </button>
      </div>

      {/* Status card */}
      <div className="absolute bottom-0 left-0 right-0 bg-white rounded-t-3xl shadow-[0_-4px_24px_rgba(0,0,0,0.1)] p-5" data-testid="summon-status-card">
        <div className="flex items-center gap-2">
          {arrived ? <CheckCircle size={22} weight="fill" className="text-secondary" /> : <Truck size={22} weight="fill" className="text-primary animate-pulse" />}
          <span className="font-bold font-display text-lg" data-testid="summon-status-label">{status.label}</span>
        </div>

        {!arrived && !cancelled && (
          <div className="mt-3">
            <div className="h-2 rounded-full bg-muted overflow-hidden">
              <div className="h-full bg-primary transition-all duration-1000" style={{ width: `${Math.max(3, p * 100)}%` }} />
            </div>
            <div className="mt-1.5 text-sm text-muted-foreground">
              Perkiraan tiba dalam <span className="font-semibold text-primary">{status.eta_remaining_min} menit</span>
            </div>
          </div>
        )}

        <div className="mt-4 flex items-center gap-3 border-t border-border pt-4">
          <div className="h-14 w-14 rounded-2xl overflow-hidden bg-muted flex-shrink-0">
            <img src={vendor.photo_url} onError={onImgError} alt={vendor.name} className="h-full w-full object-cover" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="font-semibold truncate">{vendor.name}</div>
            <div className="text-xs text-muted-foreground">{vendor.category}</div>
            <div className="flex items-center gap-2 text-xs mt-0.5">
              <span className="flex items-center gap-1 text-amber-500 font-semibold"><Star size={12} weight="fill" />{vendor.rating}</span>
            </div>
          </div>
          <a href={`tel:${vendor.phone}`} data-testid="tracking-call-btn" className="h-11 w-11 rounded-full bg-secondary text-white flex items-center justify-center active:scale-90 transition-transform">
            <Phone size={20} weight="fill" />
          </a>
        </div>

        {arrived ? (
          <button data-testid="finish-summon-btn" onClick={() => navigate("/pembeli")} className="mt-4 w-full h-13 min-h-[52px] rounded-2xl bg-secondary text-white font-bold active:scale-95 transition-transform">
            Selesai
          </button>
        ) : !cancelled ? (
          <button data-testid="cancel-summon-btn" onClick={cancel} className="mt-4 w-full h-12 rounded-2xl border border-destructive/40 text-destructive font-semibold active:scale-95 transition-transform">
            Batalkan Panggilan
          </button>
        ) : (
          <button onClick={() => navigate("/pembeli")} className="mt-4 w-full h-12 rounded-2xl bg-muted font-semibold active:scale-95">
            Kembali
          </button>
        )}
      </div>
    </div>
  );
}
