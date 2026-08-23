import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { api, rupiah, rupiahShort } from "@/lib/data";
import {
  TrendUp, Wallet, Receipt, Warning, ForkKnife, ArrowRight, Package, MapPinLine,
} from "@phosphor-icons/react";

const StatCard = ({ label, value, icon: Icon, tone = "default", full, tid }) => {
  const tones = {
    primary: "bg-primary text-white border-primary",
    default: "bg-white text-foreground border-border",
    green: "bg-secondary text-white border-secondary",
  };
  return (
    <div
      data-testid={tid}
      className={`rounded-2xl border p-4 ${tones[tone]} ${full ? "col-span-2" : ""}`}
    >
      <div className="flex items-center justify-between">
        <span className={`text-sm font-medium ${tone === "default" ? "text-muted-foreground" : "opacity-90"}`}>
          {label}
        </span>
        <Icon size={20} weight="bold" className={tone === "default" ? "text-primary" : "opacity-90"} />
      </div>
      <div className={`mt-2 font-display font-bold ${full ? "text-3xl" : "text-xl"}`}>{value}</div>
    </div>
  );
};

export default function Beranda() {
  const navigate = useNavigate();
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard"],
    queryFn: async () => (await api.get("/dashboard/summary")).data,
    refetchInterval: 5000,
  });

  const d = data || {};
  const profile = d.profile || {};
  const products = (d.products || []).filter((p) => p.active !== false);

  return (
    <div>
      <header className="bg-primary text-white px-5 pt-8 pb-6 rounded-b-[2rem]">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm opacity-90">Halo, selamat datang 👋</p>
            <h1 className="text-2xl font-bold font-display mt-0.5" data-testid="dashboard-business-name">
              {profile.business_name || "Warung Saya"}
            </h1>
            <div className="mt-1 inline-flex items-center gap-1.5 text-xs bg-white/20 rounded-full px-2.5 py-1">
              <ForkKnife size={13} weight="fill" />
              {profile.vendor_type === "menetap" ? "Warung Menetap" : "Pedagang Keliling"}
            </div>
          </div>
          <button
            data-testid="mode-pembeli-btn"
            onClick={() => navigate("/pembeli")}
            className="flex items-center gap-1.5 bg-white text-primary rounded-full px-3.5 h-9 text-sm font-semibold shadow-sm active:scale-95 transition-transform"
          >
            <MapPinLine size={16} weight="fill" /> Cari Pedagang
          </button>
        </div>
      </header>

      <div className="px-4 mt-4 grid grid-cols-2 gap-3">
        <StatCard
          full
          tone="primary"
          label="Penjualan Hari Ini"
          value={rupiah(d.sales_today || 0)}
          icon={TrendUp}
          tid="stat-sales-today"
        />
        <StatCard label="Saldo Kas" value={rupiahShort(d.saldo || 0)} icon={Wallet} tid="stat-saldo" />
        <StatCard label="Transaksi" value={`${d.sales_count_today || 0}x`} icon={Receipt} tid="stat-tx-count" />
      </div>

      {d.low_stock_count > 0 && (
        <div className="px-4 mt-4" data-testid="low-stock-alert">
          <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-4">
            <div className="flex items-center gap-2 text-destructive font-semibold">
              <Warning size={20} weight="fill" />
              Stok Menipis ({d.low_stock_count})
            </div>
            <div className="mt-3 space-y-2">
              {d.low_stock.map((s) => (
                <div key={s.id} className="flex items-center justify-between text-sm">
                  <span className="text-foreground">{s.name}</span>
                  <span className="font-semibold text-destructive">
                    {s.stock} {s.unit}
                  </span>
                </div>
              ))}
            </div>
            <button
              data-testid="goto-stok-btn"
              onClick={() => navigate("/stok")}
              className="mt-3 text-sm font-semibold text-primary flex items-center gap-1 active:scale-95 transition-transform"
            >
              Kelola Stok <ArrowRight size={15} weight="bold" />
            </button>
          </div>
        </div>
      )}

      <div className="px-4 mt-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-bold font-display">Estimasi Produksi</h2>
          <span className="text-xs text-muted-foreground">dari stok bahan</span>
        </div>
        <div className="space-y-2.5">
          {products.map((p) => (
            <div
              key={p.id}
              data-testid={`estimation-${p.id}`}
              className="flex items-center gap-3 bg-white border border-border rounded-2xl p-3"
            >
              <div className="h-12 w-12 rounded-xl bg-muted overflow-hidden flex-shrink-0">
                {p.image_url ? (
                  <img src={p.image_url} alt={p.name} className="h-full w-full object-cover" />
                ) : (
                  <div className="h-full w-full flex items-center justify-center">
                    <ForkKnife size={20} className="text-muted-foreground" />
                  </div>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-semibold truncate">{p.name}</div>
                <div className="text-xs text-muted-foreground">{rupiah(p.price)}</div>
              </div>
              <div className="text-right">
                <div
                  className={`font-display font-bold text-lg ${
                    p.estimation === 0 ? "text-destructive" : "text-secondary"
                  }`}
                >
                  {p.estimation}
                </div>
                <div className="text-[10px] text-muted-foreground -mt-0.5">porsi</div>
              </div>
            </div>
          ))}
          {!isLoading && products.length === 0 && (
            <div className="text-center text-sm text-muted-foreground py-8">
              <Package size={40} className="mx-auto mb-2 opacity-40" />
              Belum ada produk. Tambahkan di menu Stok.
            </div>
          )}
        </div>
      </div>

      <div className="px-4 mt-5">
        <h2 className="text-lg font-bold font-display mb-3">Penjualan Terakhir</h2>
        <div className="space-y-2">
          {(d.recent_sales || []).map((s) => (
            <div key={s.id} className="flex items-center justify-between bg-white border border-border rounded-2xl p-3">
              <div>
                <div className="font-semibold text-sm">{s.items?.length || 0} item</div>
                <div className="text-xs text-muted-foreground">
                  {new Date(s.created_at).toLocaleString("id-ID", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                </div>
              </div>
              <div className="font-display font-bold text-secondary">{rupiah(s.total)}</div>
            </div>
          ))}
          {(d.recent_sales || []).length === 0 && (
            <div className="text-center text-sm text-muted-foreground py-6">Belum ada transaksi hari ini.</div>
          )}
        </div>
      </div>
    </div>
  );
}
