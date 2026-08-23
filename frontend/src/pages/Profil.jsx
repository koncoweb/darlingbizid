import { useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { GoogleMap, Marker, useJsApiLoader } from "@react-google-maps/api";
import { toast } from "sonner";
import { api, GMAPS_KEY } from "@/lib/data";
import { MapPin, Storefront, Truck, FloppyDisk, Crosshair, Phone } from "@phosphor-icons/react";

export default function Profil() {
  const qc = useQueryClient();
  const [f, setF] = useState(null);
  const { data } = useQuery({ queryKey: ["profile"], queryFn: async () => (await api.get("/profile")).data });
  const { isLoaded } = useJsApiLoader({ googleMapsApiKey: GMAPS_KEY });

  useEffect(() => { if (data && !f) setF(data); }, [data]);
  if (!f) return <div className="p-8 text-center text-muted-foreground">Memuat...</div>;

  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));

  const save = async () => {
    await api.put("/profile", f);
    toast.success("Profil disimpan");
    qc.invalidateQueries();
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) return toast.error("Geolokasi tidak didukung");
    navigator.geolocation.getCurrentPosition(
      (pos) => { setF((s) => ({ ...s, lat: pos.coords.latitude, lng: pos.coords.longitude })); toast.success("Lokasi diperbarui"); },
      () => toast.error("Gagal mengambil lokasi")
    );
  };

  return (
    <div>
      <div className="relative h-36 bg-primary">
        {f.photo_url && <img src={f.photo_url} alt="cover" className="h-full w-full object-cover opacity-40" />}
        <div className="absolute inset-0 flex flex-col justify-end p-5">
          <h1 className="text-white text-2xl font-bold font-display" data-testid="profile-title">{f.business_name || "Warung Saya"}</h1>
          <p className="text-white/90 text-sm">{f.owner_name}</p>
        </div>
      </div>

      <div className="px-4 mt-4 space-y-4">
        <div>
          <label className="text-sm font-medium">Nama Usaha</label>
          <input data-testid="profile-business-input" value={f.business_name || ""} onChange={(e) => set("business_name", e.target.value)} className="mt-1 w-full h-11 rounded-xl border border-input bg-muted px-3.5 focus:border-primary focus:ring-1 focus:ring-primary outline-none" />
        </div>
        <div>
          <label className="text-sm font-medium">Nama Pemilik</label>
          <input data-testid="profile-owner-input" value={f.owner_name || ""} onChange={(e) => set("owner_name", e.target.value)} className="mt-1 w-full h-11 rounded-xl border border-input bg-muted px-3.5 focus:border-primary focus:ring-1 focus:ring-primary outline-none" />
        </div>

        <div>
          <label className="text-sm font-medium">Jenis Pedagang</label>
          <div className="mt-1 grid grid-cols-2 gap-3">
            <button data-testid="type-keliling" onClick={() => set("vendor_type", "keliling")} className={`h-16 rounded-2xl border flex flex-col items-center justify-center gap-1 transition-colors ${f.vendor_type === "keliling" ? "border-primary bg-accent text-primary" : "border-border bg-white text-muted-foreground"}`}>
              <Truck size={22} weight={f.vendor_type === "keliling" ? "fill" : "regular"} />
              <span className="text-xs font-semibold">Keliling</span>
            </button>
            <button data-testid="type-menetap" onClick={() => set("vendor_type", "menetap")} className={`h-16 rounded-2xl border flex flex-col items-center justify-center gap-1 transition-colors ${f.vendor_type === "menetap" ? "border-primary bg-accent text-primary" : "border-border bg-white text-muted-foreground"}`}>
              <Storefront size={22} weight={f.vendor_type === "menetap" ? "fill" : "regular"} />
              <span className="text-xs font-semibold">Menetap</span>
            </button>
          </div>
        </div>

        <div>
          <label className="text-sm font-medium flex items-center gap-1"><Phone size={15} /> No. HP / WhatsApp</label>
          <input data-testid="profile-phone-input" value={f.phone || ""} onChange={(e) => set("phone", e.target.value)} className="mt-1 w-full h-11 rounded-xl border border-input bg-muted px-3.5 focus:border-primary focus:ring-1 focus:ring-primary outline-none" />
        </div>
        <div>
          <label className="text-sm font-medium">Deskripsi</label>
          <textarea data-testid="profile-desc-input" value={f.description || ""} onChange={(e) => set("description", e.target.value)} rows={2} className="mt-1 w-full rounded-xl border border-input bg-muted px-3.5 py-2.5 focus:border-primary focus:ring-1 focus:ring-primary outline-none resize-none" />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-sm font-medium flex items-center gap-1"><MapPin size={15} weight="fill" className="text-primary" /> Lokasi Gerobak/Warung</label>
            <button data-testid="use-location-btn" onClick={useMyLocation} className="text-primary text-xs font-semibold flex items-center gap-1 active:scale-95"><Crosshair size={14} weight="bold" /> Lokasi Saya</button>
          </div>
          <div className="rounded-2xl overflow-hidden border border-border h-56" data-testid="map-container">
            {isLoaded ? (
              <GoogleMap
                mapContainerStyle={{ width: "100%", height: "100%" }}
                center={{ lat: f.lat, lng: f.lng }}
                zoom={15}
                options={{ disableDefaultUI: true, zoomControl: true, gestureHandling: "greedy" }}
                onClick={(e) => setF((s) => ({ ...s, lat: e.latLng.lat(), lng: e.latLng.lng() }))}
              >
                <Marker position={{ lat: f.lat, lng: f.lng }} draggable onDragEnd={(e) => { set("lat", e.latLng.lat()); set("lng", e.latLng.lng()); }} />
              </GoogleMap>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-muted-foreground bg-muted">Memuat peta...</div>
            )}
          </div>
          <p className="text-xs text-muted-foreground mt-1.5">Ketuk peta atau geser pin untuk mengatur lokasi. Pembeli akan melihat titik ini.</p>
          <input data-testid="profile-address-input" value={f.address || ""} onChange={(e) => set("address", e.target.value)} placeholder="Alamat / patokan lokasi" className="mt-2 w-full h-11 rounded-xl border border-input bg-muted px-3.5 focus:border-primary focus:ring-1 focus:ring-primary outline-none" />
        </div>

        <button data-testid="save-profile-btn" onClick={save} className="w-full h-13 min-h-[52px] rounded-2xl bg-primary text-white font-bold flex items-center justify-center gap-2 active:scale-95 transition-transform">
          <FloppyDisk size={20} weight="fill" /> Simpan Profil
        </button>
      </div>
    </div>
  );
}
