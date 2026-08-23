import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, Truck, Storefront, ShoppingCartSimple, ChartLineUp, Bell, SignOut } from "@phosphor-icons/react";
import { insforge } from "@/lib/insforge";
import { useAuth } from "@/context/AuthContext";
import { AuthSheet } from "@/pembeli/AuthSheet";
import { PanggilanTab } from "@/pedagang/PanggilanTab";
import { PesananTab } from "@/pedagang/PesananTab";
import { MenuTab } from "@/pedagang/MenuTab";
import { LapakTab } from "@/pedagang/LapakTab";
import { KasirTab } from "@/pedagang/KasirTab";
import { LaporanTab } from "@/pedagang/LaporanTab";

const NAV = [
  { key: "pesanan", label: "Pesanan", icon: Bell },
  { key: "kasir", label: "Kasir", icon: ShoppingCartSimple },
  { key: "laporan", label: "Laporan", icon: ChartLineUp },
  { key: "lapak", label: "Lapak", icon: Storefront },
];

function Seg({ options, value, onChange }) {
  return (
    <div className="bg-muted rounded-2xl p-1 flex mb-4">
      {options.map((o) => (
        <button key={o.key} data-testid={`seg-${o.key}`} onClick={() => onChange(o.key)}
          className={`flex-1 h-9 rounded-xl text-sm font-semibold transition-colors ${value === o.key ? "bg-white text-primary shadow-sm" : "text-muted-foreground"}`}>{o.label}</button>
      ))}
    </div>
  );
}

function Onboarding({ userId, onDone }) {
  const [f, setF] = useState({ nama_lapak: "", jenis: "keliling", kategori: "bakso", deskripsi: "" });
  const [loading, setLoading] = useState(false);
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));
  const create = async () => {
    if (!f.nama_lapak) return toast.error("Nama lapak wajib diisi");
    setLoading(true);
    let lat = -6.30, lng = 106.79;
    try { const pos = await new Promise((res, rej) => navigator.geolocation.getCurrentPosition(res, rej, { timeout: 4000 })); lat = pos.coords.latitude; lng = pos.coords.longitude; } catch {}
    await insforge.database.from("profiles").update({ role: "pedagang" }).eq("id", userId).select();
    const { error } = await insforge.database.from("pedagang").insert([{ user_id: userId, nama_lapak: f.nama_lapak, jenis: f.jenis, kategori: f.kategori, deskripsi: f.deskripsi || null, is_online: true, latitude: lat, longitude: lng }]).select();
    setLoading(false);
    if (error) return toast.error(error.message);
    toast.success("Lapak berhasil dibuat! 🎉");
    onDone();
  };
  return (
    <div className="p-5" data-testid="pedagang-onboarding">
      <div className="text-center py-4">
        <div className="h-16 w-16 rounded-2xl bg-accent mx-auto flex items-center justify-center"><Storefront size={30} weight="fill" className="text-primary" /></div>
        <h2 className="text-xl font-bold font-display mt-3">Buka Lapak Kamu</h2>
        <p className="text-sm text-muted-foreground">Daftarkan lapak untuk kelola bisnis & terima pesanan.</p>
      </div>
      <div className="space-y-3 mt-2">
        <input data-testid="ob-nama" value={f.nama_lapak} onChange={(e) => set("nama_lapak", e.target.value)} placeholder="Nama lapak (mis. Bakso Bang Jul)" className="w-full h-11 rounded-xl border border-input bg-muted px-3.5 outline-none focus:border-primary" />
        <div className="grid grid-cols-2 gap-3">
          <button data-testid="ob-keliling" onClick={() => set("jenis", "keliling")} className={`h-14 rounded-2xl border flex flex-col items-center justify-center gap-0.5 ${f.jenis === "keliling" ? "border-primary bg-accent text-primary" : "border-border bg-white text-muted-foreground"}`}><Truck size={20} weight={f.jenis === "keliling" ? "fill" : "regular"} /><span className="text-xs font-semibold">Keliling</span></button>
          <button data-testid="ob-menetap" onClick={() => set("jenis", "menetap")} className={`h-14 rounded-2xl border flex flex-col items-center justify-center gap-0.5 ${f.jenis === "menetap" ? "border-primary bg-accent text-primary" : "border-border bg-white text-muted-foreground"}`}><Storefront size={20} weight={f.jenis === "menetap" ? "fill" : "regular"} /><span className="text-xs font-semibold">Menetap</span></button>
        </div>
        <select data-testid="ob-kategori" value={f.kategori} onChange={(e) => set("kategori", e.target.value)} className="w-full h-11 rounded-xl border border-input bg-muted px-3.5 outline-none focus:border-primary capitalize">
          {["bakso", "mie ayam", "cilok", "cuanki", "siomay", "sate", "gorengan", "minuman", "nasi", "lainnya"].map((k) => <option key={k} value={k}>{k}</option>)}
        </select>
        <textarea data-testid="ob-deskripsi" value={f.deskripsi} onChange={(e) => set("deskripsi", e.target.value)} rows={2} placeholder="Deskripsi singkat (opsional)" className="w-full rounded-xl border border-input bg-muted px-3.5 py-2.5 outline-none focus:border-primary resize-none" />
        <button data-testid="ob-create" onClick={create} disabled={loading} className="w-full h-12 rounded-2xl bg-primary text-white font-bold active:scale-95 transition-transform disabled:opacity-60">{loading ? "Membuat..." : "Buka Lapak"}</button>
      </div>
    </div>
  );
}

