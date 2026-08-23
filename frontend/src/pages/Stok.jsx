import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, rupiah } from "@/lib/data";
import { Plus, PencilSimple, Trash, X, ForkKnife, Cube, ListChecks } from "@phosphor-icons/react";

const CATS = [
  { value: "bahan_baku", label: "Bahan Baku" },
  { value: "bumbu", label: "Bumbu" },
  { value: "plastik", label: "Plastik/Kemasan" },
  { value: "minuman", label: "Minuman" },
  { value: "lainnya", label: "Lainnya" },
];
const catLabel = (v) => CATS.find((c) => c.value === v)?.label || v;

const Field = ({ label, ...props }) => (
  <div>
    <label className="text-sm font-medium">{label}</label>
    <input
      {...props}
      className="mt-1 w-full h-11 rounded-xl border border-input bg-muted px-3.5 focus:border-primary focus:ring-1 focus:ring-primary outline-none"
    />
  </div>
);

function SupplyForm({ initial, onClose, onSaved }) {
  const [f, setF] = useState(
    initial || { name: "", category: "bahan_baku", unit: "pcs", stock: 0, min_stock: 0, cost_per_unit: 0 }
  );
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));
  const save = async () => {
    if (!f.name) return toast.error("Nama bahan wajib diisi");
    const payload = {
      name: f.name, category: f.category, unit: f.unit,
      stock: parseFloat(f.stock) || 0, min_stock: parseFloat(f.min_stock) || 0,
      cost_per_unit: parseFloat(f.cost_per_unit) || 0,
    };
    if (initial?.id) await api.put(`/supplies/${initial.id}`, payload);
    else await api.post("/supplies", payload);
    toast.success("Bahan tersimpan");
    onSaved();
    onClose();
  };
  return (
    <Sheet title={initial ? "Edit Bahan" : "Tambah Bahan"} onClose={onClose}>
      <div className="space-y-3">
        <Field label="Nama Bahan" data-testid="supply-name-input" value={f.name} onChange={(e) => set("name", e.target.value)} />
        <div>
          <label className="text-sm font-medium">Kategori</label>
          <select
            data-testid="supply-category-select"
            value={f.category}
            onChange={(e) => set("category", e.target.value)}
            className="mt-1 w-full h-11 rounded-xl border border-input bg-muted px-3.5 focus:border-primary outline-none"
          >
            {CATS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Satuan (unit)" data-testid="supply-unit-input" value={f.unit} onChange={(e) => set("unit", e.target.value)} />
          <Field label="Stok Saat Ini" type="number" data-testid="supply-stock-input" value={f.stock} onChange={(e) => set("stock", e.target.value)} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Stok Minimum" type="number" data-testid="supply-minstock-input" value={f.min_stock} onChange={(e) => set("min_stock", e.target.value)} />
          <Field label="Harga/Unit (Rp)" type="number" data-testid="supply-cost-input" value={f.cost_per_unit} onChange={(e) => set("cost_per_unit", e.target.value)} />
        </div>
        <button data-testid="save-supply-btn" onClick={save} className="w-full h-12 rounded-2xl bg-primary text-white font-bold active:scale-95 transition-transform">
          Simpan
        </button>
      </div>
    </Sheet>
  );
}

