import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Heart, Eye, Storefront, ForkKnife, ShoppingBag, Truck, SpeakerHigh, SpeakerSlash, CircleNotch, X, Star, CaretRight } from "@phosphor-icons/react";
import { rupiah } from "@/lib/data";
import { insforge } from "@/lib/insforge";
import { useAuth } from "@/context/AuthContext";

function PedagangSheet({ video, onClose, onBuy }) {
  const ped = video.pedagang || {};
  const keliling = ped.jenis === "keliling";
  const { data: menu = [], isLoading } = useQuery({
    queryKey: ["sheet-menu", ped.id],
    queryFn: async () => (await insforge.database.from("menu").select("id, nama, harga, foto_url, tersedia").eq("pedagang_id", ped.id).limit(50)).data || [],
  });
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative w-full max-w-md bg-white rounded-t-3xl overflow-hidden animate-slide-up max-h-[85vh] overflow-y-auto no-scrollbar" data-testid="pedagang-sheet">
        <div className="p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={`h-12 w-12 rounded-2xl flex items-center justify-center ${keliling ? "bg-primary/10" : "bg-secondary/10"}`}>
                {keliling ? <Truck size={24} weight="fill" className="text-primary" /> : <Storefront size={24} weight="fill" className="text-secondary" />}
              </div>
              <div>
                <h2 className="text-lg font-bold font-display leading-tight">{ped.nama_lapak}</h2>
                <div className="text-xs text-muted-foreground capitalize">{keliling ? "Keliling" : "Menetap"} · {ped.kategori}{keliling && ped.is_online === false ? " · Tidak aktif" : ""}</div>
              </div>
            </div>
            <button data-testid="close-pedagang-sheet" onClick={onClose} className="text-muted-foreground"><X size={22} /></button>
          </div>

          <h3 className="font-semibold font-display mt-4 mb-2">Menu</h3>
          <div className="space-y-2">
            {isLoading && <div className="text-sm text-muted-foreground py-4 text-center">Memuat menu...</div>}
            {!isLoading && menu.length === 0 && <div className="text-sm text-muted-foreground py-4 text-center">Belum ada menu.</div>}
            {menu.map((m) => (
              <div key={m.id} data-testid={`sheet-menu-${m.id}`} className="flex items-center gap-3 bg-muted rounded-xl p-2.5">
                <div className="h-11 w-11 rounded-lg bg-white overflow-hidden flex-shrink-0">
                  {m.foto_url ? <img src={m.foto_url} alt={m.nama} className="h-full w-full object-cover" /> : <div className="h-full flex items-center justify-center"><ForkKnife size={16} className="text-muted-foreground" /></div>}
                </div>
                <span className={`flex-1 text-sm ${m.tersedia === false ? "line-through text-muted-foreground" : ""}`}>{m.nama}</span>
                <span className="font-semibold text-primary text-sm">{rupiah(m.harga)}</span>
              </div>
            ))}
          </div>

          <button data-testid={`sheet-buy-${video.id}`} onClick={() => { onClose(); onBuy(video); }}
            className={`mt-4 w-full h-13 min-h-[52px] rounded-2xl text-white font-bold flex items-center justify-center gap-2 active:scale-95 transition-transform ${keliling ? "bg-primary" : "bg-secondary"}`}>
            {keliling ? <><Truck size={20} weight="fill" /> Panggil Pedagang</> : <><ShoppingBag size={20} weight="fill" /> Paket Darmaji</>}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function VideoFeed() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const containerRef = useRef(null);
  const videoRefs = useRef({});
  const mutedRef = useRef(true);
  const [muted, setMuted] = useState(true);
  const [liked, setLiked] = useState({});
  const [delta, setDelta] = useState({});
  const [expanded, setExpanded] = useState({});
  const [loadingMap, setLoadingMap] = useState({});
  const [summoning, setSummoning] = useState(false);
  const [detail, setDetail] = useState(null);

  const setLoad = (id, val) => setLoadingMap((s) => (s[id] === val ? s : { ...s, [id]: val }));

  const { data: videos = [], isLoading } = useQuery({
    queryKey: ["video-feed"],
    queryFn: async () =>
      (await insforge.database.from("video_promo")
        .select("id, judul, caption, hashtags, like_count, view_count, video_url, pedagang:pedagang_id(id, nama_lapak, kategori, jenis, is_online, latitude, longitude)")
        .order("created_at", { ascending: false }).limit(50)).data || [],
  });

  useEffect(() => {
    if (!user || videos.length === 0) return;
    (async () => {
      const ids = videos.map((v) => v.id);
      const { data } = await insforge.database.from("video_likes").select("video_id").eq("user_id", user.id).in("video_id", ids);
      const m = {}; (data || []).forEach((r) => (m[r.video_id] = true));
      setLiked(m);
    })();
  }, [user, videos]);

  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;
    const obs = new IntersectionObserver(
      (entries) => entries.forEach((e) => {
        const vid = e.target.querySelector("video");
        if (!vid) return;
        if (e.isIntersecting) { vid.muted = mutedRef.current; vid.play().catch(() => {}); }
        else { vid.pause(); }
      }),
      { root, threshold: 0.6 }
    );
    root.querySelectorAll("[data-slide]").forEach((s) => obs.observe(s));
    return () => obs.disconnect();
  }, [videos]);

  const toggleMute = () => {
    const nm = !muted;
    setMuted(nm); mutedRef.current = nm;
    Object.values(videoRefs.current).forEach((el) => { if (el) el.muted = nm; });
    if (nm === false) toast.message("Suara aktif 🔊");
  };

  const toggleLike = async (v) => {
    if (!user) { toast.message("Masuk dulu untuk menyukai video"); navigate("/akun"); return; }
    const isLiked = !!liked[v.id];
    setLiked((s) => ({ ...s, [v.id]: !isLiked }));
    setDelta((s) => ({ ...s, [v.id]: (s[v.id] || 0) + (isLiked ? -1 : 1) }));
    try {
      if (isLiked) await insforge.database.from("video_likes").delete().eq("user_id", user.id).eq("video_id", v.id);
      else await insforge.database.from("video_likes").insert([{ user_id: user.id, video_id: v.id }]).select();
    } catch (e) {
      setLiked((s) => ({ ...s, [v.id]: isLiked }));
      setDelta((s) => ({ ...s, [v.id]: (s[v.id] || 0) + (isLiked ? 1 : -1) }));
      toast.error("Gagal menyukai");
    }
  };

  const handleBuy = async (v) => {
    const ped = v.pedagang;
    if (!ped) return;
    if (ped.jenis === "menetap") { navigate("/pembeli/borong"); return; }
    if (!user) { toast.message("Masuk dulu untuk memanggil pedagang"); navigate("/akun"); return; }
    if (ped.is_online === false) { toast.error("Pedagang sedang tidak aktif"); return; }
    setSummoning(true);
    let lat = -6.30, lng = 106.79;
    try { const pos = await new Promise((res, rej) => navigator.geolocation.getCurrentPosition(res, rej, { timeout: 4000 })); lat = pos.coords.latitude; lng = pos.coords.longitude; } catch {}
    try {
      const { data, error } = await insforge.database.from("panggilan")
        .insert([{ pembeli_id: user.id, pedagang_id: ped.id, lat_pembeli: lat, lng_pembeli: lng, catatan: "" }]).select();
      if (error) throw error;
      navigate(`/pembeli/panggil/${data[0].id}`);
    } catch (e) { toast.error(e?.message || "Gagal memanggil pedagang"); }
    finally { setSummoning(false); }
  };

  return (
    <div ref={containerRef} data-testid="video-feed" className="h-screen w-full max-w-md mx-auto overflow-y-scroll snap-y snap-mandatory bg-black no-scrollbar">
      {/* Global mute toggle */}
      <button data-testid="mute-toggle" onClick={toggleMute} className="fixed top-6 right-4 z-30 h-11 w-11 rounded-full bg-black/40 backdrop-blur text-white flex items-center justify-center active:scale-90 transition-transform">
        {muted ? <SpeakerSlash size={20} weight="fill" /> : <SpeakerHigh size={20} weight="fill" />}
      </button>

      {isLoading && (
        <div className="h-screen flex flex-col items-center justify-center gap-3 text-white/70">
          <CircleNotch size={36} className="animate-spin" /> Memuat video...
        </div>
      )}
      {!isLoading && videos.length === 0 && <div className="h-screen flex items-center justify-center text-white/70">Belum ada video.</div>}

      {videos.map((v) => {
        const likes = (v.like_count || 0) + (delta[v.id] || 0);
        const buffering = v.video_url && loadingMap[v.id] !== false;
        const keliling = v.pedagang?.jenis === "keliling";
        return (
          <div key={v.id} data-slide data-testid={`video-slide-${v.id}`} className="relative h-screen w-full snap-start snap-always bg-black flex items-center justify-center overflow-hidden">
            {v.video_url ? (
              <video
                ref={(el) => { if (el) videoRefs.current[v.id] = el; }}
                src={v.video_url}
                className="h-full w-full object-cover"
                muted={muted} loop playsInline preload="metadata"
                onClick={(e) => { const el = e.currentTarget; el.paused ? el.play().catch(() => {}) : el.pause(); }}
                onLoadStart={() => setLoad(v.id, true)}
                onWaiting={() => setLoad(v.id, true)}
                onCanPlay={() => setLoad(v.id, false)}
                onPlaying={() => setLoad(v.id, false)}
              />
            ) : (
              <div className="h-full w-full bg-gradient-to-br from-primary to-amber-500 flex items-center justify-center"><ForkKnife size={64} className="text-white/70" /></div>
            )}

            {buffering && (
              <div data-testid={`video-loading-${v.id}`} className="absolute inset-0 flex items-center justify-center pointer-events-none z-[5]">
                <CircleNotch size={44} className="text-white animate-spin" />
              </div>
            )}

            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/20 pointer-events-none" />

            {/* Right actions */}
            <div className="absolute right-3 bottom-32 flex flex-col items-center gap-5 z-10">
              <button data-testid={`like-btn-${v.id}`} onClick={() => toggleLike(v)} className="flex flex-col items-center gap-1 active:scale-90 transition-transform">
                <Heart size={34} weight={liked[v.id] ? "fill" : "regular"} className={liked[v.id] ? "text-red-500" : "text-white"} />
                <span className="text-white text-xs font-semibold">{likes}</span>
              </button>
              <div className="flex flex-col items-center gap-1">
                <Eye size={30} weight="fill" className="text-white" />
                <span className="text-white text-xs font-semibold">{v.view_count || 0}</span>
              </div>
            </div>

            {/* Bottom info */}
            <div className="absolute left-0 right-16 bottom-24 px-4 z-10 text-white">
              <button data-testid={`vendor-info-btn-${v.id}`} onClick={() => setDetail(v)} className="flex items-center gap-2 active:scale-95 transition-transform">
                <div className="h-9 w-9 rounded-full bg-primary flex items-center justify-center"><Storefront size={18} weight="fill" className="text-white" /></div>
                <div className="text-left">
                  <span className="font-semibold block leading-tight flex items-center gap-1">{v.pedagang?.nama_lapak || "Pedagang"} <CaretRight size={13} weight="bold" /></span>
                  <span className="text-[11px] text-white/80 capitalize">{keliling ? "Keliling" : "Menetap"} · {v.pedagang?.kategori}</span>
                </div>
              </button>
              {v.judul && <div className="font-bold font-display text-lg mt-2 leading-tight">{v.judul}</div>}
              {v.caption && (
                <p className="text-sm text-white/90 mt-1">
                  {expanded[v.id] || v.caption.length <= 70 ? v.caption : v.caption.slice(0, 70) + "… "}
                  {v.caption.length > 70 && (
                    <button data-testid={`caption-toggle-${v.id}`} onClick={() => setExpanded((s) => ({ ...s, [v.id]: !s[v.id] }))} className="font-semibold text-white underline">
                      {expanded[v.id] ? "lebih sedikit" : "selengkapnya"}
                    </button>
                  )}
                </p>
              )}
              {v.hashtags?.length > 0 && <p className="text-sm text-white/80 mt-1">{v.hashtags.map((h) => `#${h}`).join(" ")}</p>}

              {keliling ? (
                <button data-testid={`buy-btn-${v.id}`} onClick={() => handleBuy(v)} disabled={summoning} className="mt-3 inline-flex items-center gap-1.5 bg-primary text-white rounded-full px-5 h-11 text-sm font-bold active:scale-95 transition-transform disabled:opacity-60">
                  <Truck size={18} weight="fill" /> {summoning ? "Memanggil..." : "Panggil Pedagang"}
                </button>
              ) : (
                <button data-testid={`buy-btn-${v.id}`} onClick={() => handleBuy(v)} className="mt-3 inline-flex items-center gap-1.5 bg-secondary text-white rounded-full px-5 h-11 text-sm font-bold active:scale-95 transition-transform">
                  <ShoppingBag size={18} weight="fill" /> Paket Darmaji
                </button>
              )}
            </div>
          </div>
        );
      })}

      {detail && <PedagangSheet video={detail} onClose={() => setDetail(null)} onBuy={handleBuy} />}
    </div>
  );
}