export default function PedagangPanel() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { user, loading: authLoading, signOut } = useAuth();
  const [nav, setNav] = useState("pesanan");
  const [pesananSeg, setPesananSeg] = useState("panggilan");
  const [lapakSeg, setLapakSeg] = useState("profil");
  const [showAuth, setShowAuth] = useState(false);

  const { data: pedagang, isLoading } = useQuery({
    queryKey: ["my-pedagang", user?.id],
    enabled: !!user,
    queryFn: async () => (await insforge.database.from("pedagang").select("*").eq("user_id", user.id).maybeSingle()).data,
  });

  if (authLoading) return <div className="h-screen flex items-center justify-center text-muted-foreground">Memuat...</div>;

  if (!user) {
    return (
      <div className="min-h-screen w-full max-w-md mx-auto bg-background">
        <div className="bg-primary text-white px-4 pt-6 pb-4 flex items-center gap-3">
          <button data-testid="pedagang-back" onClick={() => navigate("/akun")} className="h-10 w-10 rounded-full bg-white/20 flex items-center justify-center"><ArrowLeft size={20} weight="bold" /></button>
          <h1 className="text-xl font-bold font-display">Panel Pedagang</h1>
        </div>
        <div className="p-8 text-center" data-testid="pedagang-login-gate">
          <Storefront size={48} className="mx-auto text-primary/60 mb-3" />
          <p className="text-muted-foreground">Masuk untuk mengelola lapak, kasir, stok, keuangan, dan pesanan.</p>
          <button data-testid="pedagang-login-btn" onClick={() => setShowAuth(true)} className="mt-4 h-12 px-6 rounded-2xl bg-primary text-white font-bold active:scale-95 transition-transform">Masuk / Daftar</button>
        </div>
        {showAuth && <AuthSheet onClose={() => setShowAuth(false)} />}
      </div>
    );
  }

  if (isLoading) return <div className="h-screen flex items-center justify-center text-muted-foreground">Memuat lapak...</div>;

  if (!pedagang) {
    return (
      <div className="min-h-screen w-full max-w-md mx-auto bg-background">
        <div className="bg-primary text-white px-4 pt-6 pb-4 flex items-center gap-3">
          <button data-testid="pedagang-back" onClick={() => navigate("/akun")} className="h-10 w-10 rounded-full bg-white/20 flex items-center justify-center"><ArrowLeft size={20} weight="bold" /></button>
          <h1 className="text-xl font-bold font-display">Panel Pedagang</h1>
        </div>
        <Onboarding userId={user.id} onDone={() => qc.invalidateQueries({ queryKey: ["my-pedagang"] })} />
      </div>
    );
  }

  return (
    <div className="relative min-h-screen w-full max-w-md mx-auto bg-background">
      <div className="sticky top-0 z-30 bg-primary text-white px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button data-testid="pedagang-back" onClick={() => navigate("/akun")} className="h-9 w-9 rounded-full bg-white/20 flex items-center justify-center"><ArrowLeft size={18} weight="bold" /></button>
          <div>
            <div className="font-bold font-display leading-tight">{pedagang.nama_lapak}</div>
            <div className="text-[11px] text-white/80">{NAV.find((n) => n.key === nav)?.label}</div>
          </div>
        </div>
        <button data-testid="pedagang-signout" onClick={signOut} className="h-9 w-9 rounded-full bg-white/20 flex items-center justify-center"><SignOut size={18} /></button>
      </div>

      <div className="pb-20 min-h-screen">
        {nav === "pesanan" && (
          <div className="p-4">
            <Seg options={[{ key: "panggilan", label: "Panggilan" }, { key: "pesanan", label: "Pesanan Borong" }]} value={pesananSeg} onChange={setPesananSeg} />
            {pesananSeg === "panggilan" ? <PanggilanTab pedagang={pedagang} /> : <PesananTab pedagang={pedagang} />}
          </div>
        )}
        {nav === "kasir" && <div className="p-4"><KasirTab pedagang={pedagang} userId={user.id} /></div>}
        {nav === "laporan" && <div className="p-4"><LaporanTab pedagang={pedagang} /></div>}
        {nav === "lapak" && (
          <div className="p-4">
            <Seg options={[{ key: "profil", label: "Profil Lapak" }, { key: "menu", label: "Menu" }]} value={lapakSeg} onChange={setLapakSeg} />
            {lapakSeg === "profil" ? <LapakTab pedagang={pedagang} /> : <MenuTab pedagang={pedagang} />}
          </div>
        )}
      </div>

      <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md bg-white border-t border-border z-40">
        <div className="flex items-stretch justify-between h-16">
          {NAV.map(({ key, label, icon: Icon }) => (
            <button key={key} data-testid={`pnav-${key}`} onClick={() => setNav(key)} className="flex-1 flex flex-col items-center justify-center gap-0.5 active:scale-95 transition-transform">
              <Icon size={22} weight={nav === key ? "fill" : "regular"} className={nav === key ? "text-primary" : "text-muted-foreground"} />
              <span className={`text-[10px] font-medium ${nav === key ? "text-primary" : "text-muted-foreground"}`}>{label}</span>
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}
