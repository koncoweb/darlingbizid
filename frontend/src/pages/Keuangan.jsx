import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BarChart, Bar, XAxis, ResponsiveContainer, Tooltip, CartesianGrid } from "recharts";
import { toast } from "sonner";
import { api, rupiah, rupiahShort } from "@/lib/data";
import { ArrowUp, ArrowDown, Plus, X, Trash, Wallet } from "@phosphor-icons/react";

const CATS_OUT = ["belanja_bahan", "operasional", "sewa", "gaji", "lainnya"];
const CATS_IN = ["penjualan", "lainnya"];
const catLabel = (c) => ({ belanja_bahan: "Belanja Bahan", operasional: "Operasional", sewa: "Sewa", gaji: "Gaji", penjualan: "Penjualan", lainnya: "Lainnya" }[c] || c);

export default function Keuangan() {
  const qc = useQueryClient();
  const [show, setShow] = useState(false);
  const [type, setType] = useState("pengeluaran");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("belanja_bahan");
  const [note, setNote] = useState("");

  const { data: summary = {} } = useQuery({ queryKey: ["finance-summary"], queryFn: async () => (await api.get("/finance/summary")).data });
  const { data: txs = [] } = useQuery({ queryKey: ["transactions"], queryFn: async () => (await api.get("/finance/transactions")).data });

  const save = async () => {
    const amt = parseFloat(amount);
    if (!amt || amt <= 0) return toast.error("Nominal tidak valid");
    await api.post("/finance/transactions", { type, amount: amt, category, note });
    toast.success("Transaksi dicatat");
    setShow(false); setAmount(""); setNote("");
    qc.invalidateQueries();
  };

  const del = async (id) => { if (!window.confirm("Hapus transaksi ini?")) return; await api.delete(`/finance/transactions/${id}`); toast.success("Dihapus"); qc.invalidateQueries(); };

  return (
    <div>
      <header className="px-5 pt-8 pb-4">
        <h1 className="text-2xl font-bold font-display">Keuangan</h1>
        <p className="text-sm text-muted-foreground">Catatan pemasukan & pengeluaran</p>
      </header>

      <div className="px-4">
        <div className="rounded-2xl bg-primary text-white p-5" data-testid="saldo-card">
          <div className="flex items-center gap-2 opacity-90 text-sm"><Wallet size={18} weight="fill" /> Saldo Kas</div>
          <div className="text-3xl font-bold font-display mt-1">{rupiah(summary.saldo || 0)}</div>
          <div className="flex gap-3 mt-4">
            <div className="flex-1 bg-white/15 rounded-xl p-2.5">
              <div className="text-xs opacity-90 flex items-center gap-1"><ArrowUp size={13} weight="bold" /> Masuk</div>
              <div className="font-semibold mt-0.5">{rupiahShort(summary.pemasukan || 0)}</div>
            </div>
            <div className="flex-1 bg-white/15 rounded-xl p-2.5">
              <div className="text-xs opacity-90 flex items-center gap-1"><ArrowDown size={13} weight="bold" /> Keluar</div>
              <div className="font-semibold mt-0.5">{rupiahShort(summary.pengeluaran || 0)}</div>
            </div>
          </div>
        </div>
      </div>

      <div className="px-4 mt-5">
        <h2 className="text-base font-bold font-display mb-2">Arus Kas 7 Hari</h2>
        <div className="bg-white border border-border rounded-2xl p-3 h-48">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={summary.chart || []} barGap={2}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eee" />
              <XAxis dataKey="day" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
              <Tooltip formatter={(v) => rupiah(v)} contentStyle={{ borderRadius: 12, fontSize: 12, border: "1px solid #eee" }} />
              <Bar dataKey="pemasukan" fill="#22C55E" radius={[4, 4, 0, 0]} />
              <Bar dataKey="pengeluaran" fill="#EF4444" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="px-4 mt-5">
        <h2 className="text-base font-bold font-display mb-2">Riwayat Transaksi</h2>
        <div className="space-y-2">
          {txs.map((t) => (
            <div key={t.id} data-testid={`tx-item-${t.id}`} className="bg-white border border-border rounded-2xl p-3 flex items-center gap-3">
              <div className={`h-9 w-9 rounded-full flex items-center justify-center ${t.type === "pemasukan" ? "bg-secondary/15 text-secondary" : "bg-destructive/15 text-destructive"}`}>
                {t.type === "pemasukan" ? <ArrowUp size={16} weight="bold" /> : <ArrowDown size={16} weight="bold" />}
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-sm truncate">{t.note || catLabel(t.category)}</div>
                <div className="text-xs text-muted-foreground">{catLabel(t.category)} · {new Date(t.created_at).toLocaleDateString("id-ID", { day: "2-digit", month: "short" })}</div>
              </div>
              <div className={`font-display font-bold text-sm ${t.type === "pemasukan" ? "text-secondary" : "text-destructive"}`}>
                {t.type === "pemasukan" ? "+" : "-"}{rupiah(t.amount)}
              </div>
              {t.source === "manual" && (
                <button data-testid={`delete-tx-${t.id}`} onClick={() => del(t.id)} className="text-muted-foreground active:scale-90"><Trash size={16} /></button>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="fixed bottom-24 left-1/2 -translate-x-1/2 w-full max-w-md pointer-events-none z-50">
        <button data-testid="add-tx-fab" onClick={() => setShow(true)} className="pointer-events-auto absolute bottom-0 right-4 h-14 w-14 rounded-full bg-primary text-white flex items-center justify-center shadow-lg active:scale-90 transition-transform">
          <Plus size={26} weight="bold" />
        </button>
      </div>

      {show && (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => setShow(false)} />
          <div className="relative w-full max-w-md bg-white rounded-t-3xl p-5 animate-slide-up">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold font-display">Catat Transaksi</h2>
              <button onClick={() => setShow(false)} className="text-muted-foreground"><X size={22} /></button>
            </div>
            <div className="bg-muted rounded-2xl p-1 flex mb-3">
              <button data-testid="tx-type-out" onClick={() => { setType("pengeluaran"); setCategory("belanja_bahan"); }} className={`flex-1 h-10 rounded-xl text-sm font-semibold ${type === "pengeluaran" ? "bg-destructive text-white" : "text-muted-foreground"}`}>Pengeluaran</button>
              <button data-testid="tx-type-in" onClick={() => { setType("pemasukan"); setCategory("lainnya"); }} className={`flex-1 h-10 rounded-xl text-sm font-semibold ${type === "pemasukan" ? "bg-secondary text-white" : "text-muted-foreground"}`}>Pemasukan</button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-sm font-medium">Nominal (Rp)</label>
                <input data-testid="tx-amount-input" type="number" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" className="mt-1 w-full h-12 rounded-xl border border-input bg-muted px-4 text-lg font-semibold focus:border-primary focus:ring-1 focus:ring-primary outline-none" />
              </div>
              <div>
                <label className="text-sm font-medium">Kategori</label>
                <select data-testid="tx-category-select" value={category} onChange={(e) => setCategory(e.target.value)} className="mt-1 w-full h-11 rounded-xl border border-input bg-muted px-3.5 focus:border-primary outline-none">
                  {(type === "pengeluaran" ? CATS_OUT : CATS_IN).map((c) => <option key={c} value={c}>{catLabel(c)}</option>)}
                </select>
              </div>
              <div>
                <label className="text-sm font-medium">Catatan (opsional)</label>
                <input data-testid="tx-note-input" value={note} onChange={(e) => setNote(e.target.value)} className="mt-1 w-full h-11 rounded-xl border border-input bg-muted px-3.5 focus:border-primary focus:ring-1 focus:ring-primary outline-none" />
              </div>
              <button data-testid="save-tx-btn" onClick={save} className="w-full h-12 rounded-2xl bg-primary text-white font-bold active:scale-95 transition-transform">Simpan</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
