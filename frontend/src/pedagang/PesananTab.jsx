import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { User, Package, Receipt } from "@phosphor-icons/react";
import { rupiah } from "@/lib/data";
import { insforge } from "@/lib/insforge";
import { PESANAN, btnClass } from "@/pedagang/statuses";

export const PesananTab = ({ pedagang }) => {
  const qc = useQueryClient();
  const { data: list = [], isLoading } = useQuery({
    queryKey: ["pesanan-masuk", pedagang.id],
    queryFn: async () =>
      (await insforge.database
        .from("pesanan_darmaji")
        .select("id, status, total_harga, catatan, created_at, pembeli:pembeli_id(nama), lokasi:lokasi_id(nama, institusi), items:item_pesanan(qty, harga_satuan, menu:menu_id(nama))")
        .eq("pedagang_id", pedagang.id)
        .order("created_at", { ascending: false })
        .limit(50)).data || [],
    refetchInterval: 5000,
  });

  const setStatus = async (id, status) => {
    const { error } = await insforge.database.from("pesanan_darmaji").update({ status }).eq("id", id).select();
    if (error) return toast.error(error.message);
    toast.success("Pesanan diperbarui");
    qc.invalidateQueries({ queryKey: ["pesanan-masuk", pedagang.id] });
  };

  return (
    <div className="space-y-3" data-testid="pesanan-list">
      {isLoading && <div className="text-center text-sm text-muted-foreground py-8">Memuat pesanan...</div>}
      {!isLoading && list.length === 0 && (
        <div className="text-center text-sm text-muted-foreground py-12">
          <Receipt size={40} className="mx-auto mb-2 opacity-40" /> Belum ada pesanan patungan.
        </div>
      )}
      {list.map((o) => {
        const st = PESANAN[o.status] || { label: o.status, color: "bg-gray-100 text-gray-600", actions: [] };
        return (
          <div key={o.id} data-testid={`pesanan-${o.id}`} className="bg-white border border-border rounded-2xl p-4">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-semibold"><User size={16} weight="fill" className="text-primary" />{o.pembeli?.nama || "Pembeli"}</span>
              <span className={`text-xs font-semibold rounded-full px-2.5 py-1 ${st.color}`}>{st.label}</span>
            </div>
            {o.lokasi && <div className="text-xs text-muted-foreground mt-0.5">📍 {o.lokasi.institusi || o.lokasi.nama}</div>}
            {o.catatan && <p className="text-sm mt-1.5">{o.catatan}</p>}
            {o.items?.length > 0 && (
              <div className="mt-2 bg-muted rounded-xl p-2.5 space-y-1">
                {o.items.map((it, i) => (
                  <div key={i} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1"><Package size={12} />{it.menu?.nama || "Item"} × {it.qty}</span>
                    <span className="font-medium">{rupiah((it.harga_satuan || 0) * it.qty)}</span>
                  </div>
                ))}
              </div>
            )}
            <div className="flex items-center justify-between mt-2.5">
              <span className="text-xs text-muted-foreground">{new Date(o.created_at).toLocaleString("id-ID", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
              <span className="font-display font-bold text-primary">{rupiah(o.total_harga)}</span>
            </div>
            {st.actions.length > 0 && (
              <div className="flex gap-2 mt-3">
                {st.actions.map(([to, label, variant]) => (
                  <button key={to} data-testid={`pesanan-${o.id}-${to}`} onClick={() => setStatus(o.id, to)}
                    className={`flex-1 h-10 rounded-xl font-semibold text-sm active:scale-95 transition-transform ${btnClass(variant)}`}>{label}</button>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
