import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Star, Truck, Storefront, Crosshair, FloppyDisk } from "@phosphor-icons/react";
import { insforge } from "@/lib/insforge";

const KATEGORI = ["bakso", "mie ayam", "cilok", "cuanki", "siomay", "sate", "gorengan", "minuman", "nasi", "lainnya"];

export const LapakTab = ({ pedagang }) => {
  const qc = useQueryClient();
  const [f, setF] = useState(pedagang);
  const [saving, setSaving] = useState(false);
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));

  const invalidate = () => qc.invalidateQueries({ queryKey: ["my-pedagang"] });

  const save = async () => {
    setSaving(true);
    const { error } = await insforge.database.from("pedagang").update({
      nama_lapak: f.nama_lapak, jenis: f.jenis, kategori: f.kategori, deskripsi: f.deskripsi || null,
      foto_url: f.foto_url || null, latitude: f.latitude, longitude: f.longitude,
    }).eq("id", pedagang.id).select();
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Profil lapak disimpan");
    invalidate();
  };

  const toggleOnline = async () => {
    const next = !f.is_online;
    set("is_online", next);
    const { error } = await insforge.database.from("pedagang").update({ is_online: next }).eq("id", pedagang.id).select();
    if (error) { set("is_online", !next); return toast.error(error.message); }
    toast.success(next ? "Lapak dibuka — muncul di peta pembeli" : "Lapak ditutup");
    invalidate();
  };

  const useLoc = () => {
    if (!navigator.geolocation) return toast.error("Geolokasi tidak didukung");
    navigator.geolocation.getCurrentPosition(
      (pos) => { set("latitude", pos.coords.latitude); set("longitude", pos.coords.longitude); toast.success("Lokasi diperbarui"); },
      () => toast.error("Gagal mengambil lokasi")
    );
  };

  return (
    <div className="space-y-4" data-testid="lapak-tab">
      <div className="rounded-2xl bg-primary text-white p-4 flex items-center justify-between">
        <div>
          <div className="font-bold font-display text-lg">{f.nama_lapak}</div>
          <div className="flex items-center gap-1 text-sm opacity-90"><Star size={14} weight="fill" />{Number(f.rating || 0).toFixed(1)} · {f.total_ulasan || 0} ulasan</div>
        </div>
        <button data-testid="online-toggle" onClick={toggleOnline} className="flex flex-col items-center">
          <span className={`h-7 w-12 rounded-full transition-colors flex ${f.is_online ? "bg-secondary" : "bg-white/30"}`}>
            <span className={`block h-6 w-6 bg-white rounded-full shadow mt-0.5 transition-transform ${f.is_online ? "translate-x-5" : "translate-x-0.5"}`} />
          </span>
          <span className="text-[10px] mt-1">{f.is_online ? "Buka" : "Tutup"}</span>
        </button>
      </div>

      <div>
        <label className="text-sm font-medium">Nama Lapak</label>
        <input data-testid="lapak-nama" value={f.nama_lapak} onChange={(e) => set("nama_lapak", e.target.value)} className="mt-1 w-full h-11 rounded-xl border border-input bg-muted px-3.5 outline-none focus:border-primary" />
      </div>

      <div>
        <label className="text-sm font-medium">Jenis Pedagang</label>
        <div className="mt-1 grid grid-cols-2 gap-3">
          <button data-testid="lapak-keliling" onClick={() => set("jenis", "keliling")} className={`h-14 rounded-2xl border flex flex-col items-center justify-center gap-0.5 ${f.jenis === "keliling" ? "border-primary bg-accent text-primary" : "border-border bg-white text-muted-foreground"}`}>
            <Truck size={20} weight={f.jenis === "keliling" ? "fill" : "regular"} /><span className="text-xs font-semibold">Keliling</span>
          </button>
          <button data-testid="lapak-menetap" onClick={() => set("jenis", "menetap")} className={`h-14 rounded-2xl border flex flex-col items-center justify-center gap-0.5 ${f.jenis === "menetap" ? "border-primary bg-accent text-primary" : "border-border bg-white text-muted-foreground"}`}>
            <Storefront size={20} weight={f.jenis === "menetap" ? "fill" : "regular"} /><span className="text-xs font-semibold">Menetap</span>
          </button>
        </div>
      </div>

      <div>
        <label className="text-sm font-medium">Kategori</label>
        <select data-testid="lapak-kategori" value={f.kategori} onChange={(e) => set("kategori", e.target.value)} className="mt-1 w-full h-11 rounded-xl border border-input bg-muted px-3.5 outline-none focus:border-primary capitalize">
          {KATEGORI.map((k) => <option key={k} value={k}>{k}</option>)}
        </select>
      </div>

      <div>
        <label className="text-sm font-medium">Deskripsi</label>
        <textarea data-testid="lapak-deskripsi" value={f.deskripsi || ""} onChange={(e) => set("deskripsi", e.target.value)} rows={2} className="mt-1 w-full rounded-xl border border-input bg-muted px-3.5 py-2.5 outline-none focus:border-primary resize-none" />
      </div>

      <div>
        <label className="text-sm font-medium">URL Foto Lapak</label>
        <input data-testid="lapak-foto" value={f.foto_url || ""} onChange={(e) => set("foto_url", e.target.value)} placeholder="https://..." className="mt-1 w-full h-11 rounded-xl border border-input bg-muted px-3.5 outline-none focus:border-primary" />
      </div>

      <div className="flex items-center justify-between bg-muted rounded-xl p-3">
        <span className="text-sm">📍 {f.latitude?.toFixed(4) ?? "-"}, {f.longitude?.toFixed(4) ?? "-"}</span>
        <button data-testid="lapak-locate" onClick={useLoc} className="text-primary text-sm font-semibold flex items-center gap-1"><Crosshair size={15} weight="bold" /> Lokasi Saya</button>
      </div>

      <button data-testid="save-lapak" onClick={save} disabled={saving} className="w-full h-13 min-h-[52px] rounded-2xl bg-primary text-white font-bold flex items-center justify-center gap-2 active:scale-95 transition-transform disabled:opacity-60">
        <FloppyDisk size={20} weight="fill" /> {saving ? "Menyimpan..." : "Simpan Profil Lapak"}
      </button>
    </div>
  );
};