function ProductForm({ initial, supplies, onClose, onSaved }) {
  const [f, setF] = useState(
    initial || { name: "", price: 0, category: "makanan", image_url: "", bom: [] }
  );
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));
  const addRow = () => set("bom", [...f.bom, { supply_id: supplies[0]?.id || "", qty: 1 }]);
  const updRow = (i, k, v) => set("bom", f.bom.map((b, idx) => (idx === i ? { ...b, [k]: v } : b)));
  const delRow = (i) => set("bom", f.bom.filter((_, idx) => idx !== i));
  const save = async () => {
    if (!f.name) return toast.error("Nama produk wajib diisi");
    const payload = {
      name: f.name, price: parseFloat(f.price) || 0, category: f.category, image_url: f.image_url || "",
      active: true, bom: f.bom.map((b) => ({ supply_id: b.supply_id, qty: parseFloat(b.qty) || 0 })),
    };
    if (initial?.id) await api.put(`/products/${initial.id}`, payload);
    else await api.post("/products", payload);
    toast.success("Produk tersimpan");
    onSaved();
    onClose();
  };
  return (
    <Sheet title={initial ? "Edit Produk" : "Tambah Produk"} onClose={onClose}>
      <div className="space-y-3">
        <Field label="Nama Produk" data-testid="product-name-input" value={f.name} onChange={(e) => set("name", e.target.value)} />
        <div className="grid grid-cols-2 gap-3">
          <Field label="Harga Jual (Rp)" type="number" data-testid="product-price-input" value={f.price} onChange={(e) => set("price", e.target.value)} />
          <div>
            <label className="text-sm font-medium">Kategori</label>
            <select value={f.category} onChange={(e) => set("category", e.target.value)}
              className="mt-1 w-full h-11 rounded-xl border border-input bg-muted px-3.5 focus:border-primary outline-none">
              <option value="makanan">Makanan</option>
              <option value="minuman">Minuman</option>
              <option value="lainnya">Lainnya</option>
            </select>
          </div>
        </div>
        <Field label="URL Foto (opsional)" data-testid="product-image-input" value={f.image_url} onChange={(e) => set("image_url", e.target.value)} />

        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-sm font-medium">Resep / Bahan (BoM)</label>
            <button data-testid="add-bom-row-btn" onClick={addRow} className="text-primary text-sm font-semibold flex items-center gap-1">
              <Plus size={15} weight="bold" /> Bahan
            </button>
          </div>
          <div className="space-y-2">
            {f.bom.map((b, i) => {
              const s = supplies.find((x) => x.id === b.supply_id);
              return (
                <div key={i} className="flex items-center gap-2">
                  <select
                    value={b.supply_id}
                    onChange={(e) => updRow(i, "supply_id", e.target.value)}
                    className="flex-1 h-10 rounded-xl border border-input bg-muted px-2.5 text-sm focus:border-primary outline-none"
                  >
                    {supplies.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                  </select>
                  <input
                    type="number"
                    value={b.qty}
                    onChange={(e) => updRow(i, "qty", e.target.value)}
                    className="w-20 h-10 rounded-xl border border-input bg-muted px-2.5 text-sm focus:border-primary outline-none"
                  />
                  <span className="text-xs text-muted-foreground w-8">{s?.unit}</span>
                  <button onClick={() => delRow(i)} className="text-destructive"><Trash size={18} /></button>
                </div>
              );
            })}
            {f.bom.length === 0 && <p className="text-xs text-muted-foreground">Belum ada bahan. Tambahkan untuk estimasi produksi.</p>}
          </div>
        </div>

        <button data-testid="save-product-btn" onClick={save} className="w-full h-12 rounded-2xl bg-primary text-white font-bold active:scale-95 transition-transform">
          Simpan
        </button>
      </div>
    </Sheet>
  );
}

