import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { User, Storefront, SignOut, CaretRight, Truck } from "@phosphor-icons/react";
import { insforge } from "@/lib/insforge";
import { useAuth } from "@/context/AuthContext";
import { AuthSheet } from "@/pembeli/AuthSheet";

export default function Akun() {
  const navigate = useNavigate();
  const { user, profile, loading, signOut } = useAuth();
  const [showAuth, setShowAuth] = useState(false);

  const { data: pedagang } = useQuery({
    queryKey: ["my-pedagang", user?.id],
    enabled: !!user,
    queryFn: async () => (await insforge.database.from("pedagang").select("id, nama_lapak, is_online").eq("user_id", user.id).maybeSingle()).data,
  });

  if (loading) return <div className="h-screen flex items-center justify-center text-muted-foreground">Memuat...</div>;

  return (
    <div className="min-h-screen w-full max-w-md mx-auto bg-background" data-testid="akun-page">
      <header className="bg-primary text-white px-5 pt-10 pb-8 rounded-b-[2rem]">
        <div className="flex items-center gap-3">
          <div className="h-16 w-16 rounded-full bg-white/20 flex items-center justify-center">
            <User size={30} weight="fill" />
          </div>
          <div>
            <h1 className="text-xl font-bold font-display">{user ? (profile?.nama || user.email) : "Tamu"}</h1>
            <p className="text-sm text-white/90">{user ? (pedagang ? "Pedagang" : "Pembeli") : "Belum masuk"}</p>
          </div>
        </div>
      </header>

      <div className="px-4 mt-5 space-y-3">
        {!user ? (
          <button data-testid="akun-login-btn" onClick={() => setShowAuth(true)} className="w-full h-13 min-h-[52px] rounded-2xl bg-primary text-white font-bold active:scale-95 transition-transform">
            Masuk / Daftar
          </button>
        ) : (
          <>
            {pedagang ? (
              <button data-testid="open-pedagang-panel" onClick={() => navigate("/pedagang")} className="w-full bg-white border border-border rounded-2xl p-4 flex items-center gap-3 active:scale-[0.98] transition-transform">
                <div className="h-11 w-11 rounded-xl bg-accent flex items-center justify-center"><Storefront size={22} weight="fill" className="text-primary" /></div>
                <div className="flex-1 text-left">
                  <div className="font-semibold">Panel Pedagang</div>
                  <div className="text-xs text-muted-foreground">{pedagang.nama_lapak} · {pedagang.is_online ? "Buka" : "Tutup"}</div>
                </div>
                <CaretRight size={18} className="text-muted-foreground" />
              </button>
            ) : (
              <button data-testid="become-pedagang" onClick={() => navigate("/pedagang")} className="w-full bg-white border border-border rounded-2xl p-4 flex items-center gap-3 active:scale-[0.98] transition-transform">
                <div className="h-11 w-11 rounded-xl bg-accent flex items-center justify-center"><Truck size={22} weight="fill" className="text-primary" /></div>
                <div className="flex-1 text-left">
                  <div className="font-semibold">Buka Lapak / Jadi Pedagang</div>
                  <div className="text-xs text-muted-foreground">Kelola menu, terima panggilan & pesanan</div>
                </div>
                <CaretRight size={18} className="text-muted-foreground" />
              </button>
            )}

            <button data-testid="akun-signout" onClick={signOut} className="w-full bg-white border border-border rounded-2xl p-4 flex items-center gap-3 text-destructive active:scale-[0.98] transition-transform">
              <div className="h-11 w-11 rounded-xl bg-destructive/10 flex items-center justify-center"><SignOut size={20} weight="bold" /></div>
              <span className="font-semibold">Keluar</span>
            </button>
          </>
        )}
      </div>

      {showAuth && <AuthSheet onClose={() => setShowAuth(false)} />}
    </div>
  );
}
