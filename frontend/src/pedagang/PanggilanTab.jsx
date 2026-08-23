import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { MapPin, User, ChatCircleText, Truck } from "@phosphor-icons/react";
import { insforge } from "@/lib/insforge";
import { PANGGILAN, btnClass } from "@/pedagang/statuses";

export const PanggilanTab = ({ pedagang }) => {
  const qc = useQueryClient();
  const { data: list = [], isLoading } = useQuery({
    queryKey: ["panggilan-masuk", pedagang.id],
    queryFn: async () =>
      (await insforge.database
        .from("panggilan")
        .select("id, status, catatan, lat_pembeli, lng_pembeli, created_at, pembeli:pembeli_id(nama)")
        .eq("pedagang_id", pedagang.id)
        .order("created_at", { ascending: false })
        .limit(50)).data || [],
    refetchInterval: 5000,
  });

  const setStatus = async (id, status) => {
    const { error } = await insforge.database.from("panggilan").update({ status }).eq("id", id).select();
    if (error) return toast.error(error.message);
    toast.success("Status diperbarui");
    qc.invalidateQueries({ queryKey: ["panggilan-masuk", pedagang.id] });
  };

  const active = list.filter((p) => ["menunggu", "diterima", "menuju"].includes(p.status));

  return (
    <div className="space-y-3" data-testid="panggilan-list">
      {isLoading && <div className="text-center text-sm text-muted-foreground py-8">Memuat panggilan...</div>}
      {!isLoading && list.length === 0 && (
        <div className="text-center text-sm text-muted-foreground py-12">
          <Truck size={40} className="mx-auto mb-2 opacity-40" /> Belum ada panggilan masuk.
        </div>
      )}
      {list.map((p) => {
        const st = PANGGILAN[p.status] || { label: p.status, color: "bg-gray-100 text-gray-600", actions: [] };
        return (
          <div key={p.id} data-testid={`panggilan-${p.id}`} className="bg-white border border-border rounded-2xl p-4">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-semibold"><User size={16} weight="fill" className="text-primary" />{p.pembeli?.nama || "Pembeli"}</span>
              <span className={`text-xs font-semibold rounded-full px-2.5 py-1 ${st.color}`}>{st.label}</span>
            </div>
            {p.catatan && <p className="text-sm text-muted-foreground mt-1.5 flex items-start gap-1.5"><ChatCircleText size={15} className="mt-0.5 flex-shrink-0" />{p.catatan}</p>}
            <div className="text-xs text-muted-foreground mt-1.5 flex items-center gap-3">
              <span className="flex items-center gap-1"><MapPin size={13} />{p.lat_pembeli?.toFixed(4)}, {p.lng_pembeli?.toFixed(4)}</span>
              <span>{new Date(p.created_at).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}</span>
            </div>
            {st.actions.length > 0 && (
              <div className="flex gap-2 mt-3">
                {st.actions.map(([to, label, variant]) => (
                  <button key={to} data-testid={`panggilan-${p.id}-${to}`} onClick={() => setStatus(p.id, to)}
                    className={`flex-1 h-10 rounded-xl font-semibold text-sm active:scale-95 transition-transform ${btnClass(variant)}`}>{label}</button>
                ))}
              </div>
            )}
          </div>
        );
      })}
      {list.length > 0 && active.length === 0 && <p className="text-center text-xs text-muted-foreground pt-1">Tidak ada panggilan aktif.</p>}
    </div>
  );
};
