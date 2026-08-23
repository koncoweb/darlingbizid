import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Heart, Eye, Storefront, ForkKnife, MapTrifold } from "@phosphor-icons/react";
import { insforge } from "@/lib/insforge";
import { useAuth } from "@/context/AuthContext";

export default function VideoFeed() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const containerRef = useRef(null);
  const [liked, setLiked] = useState({});
  const [delta, setDelta] = useState({});

  const { data: videos = [], isLoading } = useQuery({
    queryKey: ["video-feed"],
    queryFn: async () =>
      (await insforge.database.from("video_promo")
        .select("id, judul, caption, hashtags, like_count, view_count, video_url, pedagang:pedagang_id(id, nama_lapak, kategori)")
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
        if (e.isIntersecting) vid.play().catch(() => {});
        else vid.pause();
      }),
      { root, threshold: 0.6 }
    );
    root.querySelectorAll("[data-slide]").forEach((s) => obs.observe(s));
    return () => obs.disconnect();
  }, [videos]);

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

  return (
    <div ref={containerRef} data-testid="video-feed" className="h-screen w-full max-w-md mx-auto overflow-y-scroll snap-y snap-mandatory bg-black no-scrollbar">
      {isLoading && <div className="h-screen flex items-center justify-center text-white/70">Memuat video...</div>}
      {!isLoading && videos.length === 0 && <div className="h-screen flex items-center justify-center text-white/70">Belum ada video.</div>}
      {videos.map((v) => {
        const likes = (v.like_count || 0) + (delta[v.id] || 0);
        return (
          <div key={v.id} data-slide data-testid={`video-slide-${v.id}`} className="relative h-screen w-full snap-start snap-always bg-black flex items-center justify-center overflow-hidden">
            {v.video_url ? (
              <video src={v.video_url} className="h-full w-full object-cover" muted loop playsInline preload="metadata" />
            ) : (
              <div className="h-full w-full bg-gradient-to-br from-primary to-amber-500 flex items-center justify-center"><ForkKnife size={64} className="text-white/70" /></div>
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
              <div className="flex items-center gap-2">
                <div className="h-9 w-9 rounded-full bg-primary flex items-center justify-center"><Storefront size={18} weight="fill" className="text-white" /></div>
                <span className="font-semibold">{v.pedagang?.nama_lapak || "Pedagang"}</span>
              </div>
              {v.judul && <div className="font-bold font-display text-lg mt-2 leading-tight">{v.judul}</div>}
              {v.caption && <p className="text-sm text-white/90 mt-1 line-clamp-2">{v.caption}</p>}
              {v.hashtags?.length > 0 && <p className="text-sm text-white/80 mt-1">{v.hashtags.map((h) => `#${h}`).join(" ")}</p>}
              <button data-testid={`visit-vendor-${v.id}`} onClick={() => navigate("/pembeli")} className="mt-3 inline-flex items-center gap-1.5 bg-white text-primary rounded-full px-4 h-9 text-sm font-bold active:scale-95 transition-transform">
                <MapTrifold size={16} weight="fill" /> Lihat di Peta
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
