import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, Truck, Storefront, ListChecks, Receipt, Bell, SignOut } from "@phosphor-icons/react";
import { insforge } from "@/lib/insforge";
import { useAuth } from "@/context/AuthContext";
import { AuthSheet } from "@/pembeli/AuthSheet";
import { PanggilanTab } from "@/pedagang/PanggilanTab";
import { PesananTab } from "@/pedagang/PesananTab";
import { MenuTab } from "@/pedagang/MenuTab";
import { LapakTab } from "@/pedagang/LapakTab";

const TABS = [
  { key: "panggilan", label: "Panggilan", icon: Bell },
  { key: "pesanan", label: "Pesanan", icon: Receipt },
  { key: "menu", label: "Menu", icon: ListChecks },
  { key: "lapak", label: "Lapak", icon: Storefront },
];

function Onboarding({ userId, onDone }) {
  const [f, setF] = useState({ nama_lapak: "", jenis: "keliling", kategori: "bakso", deskripsi: "" });
  const [loading, setLoading] = useState(false);
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));
  const create = async () => {
    if (!f.nama_lapak) return toast.error("Nama lapak wajib diisi");
    setLoading(true);
    let lat = -6.30, lng = 106.79;
    try {
      const pos = await new Promise((res, rej) => navigator.geolocation.getCurrentPosition(res, rej, { timeout: 4000 }));
      lat = pos.coords.latitude; lng = pos.coords.longitude;
    } catch {}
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
        <p className="text-sm text-muted-foreground">Daftarkan lapak untuk terima panggilan & pesanan.</p>
      </div>
      <div className="space-y-3 mt-2">
        <input data-testid="ob-nama" value={f.nama_lapak} onChange={(e) => set("nama_lapak", e.target.value)} placeholder="Nama lapak (mis. Bakso Bang Jul)" className="w-full h-11 rounded-xl border border-input bg-muted px-3.5 outline-none focus:border-primary" />
        <div className="grid grid-cols-2 gap-3">
          <button data-testid="ob-keliling" onClick={() => set("jenis", "keliling")} className={`h-14 rounded-2xl border flex flex-col items-center justify-center gap-0.5 ${f.jenis === "keliling" ? "border-primary bg-accent text-primary" : "border-border bg-white text-muted-foreground"}`}>
            <Truck size={20} weight={f.jenis === "keliling" ? "fill" : "regular"} /><span className="text-xs font-semibold">Keliling</span>
          </button>
          <button data-testid="ob-menetap" onClick={() => set("jenis", "menetap")} className={`h-14 rounded-2xl border flex flex-col items-center justify-center gap-0.5 ${f.jenis === "menetap" ? "border-primary bg-accent text-primary" : "border-border bg-white text-muted-foreground"}`}>
            <Storefront size={20} weight={f.jenis === "menetap" ? "fill" : "regular"} /><span className="text-xs font-semibold">Menetap</span>
          </button>
        </div>
        <select data-testid="ob-kategori" value={f.kategori} onChange={(e) => set("kategori", e.target.value)} className="w-full h-11 rounded-xl border border-input bg-muted px-3.5 outline-none focus:border-primary capitalize">
          {["bakso", "mie ayam", "cilok", "cuanki", "siomay", "sate", "gorengan", "minuman", "nasi", "lainnya"].map((k) => <option key={k} value={k}>{k}</option>)}
        </select>
        <textarea data-testid="ob-deskripsi" value={f.deskripsi} onChange={(e) => set("deskripsi", e.target.value)} rows={2} placeholder="Deskripsi singkat (opsional)" className="w-full rounded-xl border border-input bg-muted px-3.5 py-2.5 outline-none focus:border-primary resize-none" />
        <button data-testid="ob-create" onClick={create} disabled={loading} className="w-full h-12 rounded-2xl bg-primary text-white font-bold active:scale-95 transition-transform disabled:opacity-60">
          {loading ? "Membuat..." : "Buka Lapak"}
        </button>
      </div>
    </div>
  );
}

export default function PedagangPanel() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { user, loading: authLoading, signOut } = useAuth();
  const [tab, setTab] = useState("panggilan");
  const [showAuth, setShowAuth] = useState(false);

  const { data: pedagang, isLoading } = useQuery({
    queryKey: ["my-pedagang", user?.id],
    enabled: !!user,
    queryFn: async () => (await insforge.database.from("pedagang").select("*").eq("user_id", user.id).maybeSingle()).data,
  });

  const Header = ({ children }) => (
    <header className="bg-primary text-white px-4 pt-6 pb-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button data-testid="pedagang-back" onClick={() => navigate("/")} className="h-10 w-10 rounded-full bg-white/20 flex items-center justify-center active:scale-90 transition-transform"><ArrowLeft size={20} weight="bold" /></button>
          <h1 className="text-xl font-bold font-display">Panel Pedagang</h1>
        </div>
        {user && <button data-testid="pedagang-signout" onClick={signOut} className="h-9 w-9 rounded-full bg-white/20 flex items-center justify-center"><SignOut size={18} /></button>}
      </div>
      {children}
    </header>
  );

  if (authLoading) return <div className="h-screen flex items-center justify-center text-muted-foreground">Memuat...</div>;

  if (!user) {
    return (
      <div className="min-h-screen w-full max-w-md mx-auto bg-background">
        <Header />
        <div className="p-8 text-center" data-testid="pedagang-login-gate">
          <Storefront size={48} className="mx-auto text-primary/60 mb-3" />
          <p className="text-muted-foreground">Masuk untuk mengelola lapak, menu, panggilan, dan pesanan.</p>
          <button data-testid="pedagang-login-btn" onClick={() => setShowAuth(true)} className="mt-4 h-12 px-6 rounded-2xl bg-primary text-white font-bold active:scale-95 transition-transform">Masuk / Daftar</button>
        </div>
        {showAuth && <AuthSheet onClose={() => setShowAuth(false)} />}
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full max-w-md mx-auto bg-background pb-8">
      <Header>
        {pedagang && (
          <div className="mt-3 flex gap-1.5 bg-white/15 rounded-2xl p-1">
            {TABS.map((t) => (
              <button key={t.key} data-testid={`tab-${t.key}`} onClick={() => setTab(t.key)}
                className={`flex-1 h-10 rounded-xl text-xs font-semibold flex flex-col items-center justify-center gap-0.5 transition-colors ${tab === t.key ? "bg-white text-primary" : "text-white"}`}>
                <t.icon size={16} weight={tab === t.key ? "fill" : "regular"} />{t.label}
              </button>
            ))}
          </div>
        )}
      </Header>

      {isLoading ? (
        <div className="p-8 text-center text-muted-foreground">Memuat lapak...</div>
      ) : !pedagang ? (
        <Onboarding userId={user.id} onDone={() => qc.invalidateQueries({ queryKey: ["my-pedagang"] })} />
      ) : (
        <div className="p-4">
          {tab === "panggilan" && <PanggilanTab pedagang={pedagang} />}
          {tab === "pesanan" && <PesananTab pedagang={pedagang} />}
          {tab === "menu" && <MenuTab pedagang={pedagang} />}
          {tab === "lapak" && <LapakTab pedagang={pedagang} />}
        </div>
      )}
    </div>
  );
}
