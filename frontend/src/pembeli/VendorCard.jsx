import { Star, Truck, Storefront } from "@phosphor-icons/react";
import { rupiah, km, onImgError } from "@/lib/data";

export const VendorCard = ({ vendor, onClick, active }) => {
  const keliling = vendor.type === "keliling";
  const online = vendor.is_online !== false;
  return (
    <button
      data-testid={`vendor-card-${vendor.id}`}
      onClick={onClick}
      className={`w-full text-left flex gap-3 p-3 rounded-2xl border transition-colors active:scale-[0.98] ${
        active ? "border-primary bg-accent" : "border-border bg-white"
      }`}
    >
      <div className="h-16 w-16 rounded-xl overflow-hidden bg-muted flex-shrink-0">
        {vendor.photo_url ? (
          <img src={vendor.photo_url} onError={onImgError} alt={vendor.name} className="h-full w-full object-cover" />
        ) : (
          <div className={`h-full w-full flex items-center justify-center ${keliling ? "bg-primary/10" : "bg-secondary/10"}`}>
            {keliling ? <Truck size={22} className="text-primary" /> : <Storefront size={22} className="text-secondary" />}
          </div>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <span className={`inline-flex items-center gap-1 text-[10px] font-semibold rounded-full px-2 py-0.5 ${keliling ? "bg-primary/10 text-primary" : "bg-secondary/10 text-secondary"}`}>
            {keliling ? <Truck size={11} weight="fill" /> : <Storefront size={11} weight="fill" />}
            {keliling ? "Keliling" : "Menetap"}
          </span>
          {keliling && !online && (
            <span className="text-[10px] font-semibold rounded-full px-2 py-0.5 bg-muted text-muted-foreground">Tidak aktif</span>
          )}
        </div>
        <div className="font-semibold truncate mt-1 leading-tight">{vendor.name}</div>
        <div className="text-xs text-muted-foreground truncate">
          {vendor.category}{vendor.price_from != null ? ` · mulai ${rupiah(vendor.price_from)}` : ""}
        </div>
        <div className="flex items-center gap-3 mt-1 text-xs">
          <span className="flex items-center gap-1 text-amber-500 font-semibold"><Star size={12} weight="fill" />{Number(vendor.rating || 0).toFixed(1)}</span>
          {vendor.distance_km != null && <span className="text-muted-foreground">{km(vendor.distance_km)}</span>}
          {keliling && online && vendor.eta_min != null && <span className="text-primary font-semibold">~{vendor.eta_min} mnt</span>}
        </div>
      </div>
    </button>
  );
};
