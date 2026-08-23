import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Star, Truck, Storefront, X, NavigationArrow, MapPin, ForkKnife } from "@phosphor-icons/react";
import { rupiah, km, onImgError } from "@/lib/data";
import { insforge } from "@/lib/insforge";

export const VendorDetailSheet = ({ vendor, buyerPos, user, onRequireAuth, onClose, onSummoned }) => {
  const [loading, setLoading] = useState(false);
  const keliling = vendor.type === "keliling";
  const online = vendor.is_online !== false;
  const canSummon = keliling && online;

  const { data: menu = [] } = useQuery({
    queryKey: ["menu", vendor.id],
    queryFn: async () =>
      (await insforge.database.from("menu").select("id, nama, harga, foto_url, tersedia").eq("pedagang_id", vendor.id).limit(50)).data || [],
  });

  const summon = async () => {
    if (!user) {
      onRequireAuth?.();
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await insforge.database
        .from("panggilan")
        .insert([{ pembeli_id: user.id, pedagang_id: vendor.id, lat_pembeli: buyerPos.lat, lng_pembeli: buyerPos.lng, catatan: "" }])
        .select();
      if (error) throw error;
      const row = Array.isArray(data) ? data[0] : data;
      onSummoned(row.id);
    } catch (e) {
      toast.error(e?.message || "Gagal memanggil pedagang");
      setLoading(false);
    }
  };

  const openMaps = () => window.open(`https://www.google.com/maps/dir/?api=1&destination=${vendor.lat},${vendor.lng}`, "_blank");

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative w-full max-w-md bg-white rounded-t-3xl overflow-hidden animate-slide-up max-h-[88vh] overflow-y-auto no-scrollbar" data-testid="vendor-detail-sheet">
        <div className="relative h-40">
          {vendor.photo_url ? (
            <img src={vendor.photo_url} onError={onImgError} alt={vendor.name} className="h-full w-full object-cover" />
          ) : (
            <div className="h-full w-full bg-gradient-to-br from-primary to-amber-400 flex items-center justify-center">
              <ForkKnife size={44} className="text-white/80" />
            </div>
          )}
          <button data-testid="close-vendor-detail" onClick={onClose} className="absolute top-3 right-3 h-9 w-9 rounded-full bg-black/40 text-white flex items-center justify-center backdrop-blur">
            <X size={20} />
          </button>
          <div className="absolute top-3 left-3 flex gap-2">
            <span className={`inline-flex items-center gap-1 text-xs font-semibold rounded-full px-2.5 py-1 text-white ${keliling ? "bg-primary" : "bg-secondary"}`}>
              {keliling ? <Truck size={13} weight="fill" /> : <Storefront size={13} weight="fill" />}
              {keliling ? "Pedagang Keliling" : "Pedagang Menetap"}
            </span>
            {keliling && !online && <span className="inline-flex items-center text-xs font-semibold rounded-full px-2.5 py-1 bg-gray-500 text-white">Tidak aktif</span>}
          </div>
        </div>

        <div className="p-5">
          <h2 className="text-xl font-bold font-display">{vendor.name}</h2>
          {vendor.desc && <p className="text-sm text-muted-foreground mt-0.5">{vendor.desc}</p>}
          <div className="flex items-center gap-4 mt-3 text-sm">
            <span className="flex items-center gap-1 text-amber-500 font-semibold"><Star size={15} weight="fill" />{Number(vendor.rating || 0).toFixed(1)} <span className="text-muted-foreground font-normal">({vendor.total_ulasan || 0})</span></span>
            {vendor.distance_km != null && <span className="flex items-center gap-1 text-muted-foreground"><MapPin size={15} />{km(vendor.distance_km)}</span>}
            <span className="text-muted-foreground capitalize">{vendor.category}</span>
          </div>

          {menu.length > 0 && (
            <div className="mt-4">
              <h3 className="font-semibold font-display mb-2">Menu</h3>
              <div className="space-y-2">
                {menu.map((m) => (
                  <div key={m.id} data-testid={`menu-item-${m.id}`} className="flex items-center justify-between text-sm">
                    <span className={m.tersedia === false ? "line-through text-muted-foreground" : ""}>{m.nama}</span>
                    <span className="font-semibold text-primary">{rupiah(m.harga)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {canSummon ? (
            <>
              {vendor.eta_min != null && (
                <div className="mt-4 flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Estimasi tiba</span>
                  <span className="font-semibold text-primary">~{vendor.eta_min} menit</span>
                </div>
              )}
              <button data-testid="summon-btn" onClick={summon} disabled={loading} className="mt-3 w-full h-14 rounded-2xl bg-primary text-white font-bold text-lg flex items-center justify-center gap-2 active:scale-95 transition-transform disabled:opacity-60">
                <Truck size={22} weight="fill" />
                {loading ? "Memanggil..." : user ? "Panggil Pedagang" : "Masuk untuk Memanggil"}
              </button>
            </>
          ) : (
            <>
              <div className="mt-4 rounded-xl bg-muted p-3 text-sm text-muted-foreground text-center" data-testid="cannot-summon-note">
                {keliling ? "Pedagang sedang tidak aktif saat ini." : "Pedagang menetap tidak bisa dipanggil. Silakan kunjungi lokasinya."}
              </div>
              <button data-testid="direction-btn" onClick={openMaps} className="mt-3 w-full h-12 rounded-2xl bg-secondary text-white font-semibold flex items-center justify-center gap-2 active:scale-95 transition-transform">
                <NavigationArrow size={18} weight="fill" /> Lihat Rute
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
