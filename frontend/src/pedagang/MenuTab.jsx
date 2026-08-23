import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, PencilSimple, Trash, X, ForkKnife } from "@phosphor-icons/react";
import { rupiah } from "@/lib/data";
import { insforge } from "@/lib/insforge";

function MenuForm({ pedagangId, initial, onClose, onSaved }) {
  const [f, setF] = useState(initial || { nama: "", harga: 0, deskripsi: "", foto_url: "", tersedia: true });
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));
  const save = async () => {
    if (!f.nama) return toast.error("Nama menu wajib diisi");
    const payload = { nama: f.nama, harga: parseInt(f.harga) || 0, deskripsi: f.deskripsi || null, foto_url: f.foto_url || null, tersedia: f.tersedia };
    const { error } = initial?.id
      ? await insforge.database.from("menu").update(payload).eq("id", initial.id).select()
      : await insforge.database.from("menu").insert([{ pedagang_id: pedagangId, ...payload }]).select();
    if (error) return toast.error(error.message);
    toast.success("Menu tersimpan");
    onSaved();
    onClose();
  };
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative w-full max-w-md bg-white rounded-t-3xl p-5 animate-slide-up" data-testid="menu-form">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-bold font-display">{initial ? "Edit Menu" : "Tambah Menu"}</h2>
          <button data-testid="close-menu-form" onClick={onClose} className="text-muted-foreground"><X size={22} /></button>
        </div>
        <div className="space-y-3">
          <input data-testid="menu-nama" value={f.nama} onChange={(e) => set("nama", e.target.value)} placeholder="Nama menu" className="w-full h-11 rounded-xl border border-input bg-muted px-3.5 outline-none focus:border-primary" />
          <input data-testid="menu-harga" type="number" value={f.harga} onChange={(e) => set("harga", e.target.value)} placeholder="Harga (Rp)" className="w-full h-11 rounded-xl border border-input bg-muted px-3.5 outline-none focus:border-primary" />
          <input data-testid="menu-deskripsi" value={f.deskripsi || ""} onChange={(e) => set("deskripsi", e.target.value)} placeholder="Deskripsi (opsional)" className="w-full h-11 rounded-xl border border-input bg-muted px-3.5 outline-none focus:border-primary" />
          <input data-testid="menu-foto" value={f.foto_url || ""} onChange={(e) => set("foto_url", e.target.value)} placeholder="URL foto (opsional)" className="w-full h-11 rounded-xl border border-input bg-muted px-3.5 outline-none focus:border-primary" />
          <label className="flex items-center justify-between py-1">
            <span className="text-sm font-medium">Tersedia</span>
            <button data-testid="menu-tersedia" onClick={() => set("tersedia", !f.tersedia)} className={`h-7 w-12 rounded-full transition-colors ${f.tersedia ? "bg-secondary" : "bg-muted-foreground/30"}`}>
              <span className={`block h-6 w-6 bg-white rounded-full shadow transition-transform ${f.tersedia ? "translate-x-5" : "translate-x-0.5"}`} />
            </button>
          </label>
          <button data-testid="save-menu" onClick={save} className="w-full h-12 rounded-2xl bg-primary text-white font-bold active:scale-95 transition-transform">Simpan</button>
        </div>
      </div>
    </div>
  );
}

export const MenuTab = ({ pedagang }) => {
  const qc = useQueryClient();
  const [edit, setEdit] = useState(null);
  const [showForm, setShowForm] = useState(false);

  const { data: menu = [], isLoading } = useQuery({
    queryKey: ["my-menu", pedagang.id],
    queryFn: async () => (await insforge.database.from("menu").select("id, nama, harga, deskripsi, foto_url, tersedia").eq("pedagang_id", pedagang.id).order("created_at", { ascending: false }).limit(100)).data || [],
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["my-menu", pedagang.id] });

  const del = async (id) => {
    if (!window.confirm("Hapus menu ini?")) return;
    const { error } = await insforge.database.from("menu").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Menu dihapus");
    refresh();
  };
  const toggle = async (m) => {
    await insforge.database.from("menu").update({ tersedia: !m.tersedia }).eq("id", m.id).select();
    refresh();
  };

  return (
    <div data-testid="menu-tab">
      <button data-testid="add-menu-btn" onClick={() => { setEdit(null); setShowForm(true); }} className="w-full h-12 rounded-2xl border-2 border-dashed border-primary/40 text-primary font-semibold flex items-center justify-center gap-2 mb-3 active:scale-95 transition-transform">
        <Plus size={18} weight="bold" /> Tambah Menu
      </button>
      <div className="space-y-2.5">
        {isLoading && <div className="text-center text-sm text-muted-foreground py-6">Memuat menu...</div>}
        {!isLoading && menu.length === 0 && <div className="text-center text-sm text-muted-foreground py-8"><ForkKnife size={36} className="mx-auto mb-2 opacity-40" />Belum ada menu.</div>}
        {menu.map((m) => (
          <div key={m.id} data-testid={`menu-row-${m.id}`} className="bg-white border border-border rounded-2xl p-3 flex items-center gap-3">
            <div className="h-12 w-12 rounded-xl bg-muted overflow-hidden flex-shrink-0">
              {m.foto_url ? <img src={m.foto_url} alt={m.nama} className="h-full w-full object-cover" /> : <div className="h-full flex items-center justify-center"><ForkKnife size={18} className="text-muted-foreground" /></div>}
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-semibold truncate">{m.nama}</div>
              <div className="text-sm text-primary font-semibold">{rupiah(m.harga)}</div>
            </div>
            <button data-testid={`toggle-menu-${m.id}`} onClick={() => toggle(m)} className={`text-[10px] font-semibold rounded-full px-2 py-1 ${m.tersedia ? "bg-secondary/15 text-secondary" : "bg-muted text-muted-foreground"}`}>
              {m.tersedia ? "Tersedia" : "Habis"}
            </button>
            <button data-testid={`edit-menu-${m.id}`} onClick={() => { setEdit(m); setShowForm(true); }} className="text-muted-foreground"><PencilSimple size={18} /></button>
            <button data-testid={`delete-menu-${m.id}`} onClick={() => del(m.id)} className="text-destructive"><Trash size={18} /></button>
          </div>
        ))}
      </div>
      {showForm && <MenuForm pedagangId={pedagang.id} initial={edit} onClose={() => setShowForm(false)} onSaved={refresh} />}
    </div>
  );
};
