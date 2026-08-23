import { useState } from "react";
import { toast } from "sonner";
import { Star, Truck, Storefront, X, Phone, NavigationArrow, MapPin } from "@phosphor-icons/react";
import { api, rupiah, km, onImgError } from "@/lib/data";

export const VendorDetailSheet = ({ vendor, buyerPos, onClose, onSummoned }) => {
  const [loading, setLoading] = useState(false);
  const keliling = vendor.type === "keliling";
  const online = vendor.is_online !== false;
  const canSummon = keliling && online;

  const summon = async () => {
    setLoading(true);
    try {
      const res = await api.post("/summons", {
        vendor_id: vendor.id,
        buyer_lat: buyerPos.lat,
        buyer_lng: buyerPos.lng,
        note: "",
      });
      onSummoned(res.data.id);
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Gagal memanggil pedagang");
      setLoading(false);
    }
  };

  const openMaps = () => {
    window.open(`https://www.google.com/maps/dir/?api=1&destination=${vendor.lat},${vendor.lng}`, "_blank");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative w-full max-w-md bg-white rounded-t-3xl overflow-hidden animate-slide-up" data-testid="vendor-detail-sheet">
        <div className="relative h-40">
          <img src={vendor.photo_url} onError={onImgError} alt={vendor.name} className="h-full w-full object-cover" />
          <button data-testid="close-vendor-detail" onClick={onClose} className="absolute top-3 right-3 h-9 w-9 rounded-full bg-black/40 text-white flex items-center justify-center backdrop-blur">
            <X size={20} />
          </button>
          <div className="absolute top-3 left-3 flex gap-2">
            <span className={`inline-flex items-center gap-1 text-xs font-semibold rounded-full px-2.5 py-1 text-white ${keliling ? "bg-primary" : "bg-secondary"}`}>
              {keliling ? <Truck size={13} weight="fill" /> : <Storefront size={13} weight="fill" />}
              {keliling ? "Pedagang Keliling" : "Pedagang Menetap"}
            </span>
            {keliling && !online && (
              <span className="inline-flex items-center text-xs font-semibold rounded-full px-2.5 py-1 bg-gray-500 text-white">Tidak aktif</span>
            )}
          </div>
        </div>

        <div className="p-5">
          <h2 className="text-xl font-bold font-display">{vendor.name}</h2>
          <p className="text-sm text-muted-foreground mt-0.5">{vendor.desc}</p>
          <div className="flex items-center gap-4 mt-3 text-sm">
            <span className="flex items-center gap-1 text-amber-500 font-semibold"><Star size={15} weight="fill" />{vendor.rating}</span>
            <span className="flex items-center gap-1 text-muted-foreground"><MapPin size={15} />{km(vendor.distance_km)}</span>
            <span className="text-muted-foreground">{vendor.category}</span>
          </div>
          <div className="mt-3 bg-muted rounded-xl p-3 flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Harga mulai</span>
            <span className="font-display font-bold text-primary">{rupiah(vendor.price_from)}</span>
          </div>

          {canSummon ? (
            <>
              <div className="mt-3 flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Estimasi tiba</span>
                <span className="font-semibold text-primary">~{vendor.eta_min} menit</span>
              </div>
              <button
                data-testid="summon-btn"
                onClick={summon}
                disabled={loading}
                className="mt-4 w-full h-14 rounded-2xl bg-primary text-white font-bold text-lg flex items-center justify-center gap-2 active:scale-95 transition-transform disabled:opacity-60"
              >
                <Truck size={22} weight="fill" />
                {loading ? "Memanggil..." : "Panggil Pedagang"}
              </button>
            </>
          ) : (
            <>
              <div className="mt-4 rounded-xl bg-muted p-3 text-sm text-muted-foreground text-center" data-testid="cannot-summon-note">
                {keliling ? "Pedagang sedang tidak aktif saat ini." : "Pedagang menetap tidak bisa dipanggil. Silakan kunjungi lokasinya."}
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <a href={`tel:${vendor.phone}`} data-testid="call-vendor-btn" className="h-12 rounded-2xl border border-border font-semibold flex items-center justify-center gap-2 active:scale-95 transition-transform">
                  <Phone size={18} weight="fill" /> Telepon
                </a>
                <button data-testid="direction-btn" onClick={openMaps} className="h-12 rounded-2xl bg-secondary text-white font-semibold flex items-center justify-center gap-2 active:scale-95 transition-transform">
                  <NavigationArrow size={18} weight="fill" /> Rute
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
