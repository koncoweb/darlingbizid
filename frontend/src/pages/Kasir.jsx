import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, rupiah } from "@/lib/data";
import { Plus, Minus, ShoppingCartSimple, ForkKnife, X, CheckCircle } from "@phosphor-icons/react";

export default function Kasir() {
  const qc = useQueryClient();
  const [cart, setCart] = useState({});
  const [sheetOpen, setSheetOpen] = useState(false);
  const [cashReceived, setCashReceived] = useState("");
  const [success, setSuccess] = useState(null);

  const { data: products = [] } = useQuery({
    queryKey: ["products"],
    queryFn: async () => (await api.get("/products")).data,
  });

  const menu = products.filter((p) => p.active !== false);
  const items = Object.values(cart);
  const total = items.reduce((sum, i) => sum + i.price * i.qty, 0);
  const count = items.reduce((sum, i) => sum + i.qty, 0);

  const add = (p) => setCart((c) => ({ ...c, [p.id]: { ...p, qty: (c[p.id]?.qty || 0) + 1 } }));
  const remove = (p) =>
    setCart((c) => {
      const qty = (c[p.id]?.qty || 0) - 1;
      const next = { ...c };
      if (qty <= 0) delete next[p.id];
      else next[p.id] = { ...c[p.id], qty };
      return next;
    });

  const quickCash = [total, Math.ceil(total / 5000) * 5000, Math.ceil(total / 10000) * 10000, Math.ceil(total / 50000) * 50000];
  const uniqueCash = [...new Set(quickCash)].filter((v) => v >= total);

  const checkout = async () => {
    const received = parseFloat(cashReceived) || total;
    if (received < total) {
      toast.error("Uang tunai kurang dari total");
      return;
    }
    try {
      const res = await api.post("/sales", {
        items: items.map((i) => ({ product_id: i.id, name: i.name, price: i.price, qty: i.qty })),
        cash_received: received,
      });
      setSuccess(res.data);
      setCart({});
      setCashReceived("");
      qc.invalidateQueries();
    } catch (e) {
      toast.error("Gagal memproses pembayaran");
    }
  };

  return (
    <div>
      <header className="px-5 pt-8 pb-4">
        <h1 className="text-2xl font-bold font-display">Kasir</h1>
        <p className="text-sm text-muted-foreground">Pilih produk untuk mulai transaksi</p>
      </header>

      <div className="px-4 grid grid-cols-2 gap-3">
        {menu.map((p) => {
          const inCart = cart[p.id]?.qty || 0;
          return (
            <button
              key={p.id}
              data-testid={`pos-product-${p.id}`}
              onClick={() => add(p)}
              className={`text-left bg-white border rounded-2xl overflow-hidden active:scale-95 transition-transform ${
                inCart ? "border-primary ring-2 ring-primary/30" : "border-border"
              }`}
            >
              <div className="h-24 bg-muted relative">
                {p.image_url ? (
                  <img src={p.image_url} alt={p.name} className="h-full w-full object-cover" />
                ) : (
                  <div className="h-full flex items-center justify-center">
                    <ForkKnife size={26} className="text-muted-foreground" />
                  </div>
                )}
                {inCart > 0 && (
                  <div className="absolute top-2 right-2 h-6 min-w-6 px-1.5 rounded-full bg-primary text-white text-xs font-bold flex items-center justify-center">
                    {inCart}
                  </div>
                )}
              </div>
              <div className="p-2.5">
                <div className="font-semibold text-sm leading-tight truncate">{p.name}</div>
                <div className="text-primary font-display font-bold text-sm mt-0.5">{rupiah(p.price)}</div>
              </div>
            </button>
          );
        })}
      </div>

      {count > 0 && (
        <button
          data-testid="open-cart-btn"
          onClick={() => setSheetOpen(true)}
          className="fixed bottom-20 left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-[calc(28rem-2rem)] bg-primary text-white rounded-2xl px-5 py-3.5 flex items-center justify-between shadow-lg z-30 active:scale-95 transition-transform"
        >
          <span className="flex items-center gap-2 font-semibold">
            <span className="bg-white/25 rounded-full h-6 w-6 flex items-center justify-center text-xs">{count}</span>
            Lihat Keranjang
          </span>
          <span className="font-display font-bold">{rupiah(total)}</span>
        </button>
      )}

      {/* Cart bottom sheet */}
      {sheetOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => setSheetOpen(false)} />
          <div className="relative w-full max-w-md bg-white rounded-t-3xl p-5 animate-slide-up max-h-[85vh] overflow-y-auto no-scrollbar">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold font-display">Keranjang</h2>
              <button data-testid="close-cart-btn" onClick={() => setSheetOpen(false)} className="text-muted-foreground">
                <X size={22} />
              </button>
            </div>
            <div className="space-y-3">
              {items.map((i) => (
                <div key={i.id} className="flex items-center gap-3">
                  <div className="flex-1">
                    <div className="font-semibold text-sm">{i.name}</div>
                    <div className="text-xs text-muted-foreground">{rupiah(i.price)}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button data-testid={`cart-minus-${i.id}`} onClick={() => remove(i)} className="h-8 w-8 rounded-full border border-border flex items-center justify-center active:scale-90">
                      <Minus size={14} weight="bold" />
                    </button>
                    <span className="w-6 text-center font-semibold">{i.qty}</span>
                    <button data-testid={`cart-plus-${i.id}`} onClick={() => add(i)} className="h-8 w-8 rounded-full bg-primary text-white flex items-center justify-center active:scale-90">
                      <Plus size={14} weight="bold" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-5 border-t border-border pt-4">
              <div className="flex items-center justify-between mb-3">
                <span className="text-muted-foreground">Total</span>
                <span className="font-display font-bold text-xl">{rupiah(total)}</span>
              </div>
              <label className="text-sm font-medium">Uang Tunai Diterima</label>
              <input
                data-testid="cash-received-input"
                type="number"
                inputMode="numeric"
                value={cashReceived}
                onChange={(e) => setCashReceived(e.target.value)}
                placeholder={`${total}`}
                className="mt-1 w-full h-12 rounded-xl border border-input bg-muted px-4 text-lg font-semibold focus:border-primary focus:ring-1 focus:ring-primary outline-none"
              />
              <div className="flex gap-2 mt-2 flex-wrap">
                {uniqueCash.map((v) => (
                  <button
                    key={v}
                    onClick={() => setCashReceived(String(v))}
                    className="px-3 py-1.5 rounded-full bg-accent text-accent-foreground text-xs font-semibold active:scale-95"
                  >
                    {v === total ? "Uang Pas" : rupiah(v)}
                  </button>
                ))}
              </div>
              {parseFloat(cashReceived) > total && (
                <div className="flex items-center justify-between mt-3 text-secondary font-semibold">
                  <span>Kembalian</span>
                  <span>{rupiah(parseFloat(cashReceived) - total)}</span>
                </div>
              )}
              <button
                data-testid="checkout-btn"
                onClick={() => { checkout(); setSheetOpen(false); }}
                className="mt-4 w-full h-13 min-h-[52px] rounded-2xl bg-primary text-white font-bold text-lg active:scale-95 transition-transform"
              >
                Bayar Tunai
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Success modal */}
      {success && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
          <div className="absolute inset-0 bg-black/50" onClick={() => setSuccess(null)} />
          <div className="relative w-full max-w-sm bg-white rounded-3xl p-6 text-center animate-fade-in" data-testid="payment-success">
            <CheckCircle size={64} weight="fill" className="text-secondary mx-auto" />
            <h2 className="text-xl font-bold font-display mt-3">Pembayaran Berhasil</h2>
            <div className="mt-4 bg-muted rounded-2xl p-4 text-left space-y-1.5">
              <div className="flex justify-between text-sm"><span className="text-muted-foreground">Total</span><span className="font-semibold">{rupiah(success.total)}</span></div>
              <div className="flex justify-between text-sm"><span className="text-muted-foreground">Tunai</span><span className="font-semibold">{rupiah(success.cash_received)}</span></div>
              <div className="flex justify-between text-sm"><span className="text-muted-foreground">Kembalian</span><span className="font-bold text-secondary">{rupiah(success.change)}</span></div>
            </div>
            <button
              data-testid="close-success-btn"
              onClick={() => setSuccess(null)}
              className="mt-5 w-full h-12 rounded-2xl bg-primary text-white font-bold active:scale-95 transition-transform"
            >
              Selesai
            </button>
          </div>
        </div>
      )}

      {menu.length === 0 && (
        <div className="text-center text-sm text-muted-foreground py-16">
          <ShoppingCartSimple size={40} className="mx-auto mb-2 opacity-40" />
          Belum ada produk untuk dijual.
        </div>
      )}
    </div>
  );
}
