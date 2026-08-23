import { useState } from "react";
import { toast } from "sonner";
import { X, EnvelopeSimple, Lock, User } from "@phosphor-icons/react";
import { insforge } from "@/lib/insforge";
import { useAuth } from "@/context/AuthContext";

const GoogleIcon = () => (
  <svg width="18" height="18" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3c-1.6 4.7-6.1 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.6 6.1 29.6 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.3-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.6 6.1 29.6 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.5 0 10.5-2.1 14.3-5.6l-6.6-5.6C29.7 34.5 27 35.5 24 35.5c-5.2 0-9.6-3.3-11.2-7.9l-6.5 5C9.6 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.1-4.1 5.4l6.6 5.6C40.9 36.3 44 30.7 44 24c0-1.3-.1-2.3-.4-3.5z"/></svg>
);

export const AuthSheet = ({ onClose, onSuccess }) => {
  const { refresh } = useAuth();
  const [mode, setMode] = useState("login");
  const [nama, setNama] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const finish = async () => {
    await refresh();
    toast.success("Berhasil masuk");
    onSuccess?.();
    onClose();
  };

  const submit = async () => {
    if (!email || !password) return toast.error("Email & kata sandi wajib diisi");
    if (password.length < 6) return toast.error("Kata sandi minimal 6 karakter");
    setLoading(true);
    try {
      if (mode === "register") {
        const { data, error } = await insforge.auth.signUp({ email, password, name: nama || email });
        if (error) throw error;
        if (data?.accessToken) return finish();
        toast.message("Cek email untuk verifikasi, lalu masuk.");
        setMode("login");
      } else {
        const { error } = await insforge.auth.signInWithPassword({ email, password });
        if (error) throw error;
        return finish();
      }
    } catch (e) {
      toast.error(e?.message || "Gagal, coba lagi");
    } finally {
      setLoading(false);
    }
  };

  const google = async () => {
    try {
      await insforge.auth.signInWithOAuth("google", {
        redirectTo: `${window.location.origin}/pembeli`,
        additionalParams: { prompt: "select_account" },
      });
    } catch (e) {
      toast.error("Gagal membuka Google");
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative w-full max-w-md bg-white rounded-t-3xl p-6 animate-slide-up" data-testid="auth-sheet">
        <button data-testid="close-auth" onClick={onClose} className="absolute top-4 right-4 text-muted-foreground"><X size={22} /></button>
        <h2 className="text-2xl font-bold font-display">{mode === "login" ? "Masuk" : "Daftar"}</h2>
        <p className="text-sm text-muted-foreground mt-1">Masuk untuk memanggil pedagang & memesan.</p>

        <button data-testid="google-auth-btn" onClick={google} className="mt-5 w-full h-12 rounded-2xl border border-border font-semibold flex items-center justify-center gap-2.5 active:scale-95 transition-transform">
          <GoogleIcon /> Lanjut dengan Google
        </button>

        <div className="flex items-center gap-3 my-4">
          <div className="h-px flex-1 bg-border" /><span className="text-xs text-muted-foreground">atau</span><div className="h-px flex-1 bg-border" />
        </div>

        <div className="space-y-3">
          {mode === "register" && (
            <div className="flex items-center gap-2 h-12 rounded-xl border border-input bg-muted px-3.5">
              <User size={18} className="text-muted-foreground" />
              <input data-testid="auth-name" value={nama} onChange={(e) => setNama(e.target.value)} placeholder="Nama" className="flex-1 bg-transparent outline-none" />
            </div>
          )}
          <div className="flex items-center gap-2 h-12 rounded-xl border border-input bg-muted px-3.5">
            <EnvelopeSimple size={18} className="text-muted-foreground" />
            <input data-testid="auth-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" className="flex-1 bg-transparent outline-none" />
          </div>
          <div className="flex items-center gap-2 h-12 rounded-xl border border-input bg-muted px-3.5">
            <Lock size={18} className="text-muted-foreground" />
            <input data-testid="auth-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Kata sandi (min. 6)" className="flex-1 bg-transparent outline-none" />
          </div>
        </div>

        <button data-testid="auth-submit" onClick={submit} disabled={loading} className="mt-4 w-full h-12 rounded-2xl bg-primary text-white font-bold active:scale-95 transition-transform disabled:opacity-60">
          {loading ? "Memproses..." : mode === "login" ? "Masuk" : "Daftar"}
        </button>

        <p className="text-center text-sm text-muted-foreground mt-4">
          {mode === "login" ? "Belum punya akun?" : "Sudah punya akun?"}{" "}
          <button data-testid="toggle-auth-mode" onClick={() => setMode(mode === "login" ? "register" : "login")} className="text-primary font-semibold">
            {mode === "login" ? "Daftar" : "Masuk"}
          </button>
        </p>
      </div>
    </div>
  );
};
