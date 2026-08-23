import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Minus, ShoppingCartSimple, ForkKnife, X, CheckCircle } from "@phosphor-icons/react";
import { rupiah } from "@/lib/data";
import { insforge } from "@/lib/insforge";

export const KasirTab = ({ pedagang, userId }) => {
  const qc = useQueryClient();
  const [cart, setCart] = useState({});
  const [sheet, setSheet] = useState(false);
  const [success, setSuccess] = useState(null);

  const { data: menu = [] } = useQuery({
    queryKey: ["kasir-menu", pedagang.id],
    queryFn: async () => (await insforge.database.from("menu").select("id, nama, harga, foto_url, tersedia").eq("pedagang_id", pedagang.id).limit(100)).data || [],
  });
  const { data: lokasiId } = useQuery({
    queryKey: ["default-lokasi", pedagang.id],
    queryFn: async () => {
      const { data: link } = await insforge.database.from("pedagang_lokasi_darmaji").select("lokasi_id").eq("pedagang_id", pedagang.id).limit(1);
      if (link?.[0]) return link[0].lokasi_id;
      const { data: any } = await insforge.database.from("lokasi_darmaji").select("id").limit(1);
      return any?.[0]?.id || null;
    },
  });

  const available = menu.filter((m) => m.tersedia !== false);
  const items = Object.values(cart);
  const total = items.reduce((s, i) => s + i.harga * i.qty, 0);
  const count = items.reduce((s, i) => s + i.qty, 0);
  const add = (m) => setCart((c) => ({ ...c, [m.id]: { ...m, qty: (c[m.id]?.qty || 0) + 1 } }));
  const remove = (m) => setCart((c) => { const q = (c[m.id]?.qty || 0) - 1; const n = { ...c }; if (q <= 0) delete n[m.id]; else n[m.id] = { ...c[m.id], qty: q }; return n; });

  const checkout = async () => {
    if (!lokasiId) return toast.error("Belum ada lokasi untuk mencatat penjualan");
    try {
      const { data: ord, error } = await insforge.database.from("pesanan_darmaji")
        .insert([{ pembeli_id: userId, lokasi_id: lokasiId, pedagang_id: pedagang.id, total_harga: total, status: "selesai", catatan: "Penjualan Kasir (POS)" }]).select();
      if (error) throw error;
      const its = items.map((i) => ({ pesanan_id: ord[0].id, menu_id: i.id, qty: i.qty, harga_satuan: i.harga }));
      await insforge.database.from("item_pesanan").insert(its).select();
      setSuccess({ total });
      setCart({}); setSheet(false);
      qc.invalidateQueries({ queryKey: ["laporan", pedagang.id] });
    } catch (e) { toast.error(e?.message || "Gagal memproses"); }
  };

  return (
    <div data-testid="kasir-tab">
      <p className="text-sm text-muted-foreground mb-3">Pilih menu untuk transaksi tunai. Tersimpan ke InsForge.</p>
      <div className="grid grid-cols-2 gap-3">
        {available.map((m) => {
          const inCart = cart[m.id]?.qty || 0;
          return (
            <button key={m.id} data-testid={`kasir-menu-${m.id}`} onClick={() => add(m)} className={`text-left bg-white border rounded-2xl overflow-hidden active:scale-95 transition-transform ${inCart ? "border-primary ring-2 ring-primary/30" : "border-border"}`}>
              <div className="h-20 bg-muted relative">
                {m.foto_url ? <img src={m.foto_url} alt={m.nama} className="h-full w-full object-cover" /> : <div className="h-full flex items-center justify-center"><ForkKnife size={24} className="text-muted-foreground" /></div>}
                {inCart > 0 && <div className="absolute top-2 right-2 h-6 min-w-6 px-1.5 rounded-full bg-primary text-white text-xs font-bold flex items-center justify-center">{inCart}</div>}
              </div>
              <div className="p-2.5"><div className="font-semibold text-sm truncate">{m.nama}</div><div className="text-primary font-bold text-sm">{rupiah(m.harga)}</div></div>
            </button>
          );
        })}
      </div>
      {available.length === 0 && <div className="text-center text-sm text-muted-foreground py-12"><ShoppingCartSimple size={40} className="mx-auto mb-2 opacity-40" />Belum ada menu. Tambah di tab Lapak.</div>}

      {count > 0 && (
        <button data-testid="kasir-open-cart" onClick={() => setSheet(true)} className="fixed bottom-20 left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-[calc(28rem-2rem)] bg-primary text-white rounded-2xl px-5 py-3.5 flex items-center justify-between shadow-lg z-40 active:scale-95 transition-transform">
          <span className="flex items-center gap-2 font-semibold"><span className="bg-white/25 rounded-full h-6 w-6 flex items-center justify-center text-xs">{count}</span> Keranjang</span>
          <span className="font-bold">{rupiah(total)}</span>
        </button>
      )}

      {sheet && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => setSheet(false)} />
          <div className="relative w-full max-w-md bg-white rounded-t-3xl p-5 animate-slide-up max-h-[85vh] overflow-y-auto no-scrollbar">
            <div className="flex items-center justify-between mb-4"><h2 className="text-lg font-bold font-display">Keranjang</h2><button onClick={() => setSheet(false)} className="text-muted-foreground"><X size={22} /></button></div>
            <div className="space-y-3">
              {items.map((i) => (
                <div key={i.id} className="flex items-center gap-3">
                  <div className="flex-1"><div className="font-semibold text-sm">{i.nama}</div><div className="text-xs text-muted-foreground">{rupiah(i.harga)}</div></div>
                  <button data-testid={`kasir-minus-${i.id}`} onClick={() => remove(i)} className="h-8 w-8 rounded-full border border-border flex items-center justify-center active:scale-90"><Minus size={14} weight="bold" /></button>
                  <span className="w-6 text-center font-semibold">{i.qty}</span>
                  <button data-testid={`kasir-plus-${i.id}`} onClick={() => add(i)} className="h-8 w-8 rounded-full bg-primary text-white flex items-center justify-center active:scale-90"><Plus size={14} weight="bold" /></button>
                </div>
              ))}
            </div>
            <div className="mt-5 border-t border-border pt-4 flex items-center justify-between mb-3"><span className="text-muted-foreground">Total</span><span className="font-bold text-xl">{rupiah(total)}</span></div>
            <button data-testid="kasir-checkout" onClick={checkout} className="w-full h-13 min-h-[52px] rounded-2xl bg-primary text-white font-bold active:scale-95 transition-transform">Bayar Tunai</button>
          </div>
        </div>
      )}

      {success && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-6">
          <div className="absolute inset-0 bg-black/50" onClick={() => setSuccess(null)} />
          <div className="relative w-full max-w-sm bg-white rounded-3xl p-6 text-center animate-fade-in" data-testid="kasir-success">
            <CheckCircle size={64} weight="fill" className="text-secondary mx-auto" />
            <h2 className="text-xl font-bold font-display mt-3">Pembayaran Berhasil</h2>
            <div className="mt-2 text-muted-foreground">Total {rupiah(success.total)}</div>
            <button onClick={() => setSuccess(null)} className="mt-5 w-full h-12 rounded-2xl bg-primary text-white font-bold active:scale-95 transition-transform">Selesai</button>
          </div>
        </div>
      )}
    </div>
  );
};
