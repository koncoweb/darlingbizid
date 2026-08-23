import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { insforge } from "@/lib/insforge";

const AuthContext = createContext({ user: null, profile: null, loading: true, refresh: () => {}, signOut: () => {} });

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const hydrate = useCallback(async () => {
    const { data, error } = await insforge.auth.getCurrentUser();
    const u = error ? null : data?.user ?? null;
    setUser(u);
    if (u) {
      const { data: prof } = await insforge.database
        .from("profiles")
        .select("id, nama, role, foto_url, alamat")
        .eq("id", u.id)
        .maybeSingle();
      setProfile(prof || null);
    } else {
      setProfile(null);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await hydrate();
      if (cancelled) setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [hydrate]);

  const signOut = useCallback(async () => {
    await insforge.auth.signOut();
    setUser(null);
    setProfile(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, profile, loading, refresh: hydrate, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
