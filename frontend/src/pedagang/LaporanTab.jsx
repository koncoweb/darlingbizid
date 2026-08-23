import { useQuery } from "@tanstack/react-query";
import { BarChart, Bar, XAxis, ResponsiveContainer, Tooltip, CartesianGrid } from "recharts";
import { TrendUp, Receipt, ChartLineUp } from "@phosphor-icons/react";
import { rupiah, rupiahShort } from "@/lib/data";
import { insforge } from "@/lib/insforge";

export const LaporanTab = ({ pedagang }) => {
  const { data: sales = [] } = useQuery({
    queryKey: ["laporan", pedagang.id],
    queryFn: async () =>
      (await insforge.database.from("pesanan_darmaji")
        .select("id, total_harga, status, catatan, created_at")
        .eq("pedagang_id", pedagang.id).neq("status", "ditolak")
        .order("created_at", { ascending: false }).limit(200)).data || [],
    refetchInterval: 8000,
  });

  const today = new Date().toISOString().slice(0, 10);
  const omzet = sales.reduce((s, x) => s + (x.total_harga || 0), 0);
  const todaySales = sales.filter((s) => (s.created_at || "").slice(0, 10) === today);
  const omzetToday = todaySales.reduce((s, x) => s + (x.total_harga || 0), 0);

  const chart = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const sum = sales.filter((s) => (s.created_at || "").slice(0, 10) === key).reduce((a, x) => a + (x.total_harga || 0), 0);
    chart.push({ day: `${d.getDate()}/${d.getMonth() + 1}`, omzet: sum });
  }

  return (
    <div data-testid="laporan-tab">
      <div className="rounded-2xl bg-primary text-white p-5">
        <div className="flex items-center gap-2 opacity-90 text-sm"><TrendUp size={18} weight="fill" /> Total Omzet</div>
        <div className="text-3xl font-bold font-display mt-1" data-testid="omzet-total">{rupiah(omzet)}</div>
        <div className="flex gap-3 mt-4">
          <div className="flex-1 bg-white/15 rounded-xl p-2.5"><div className="text-xs opacity-90">Omzet Hari Ini</div><div className="font-semibold mt-0.5">{rupiahShort(omzetToday)}</div></div>
          <div className="flex-1 bg-white/15 rounded-xl p-2.5"><div className="text-xs opacity-90">Transaksi</div><div className="font-semibold mt-0.5">{sales.length}x</div></div>
        </div>
      </div>

      <h2 className="text-base font-bold font-display mt-5 mb-2">Omzet 7 Hari</h2>
      <div className="bg-white border border-border rounded-2xl p-3 h-48">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chart}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eee" />
            <XAxis dataKey="day" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
            <Tooltip formatter={(v) => rupiah(v)} contentStyle={{ borderRadius: 12, fontSize: 12, border: "1px solid #eee" }} />
            <Bar dataKey="omzet" fill="#FF6B00" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <h2 className="text-base font-bold font-display mt-5 mb-2">Transaksi Terakhir</h2>
      <div className="space-y-2">
        {sales.slice(0, 20).map((s) => (
          <div key={s.id} data-testid={`laporan-row-${s.id}`} className="bg-white border border-border rounded-2xl p-3 flex items-center gap-3">
            <div className="h-9 w-9 rounded-full bg-secondary/15 text-secondary flex items-center justify-center"><Receipt size={16} weight="bold" /></div>
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-sm truncate">{s.catatan || "Penjualan"}</div>
              <div className="text-xs text-muted-foreground">{new Date(s.created_at).toLocaleString("id-ID", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })} · {s.status}</div>
            </div>
            <div className="font-display font-bold text-secondary">{rupiah(s.total_harga)}</div>
          </div>
        ))}
        {sales.length === 0 && <div className="text-center text-sm text-muted-foreground py-8"><ChartLineUp size={36} className="mx-auto mb-2 opacity-40" />Belum ada penjualan.</div>}
      </div>
    </div>
  );
};
