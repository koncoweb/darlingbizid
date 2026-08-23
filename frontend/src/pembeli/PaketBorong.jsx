import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, Storefront, Star, Clock, Users, Plus, Minus, X, ForkKnife, GraduationCap } from "@phosphor-icons/react";
import { rupiah } from "@/lib/data";
import { insforge } from "@/lib/insforge";
import { useAuth } from "@/context/AuthContext";
import { AuthSheet } from "@/pembeli/AuthSheet";

const TIPE_LABEL = { sekolah: "Sekolah", madrasah: "Madrasah", kampus: "Kampus", warung: "Warung", pesantren: "Pesantren" };

function JoinSheet({ paket, user, onClose, onJoined }) {
  const sisa = Math.max(0, paket.total_porsi - paket.terambil);
  const [qty, setQty] = useState(1);
  const [catatan, setCatatan] = useState("");
  const [loading, setLoading] = useState(false);
  const total = qty * paket.harga_per_porsi;

  const confirm = async () => {
    setLoading(true);
    try {
      const { data: comp } = await insforge.database
        .from("paket_borong_menu").select("menu_id, qty, menu:menu_id(harga)").eq("paket_id", paket.id).limit(50);
      const { data: order, error: oe } = await insforge.database.from("pesanan_darmaji")
        .insert([{ pembeli_id: user.id, lokasi_id: paket.lokasi_id, pedagang_id: paket.pedagang_id, total_harga: total, status: "pending", catatan: `Ikut Paket Borong: ${paket.judul} x${qty}${catatan ? " — " + catatan : ""}` }])
        .select();
      if (oe) throw oe;
      if (order?.[0] && comp?.length) {
        const items = comp.map((m) => ({ pesanan_id: order[0].id, menu_id: m.menu_id, qty: (m.qty || 1) * qty, harga_satuan: m.menu?.harga || 0 }));
        await insforge.database.from("item_pesanan").insert(items).select();
      }
      toast.success("Berhasil ikut patungan! Menunggu konfirmasi pedagang.");
      onJoined(paket.id, qty);
      onClose();
    } catch (e) {
      toast.error(e?.message || "Gagal ikut patungan");
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative w-full max-w-md bg-white rounded-t-3xl p-5 animate-slide-up" data-testid="join-sheet">
        <div className="flex items-center justify-between mb-1">
          <h2 className="text-lg font-bold font-display">Ikut Patungan</h2>
          <button data-testid="close-join" onClick={onClose} className="text-muted-foreground"><X size={22} /></button>
        </div>
        <p className="text-sm text-muted-foreground">{paket.emoji} {paket.judul}</p>

        <div className="mt-4 flex items-center justify-between">
          <span className="text-sm font-medium">Jumlah porsi</span>
          <div className="flex items-center gap-3">
            <button data-testid="qty-minus" onClick={() => setQty((q) => Math.max(1, q - 1))} className="h-9 w-9 rounded-full border border-border flex items-center justify-center active:scale-90"><Minus size={15} weight="bold" /></button>
            <span className="w-8 text-center font-bold text-lg" data-testid="qty-value">{qty}</span>
            <button data-testid="qty-plus" onClick={() => setQty((q) => Math.min(sisa, q + 1))} className="h-9 w-9 rounded-full bg-primary text-white flex items-center justify-center active:scale-90"><Plus size={15} weight="bold" /></button>
          </div>
        </div>
        <p className="text-xs text-muted-foreground mt-1">{sisa} porsi tersisa · {rupiah(paket.harga_per_porsi)}/porsi</p>

        <input data-testid="join-note" value={catatan} onChange={(e) => setCatatan(e.target.value)} placeholder="Catatan (opsional)" className="mt-3 w-full h-11 rounded-xl border border-input bg-muted px-3.5 outline-none focus:border-primary" />

        <div className="mt-4 flex items-center justify-between border-t border-border pt-4">
          <span className="text-muted-foreground">Total</span>
          <span className="font-display font-bold text-xl text-primary" data-testid="join-total">{rupiah(total)}</span>
        </div>
        <button data-testid="confirm-join" onClick={confirm} disabled={loading || sisa <= 0} className="mt-4 w-full h-13 min-h-[52px] rounded-2xl bg-primary text-white font-bold active:scale-95 transition-transform disabled:opacity-60">
          {loading ? "Memproses..." : "Konfirmasi Patungan"}
        </button>
      </div>
    </div>
  );
}

function PaketCard({ paket, onJoin, extra = 0 }) {
  const terambil = Math.min(paket.total_porsi, paket.terambil + extra);
  const pct = Math.min(100, Math.round((terambil / paket.total_porsi) * 100));
  const sisa = Math.max(0, paket.total_porsi - terambil);
  const full = sisa <= 0;
  const [c1, c2] = paket.gradient?.length >= 2 ? paket.gradient : ["#FF9F43", "#FF5252"];

  return (
    <div className="rounded-2xl overflow-hidden border border-border bg-white" data-testid={`paket-card-${paket.id}`}>
      <div className="p-4 text-white relative" style={{ background: `linear-gradient(135deg, ${c1}, ${c2})` }}>
        <div className="text-3xl">{paket.emoji}</div>
        <div className="font-bold font-display text-lg leading-tight mt-1">{paket.judul}</div>
        <div className="mt-1 inline-flex items-center gap-1 text-xs bg-white/25 rounded-full px-2 py-0.5">
          <Clock size={12} weight="fill" /> {paket.batas_waktu}
        </div>
      </div>
      <div className="p-4">
        <div className="flex items-center justify-between text-sm">
          <span className="flex items-center gap-1.5 text-muted-foreground"><Storefront size={15} /> {paket.pedagang?.nama_lapak}</span>
          <span className="flex items-center gap-1 text-amber-500 font-semibold"><Star size={13} weight="fill" />{Number(paket.pedagang?.rating || 0).toFixed(1)}</span>
        </div>
        {paket.catatan && <p className="text-xs text-muted-foreground mt-2 line-clamp-2">{paket.catatan}</p>}

        <div className="mt-3">
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="flex items-center gap-1 text-muted-foreground"><Users size={13} weight="fill" /> {terambil}/{paket.total_porsi} porsi</span>
            <span className={`font-semibold ${full ? "text-destructive" : "text-secondary"}`}>{full ? "Penuh" : `${sisa} tersisa`}</span>
          </div>
          <div className="h-2 rounded-full bg-muted overflow-hidden">
            <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: `linear-gradient(90deg, ${c1}, ${c2})` }} />
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between">
          <div>
            <div className="text-[11px] text-muted-foreground">Harga/porsi</div>
            <div className="font-display font-bold text-primary">{rupiah(paket.harga_per_porsi)}</div>
          </div>
          <button data-testid={`join-btn-${paket.id}`} onClick={() => onJoin(paket)} disabled={full}
            className="h-11 px-5 rounded-2xl bg-primary text-white font-bold active:scale-95 transition-transform disabled:opacity-50">
            {full ? "Penuh" : "Ikut Patungan"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function PaketBorong() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [lokasiFilter, setLokasiFilter] = useState("semua");
  const [joinPaket, setJoinPaket] = useState(null);
  const [showAuth, setShowAuth] = useState(false);
  const [joined, setJoined] = useState({}); // optimistic terambil overrides

  const { data: paket = [], isLoading } = useQuery({
    queryKey: ["paket-borong"],
    queryFn: async () => {
      const { data, error } = await insforge.database.from("paket_borong_gerobak")
        .select("id, judul, emoji, gradient, total_porsi, terambil, harga_per_porsi, batas_waktu, catatan, lokasi_id, pedagang_id, lokasi:lokasi_id(id, nama, institusi, tipe, alamat), pedagang:pedagang_id(nama_lapak, rating)")
        .limit(100);
      if (error) throw error;
      return data || [];
    },
  });

  const lokasiList = useMemo(() => {
    const map = {};
    paket.forEach((p) => { if (p.lokasi) map[p.lokasi.id] = p.lokasi; });
    return Object.values(map);
  }, [paket]);

  const groups = useMemo(() => {
    const filtered = paket.filter((p) => lokasiFilter === "semua" || p.lokasi_id === lokasiFilter);
    const g = {};
    filtered.forEach((p) => {
      const k = p.lokasi_id;
      if (!g[k]) g[k] = { lokasi: p.lokasi, items: [] };
      g[k].items.push(p);
    });
    return Object.values(g);
  }, [paket, lokasiFilter]);

  const handleJoin = (p) => {
    if (!user) { setShowAuth(true); return; }
    setJoinPaket(p);
  };

  return (
    <div className="relative min-h-screen w-full max-w-md mx-auto bg-background pb-8">
      <header className="sticky top-0 z-20 bg-primary text-white px-4 pt-6 pb-4 rounded-b-3xl">
        <div className="flex items-center gap-3">
          <button data-testid="borong-back-btn" onClick={() => navigate("/pembeli")} className="h-10 w-10 rounded-full bg-white/20 flex items-center justify-center active:scale-90 transition-transform">
            <ArrowLeft size={20} weight="bold" />
          </button>
          <div>
            <h1 className="text-xl font-bold font-display">Paket Borong 🍱</h1>
            <p className="text-xs text-white/90">Patungan borong makanan per sekolah & kampus</p>
          </div>
        </div>
        <div className="flex gap-2 mt-3 overflow-x-auto no-scrollbar">
          <button data-testid="lokasi-filter-semua" onClick={() => setLokasiFilter("semua")}
            className={`whitespace-nowrap rounded-full px-3.5 h-8 text-xs font-semibold ${lokasiFilter === "semua" ? "bg-white text-primary" : "bg-white/20 text-white"}`}>Semua Lokasi</button>
          {lokasiList.map((l) => (
            <button key={l.id} data-testid={`lokasi-filter-${l.id}`} onClick={() => setLokasiFilter(l.id)}
              className={`whitespace-nowrap rounded-full px-3.5 h-8 text-xs font-semibold ${lokasiFilter === l.id ? "bg-white text-primary" : "bg-white/20 text-white"}`}>{l.institusi || l.nama}</button>
          ))}
        </div>
      </header>

      <div className="px-4 mt-4 space-y-6" data-testid="borong-list">
        {isLoading && <div className="text-center text-sm text-muted-foreground py-10">Memuat paket borong...</div>}
        {!isLoading && groups.length === 0 && (
          <div className="text-center text-sm text-muted-foreground py-16">
            <ForkKnife size={40} className="mx-auto mb-2 opacity-40" /> Belum ada paket borong.
          </div>
        )}
        {groups.map((grp) => (
          <section key={grp.lokasi.id}>
            <div className="flex items-start gap-2 mb-2.5">
              <div className="h-9 w-9 rounded-xl bg-accent flex items-center justify-center flex-shrink-0">
                <GraduationCap size={18} weight="fill" className="text-primary" />
              </div>
              <div>
                <div className="font-bold font-display leading-tight">{grp.lokasi.institusi || grp.lokasi.nama}</div>
                <div className="text-xs text-muted-foreground">
                  <span className="capitalize bg-muted rounded-full px-2 py-0.5 mr-1">{TIPE_LABEL[grp.lokasi.tipe] || grp.lokasi.tipe}</span>
                  {grp.lokasi.alamat}
                </div>
              </div>
            </div>
            <div className="space-y-3">
              {grp.items.map((p) => (
                <PaketCard key={p.id} paket={p} extra={joined[p.id] || 0} onJoin={handleJoin} />
              ))}
            </div>
          </section>
        ))}
      </div>

      {joinPaket && (
        <JoinSheet paket={joinPaket} user={user} onClose={() => setJoinPaket(null)}
          onJoined={(id, qty) => setJoined((j) => ({ ...j, [id]: (j[id] || 0) + qty }))} />
      )}
      {showAuth && <AuthSheet onClose={() => setShowAuth(false)} />}
    </div>
  );
}