function Sheet({ title, children, onClose }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative w-full max-w-md bg-white rounded-t-3xl p-5 animate-slide-up max-h-[90vh] overflow-y-auto no-scrollbar">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold font-display">{title}</h2>
          <button data-testid="close-sheet-btn" onClick={onClose} className="text-muted-foreground"><X size={22} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export default function Stok() {
  const qc = useQueryClient();
  const [tab, setTab] = useState("bahan");
  const [editSupply, setEditSupply] = useState(null);
  const [editProduct, setEditProduct] = useState(null);
  const [showSupplyForm, setShowSupplyForm] = useState(false);
  const [showProductForm, setShowProductForm] = useState(false);

  const { data: supplies = [] } = useQuery({ queryKey: ["supplies"], queryFn: async () => (await api.get("/supplies")).data });
  const { data: products = [] } = useQuery({ queryKey: ["products"], queryFn: async () => (await api.get("/products")).data });

  const refresh = () => qc.invalidateQueries();

  const delSupply = async (id) => { if (!window.confirm("Hapus bahan ini?")) return; await api.delete(`/supplies/${id}`); toast.success("Bahan dihapus"); refresh(); };
  const delProduct = async (id) => { if (!window.confirm("Hapus produk ini?")) return; await api.delete(`/products/${id}`); toast.success("Produk dihapus"); refresh(); };

  return (
    <div>
      <header className="px-5 pt-8 pb-3">
        <h1 className="text-2xl font-bold font-display">Stok & Resep</h1>
        <p className="text-sm text-muted-foreground">Kelola bahan baku dan menu produk</p>
      </header>

      <div className="px-4">
        <div className="bg-muted rounded-2xl p-1 flex">
          <button
            data-testid="tab-bahan"
            onClick={() => setTab("bahan")}
            className={`flex-1 h-10 rounded-xl text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors ${tab === "bahan" ? "bg-white text-primary shadow-sm" : "text-muted-foreground"}`}
          >
            <Cube size={17} weight="bold" /> Bahan Baku
          </button>
          <button
            data-testid="tab-resep"
            onClick={() => setTab("resep")}
            className={`flex-1 h-10 rounded-xl text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors ${tab === "resep" ? "bg-white text-primary shadow-sm" : "text-muted-foreground"}`}
          >
            <ListChecks size={17} weight="bold" /> Resep/Menu
          </button>
        </div>
      </div>

      {tab === "bahan" && (
        <div className="px-4 mt-4 space-y-2.5">
          {supplies.map((s) => {
            const low = s.stock <= s.min_stock;
            return (
              <div key={s.id} data-testid={`supply-item-${s.id}`} className="bg-white border border-border rounded-2xl p-3.5 flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold truncate">{s.name}</span>
                    <span className="text-[10px] bg-accent text-accent-foreground rounded-full px-2 py-0.5 font-medium">{catLabel(s.category)}</span>
                  </div>
                  <div className="text-xs text-muted-foreground mt-0.5">Min {s.min_stock} {s.unit} · {rupiah(s.cost_per_unit)}/{s.unit}</div>
                </div>
                <div className="text-right">
                  <div className={`font-display font-bold ${low ? "text-destructive" : "text-foreground"}`}>{s.stock}</div>
                  <div className="text-[10px] text-muted-foreground -mt-0.5">{s.unit}</div>
                </div>
                <div className="flex flex-col gap-1">
                  <button data-testid={`edit-supply-${s.id}`} onClick={() => { setEditSupply(s); setShowSupplyForm(true); }} className="text-muted-foreground active:scale-90"><PencilSimple size={18} /></button>
                  <button data-testid={`delete-supply-${s.id}`} onClick={() => delSupply(s.id)} className="text-destructive active:scale-90"><Trash size={18} /></button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === "resep" && (
        <div className="px-4 mt-4 space-y-2.5">
          {products.map((p) => (
            <div key={p.id} data-testid={`product-item-${p.id}`} className="bg-white border border-border rounded-2xl p-3 flex items-center gap-3">
              <div className="h-14 w-14 rounded-xl bg-muted overflow-hidden flex-shrink-0">
                {p.image_url ? <img src={p.image_url} alt={p.name} className="h-full w-full object-cover" /> : <div className="h-full flex items-center justify-center"><ForkKnife size={20} className="text-muted-foreground" /></div>}
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-semibold truncate">{p.name}</div>
                <div className="text-xs text-primary font-semibold">{rupiah(p.price)}</div>
                <div className="text-xs text-muted-foreground">{p.bom?.length || 0} bahan · bisa buat <span className={p.estimation === 0 ? "text-destructive font-semibold" : "text-secondary font-semibold"}>{p.estimation} porsi</span></div>
              </div>
              <div className="flex flex-col gap-1">
                <button data-testid={`edit-product-${p.id}`} onClick={() => { setEditProduct(p); setShowProductForm(true); }} className="text-muted-foreground active:scale-90"><PencilSimple size={18} /></button>
                <button data-testid={`delete-product-${p.id}`} onClick={() => delProduct(p.id)} className="text-destructive active:scale-90"><Trash size={18} /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="fixed bottom-24 left-1/2 -translate-x-1/2 w-full max-w-md pointer-events-none z-50">
        <button
          data-testid="add-item-fab"
          onClick={() => tab === "bahan" ? (setEditSupply(null), setShowSupplyForm(true)) : (setEditProduct(null), setShowProductForm(true))}
          className="pointer-events-auto absolute bottom-0 right-4 h-14 w-14 rounded-full bg-primary text-white flex items-center justify-center shadow-lg active:scale-90 transition-transform"
        >
          <Plus size={26} weight="bold" />
        </button>
      </div>

      {showSupplyForm && <SupplyForm initial={editSupply} onClose={() => setShowSupplyForm(false)} onSaved={refresh} />}
      {showProductForm && <ProductForm initial={editProduct} supplies={supplies} onClose={() => setShowProductForm(false)} onSaved={refresh} />}
    </div>
  );
}
