import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import TeamBadge from "../components/gridline/TeamBadge";
import { fetchPlayer } from "../lib/api";
import { motion } from "framer-motion";

export default function PlayerDetail() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetchPlayer(id).then(setData).catch(() => setData(null)).finally(() => setLoading(false));
  }, [id]);

  const p = data?.player;
  const stats = data?.stats || [];

  return (
    <div>
      <div className="flex items-center gap-2 px-5 pt-6 pb-3">
        <Link to="/search" className="tap w-10 h-10 rounded-full flex items-center justify-center" style={{ background: "var(--grid-surface)" }}>
          <ArrowLeft size={18} />
        </Link>
        <h1 className="team-hero-title font-display text-xl font-bold">Player profile</h1>
      </div>

      {loading && <div className="px-5 text-sm text-center" style={{ color: "var(--grid-text-2)" }}>Loading…</div>}

      {!loading && p && (
        <>
          <div className="px-5">
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="ios-card p-5 flex items-center gap-4"
              data-testid="player-card"
              style={{
                background: `linear-gradient(135deg, ${p.team_info?.primary} 0%, ${p.team_info?.secondary} 130%)`,
                color: "#fff",
                border: "none",
              }}
            >
              {p.headshot ? (
                <img src={p.headshot} alt={p.name} className="w-20 h-20 rounded-full object-cover bg-white/20" onError={(e) => { e.target.style.display = 'none'; }} />
              ) : (
                <div className="w-20 h-20 rounded-full bg-white/20 flex items-center justify-center font-display font-bold text-2xl">{p.name?.[0]}</div>
              )}
              <div className="flex-1 min-w-0">
                <div className="text-xs opacity-80 font-semibold uppercase tracking-wider">#{p.jersey || "—"} · {p.position || "—"}</div>
                <div className="font-display text-2xl font-bold leading-tight truncate">{p.name}</div>
                <Link to={`/team/${p.team}`} className="text-[11px] mt-1 inline-flex items-center gap-1 opacity-90">
                  <TeamBadge team={p.team_info} size={16} />
                  {p.team_info?.city} {p.team_info?.name}
                </Link>
              </div>
            </motion.div>
          </div>

          {stats.length > 0 ? (
            stats.map((split, si) => (
              <div key={si} className="px-5 mt-4">
                <div className="text-[11px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--grid-text-2)" }}>{split.split}</div>
                <div className="ios-card p-4 grid grid-cols-3 gap-4" data-testid={`stats-split-${si}`}>
                  {split.stats.slice(0, 12).map((s, i) => (
                    <div key={i}>
                      <div className="text-[10px] uppercase tracking-wider" style={{ color: "var(--grid-text-2)" }}>{s.label || s.name}</div>
                      <div className="font-display font-extrabold text-lg tabular-nums leading-tight">{s.value ?? "—"}</div>
                    </div>
                  ))}
                </div>
              </div>
            ))
          ) : (
            <div className="px-5 mt-4">
              <div className="ios-card p-6 text-center text-sm" style={{ color: "var(--grid-text-2)" }}>
                No published stats yet this season.
              </div>
            </div>
          )}
        </>
      )}

      {!loading && !p && (
        <div className="px-5 text-sm text-center" style={{ color: "var(--grid-text-2)" }}>Couldn't load that player.</div>
      )}
    </div>
  );
}
