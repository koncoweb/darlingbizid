import { useState, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { GoogleMap, Marker, useJsApiLoader } from "@react-google-maps/api";
import { toast } from "sonner";
import { ArrowLeft, MagnifyingGlass, Crosshair, Truck, Storefront } from "@phosphor-icons/react";
import { api, GMAPS_KEY } from "@/lib/data";
import { MAP_STYLE, vendorIcon, buyerIcon } from "@/pembeli/mapHelpers";
import { VendorCard } from "@/pembeli/VendorCard";
import { VendorDetailSheet } from "@/pembeli/VendorDetailSheet";

const JAKARTA = { lat: -6.2088, lng: 106.8456 };
const FILTERS = [
  { key: "semua", label: "Semua", icon: MagnifyingGlass },
  { key: "keliling", label: "Bisa Dipanggil", icon: Truck },
  { key: "menetap", label: "Menetap", icon: Storefront },
];

export default function PembeliMap() {
  const navigate = useNavigate();
  const { isLoaded } = useJsApiLoader({ googleMapsApiKey: GMAPS_KEY });
  const [buyerPos, setBuyerPos] = useState(JAKARTA);
  const [filter, setFilter] = useState("semua");
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState(null);
  const [map, setMap] = useState(null);

  const { data: vendors = [] } = useQuery({
    queryKey: ["vendors-nearby", buyerPos.lat, buyerPos.lng],
    queryFn: async () => (await api.get(`/vendors/nearby?lat=${buyerPos.lat}&lng=${buyerPos.lng}`)).data,
  });

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    return vendors.filter((v) => {
      const typeOk = filter === "semua" ? true : v.type === filter;
      const searchOk = !term || v.name.toLowerCase().includes(term) || (v.category || "").toLowerCase().includes(term);
      return typeOk && searchOk;
    });
  }, [vendors, filter, q]);

  const locate = useCallback(() => {
    if (!navigator.geolocation) return toast.error("Geolokasi tidak didukung perangkat ini");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setBuyerPos(p);
        map?.panTo(p);
        toast.success("Lokasi diperbarui");
      },
      () => toast.error("Gagal mengambil lokasi. Izinkan akses lokasi.")
    );
  }, [map]);

  const focusVendor = (v) => {
    setSelected(v);
    map?.panTo({ lat: v.lat, lng: v.lng });
  };

  return (
    <div className="relative h-screen w-full max-w-md mx-auto bg-background overflow-hidden">
      {/* Map */}
      <div className="absolute inset-0">
        {isLoaded ? (
          <GoogleMap
            mapContainerStyle={{ width: "100%", height: "100%" }}
            center={buyerPos}
            zoom={15}
            onLoad={setMap}
            options={{ disableDefaultUI: true, styles: MAP_STYLE, gestureHandling: "greedy", clickableIcons: false }}
          >
            <Marker position={buyerPos} icon={buyerIcon()} zIndex={999} />
            {shown.map((v) => (
              <Marker
                key={v.id}
                position={{ lat: v.lat, lng: v.lng }}
                icon={vendorIcon(v)}
                onClick={() => focusVendor(v)}
              />
            ))}
          </GoogleMap>
        ) : (
          <div className="h-full flex items-center justify-center text-muted-foreground">Memuat peta...</div>
        )}
      </div>

      {/* Top bar */}
      <div className="absolute top-0 left-0 right-0 p-4 pt-6">
        <div className="flex items-center gap-3">
          <button data-testid="pembeli-back-btn" onClick={() => navigate("/")} className="h-11 w-11 rounded-full bg-white shadow-md flex items-center justify-center active:scale-90 transition-transform">
            <ArrowLeft size={20} weight="bold" />
          </button>
          <div className="flex-1 bg-white shadow-md rounded-full h-11 flex items-center px-4 gap-2">
            <MagnifyingGlass size={18} className="text-muted-foreground" />
            <input
              data-testid="vendor-search-input"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Cari pedagang atau menu..."
              className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
          </div>
        </div>
        <div className="flex gap-2 mt-3 overflow-x-auto no-scrollbar">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              data-testid={`filter-${f.key}`}
              onClick={() => setFilter(f.key)}
              className={`flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 h-9 text-sm font-semibold shadow-sm active:scale-95 transition-transform ${
                filter === f.key ? "bg-primary text-white" : "bg-white text-foreground"
              }`}
            >
              <f.icon size={15} weight="bold" /> {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Locate button */}
      <button
        data-testid="locate-me-btn"
        onClick={locate}
        className="absolute right-4 bottom-[calc(45vh+1rem)] h-12 w-12 rounded-full bg-white shadow-lg flex items-center justify-center active:scale-90 transition-transform z-10"
      >
        <Crosshair size={22} weight="bold" className="text-primary" />
      </button>

      {/* Bottom vendor list sheet */}
      <div className="absolute bottom-0 left-0 right-0 bg-white rounded-t-3xl shadow-[0_-4px_24px_rgba(0,0,0,0.08)] max-h-[45vh] flex flex-col">
        <div className="pt-3 pb-1 flex justify-center"><div className="h-1.5 w-10 rounded-full bg-border" /></div>
        <div className="px-5 pb-2 flex items-center justify-between">
          <h2 className="font-bold font-display text-lg">Pedagang Terdekat</h2>
          <span className="text-xs text-muted-foreground" data-testid="vendor-count">{shown.length} pedagang</span>
        </div>
        <div className="px-4 pb-5 space-y-2.5 overflow-y-auto no-scrollbar" data-testid="vendor-list">
          {shown.map((v) => (
            <VendorCard key={v.id} vendor={v} active={selected?.id === v.id} onClick={() => focusVendor(v)} />
          ))}
          {shown.length === 0 && <div className="text-center text-sm text-muted-foreground py-8">Tidak ada pedagang yang cocok.</div>}
        </div>
      </div>

      {selected && (
        <VendorDetailSheet
          vendor={selected}
          buyerPos={buyerPos}
          onClose={() => setSelected(null)}
          onSummoned={(id) => navigate(`/pembeli/panggil/${id}`)}
        />
      )}
    </div>
  );
}
