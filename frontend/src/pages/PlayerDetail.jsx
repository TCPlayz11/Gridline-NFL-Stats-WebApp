import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, Star } from "lucide-react";
import TeamBadge from "../components/gridline/TeamBadge";
import { fetchPlayer } from "../lib/api";
import { motion } from "framer-motion";
import { useApp } from "../context/AppContext";
import { toast } from "sonner";

const NOW_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 5 }, (_, i) => NOW_YEAR - i);

export default function PlayerDetail() {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialYear = Number(searchParams.get("year")) || NOW_YEAR;
  const [year, setYear] = useState(initialYear);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [split, setSplit] = useState(null);
  const { togglePlayerFavorite, isPlayerFavorited } = useApp();

  useEffect(() => {
    setLoading(true);
    fetchPlayer(id, year !== NOW_YEAR ? year : undefined)
      .then((d) => { setData(d); setSplit(d?.stats?.[0]?.split || null); })
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [id, year]);

  const p = data?.player;
  const stats = data?.stats || [];
  const activeSplit = stats.find((s) => s.split === split) || stats[0];
  const favorited = p ? isPlayerFavorited(p.id) : false;

  const toggleFav = () => {
    if (!p) return;
    togglePlayerFavorite(p);
    toast.success(favorited ? `Removed ${p.name} from favorites` : `Added ${p.name} to favorites`);
  };

  return (
    <div>
      <div className="flex items-center gap-2 px-5 pt-6 pb-3">
        <Link to="/search" className="tap w-10 h-10 rounded-full flex items-center justify-center" style={{ background: "var(--grid-surface)" }}>
          <ArrowLeft size={18} />
        </Link>
        <h1 className="team-hero-title font-display text-xl font-bold flex-1">Player profile</h1>
        {p && (
          <button
            onClick={toggleFav}
            data-testid="fav-player-toggle"
            aria-label={favorited ? "Unfavorite player" : "Favorite player"}
            className="tap w-10 h-10 rounded-full flex items-center justify-center"
            style={{ background: favorited ? "#FFCC00" : "var(--grid-surface)" }}
          >
            <Star size={18} color={favorited ? "#fff" : "var(--grid-text)"} fill={favorited ? "#fff" : "none"} />
          </button>
        )}
      </div>

      {loading && <div className="px-5 text-sm text-center" style={{ color: "var(--grid-text-2)" }}>Loading…</div>}

      {!loading && p && (
        <>
          <div className="px-5 mb-3 flex items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider team-hero-sub" style={{ color: "var(--grid-text-2)" }}>Season</span>
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar" data-testid="player-year-picker">
              {YEARS.map((y) => (
                <button
                  key={y}
                  onClick={() => { setYear(y); setSearchParams(y !== NOW_YEAR ? { year: String(y) } : {}); }}
                  data-testid={`year-${y}`}
                  className="shrink-0 px-3 py-1 rounded-full text-xs font-bold border"
                  style={year === y
                    ? { background: "var(--accent)", color: "#fff", borderColor: "var(--accent)" }
                    : { background: "var(--grid-surface)", color: "var(--grid-text)", borderColor: "var(--grid-border)" }}
                >{y}</button>
              ))}
            </div>
          </div>
          <div className="px-5">
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="ios-card p-5 flex items-center gap-4"
              data-testid="player-card"
              style={{
                background: `linear-gradient(135deg, ${p.team_info?.primary} 0%, ${p.team_info?.secondary} 130%)`,
                color: "#fff", border: "none",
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

          {stats.length > 0 && (
            <div className="px-5 mt-4">
              <div className="seg" data-testid="split-picker">
                {stats.map((s) => (
                  <button
                    key={s.split}
                    data-active={(activeSplit?.split === s.split)}
                    onClick={() => setSplit(s.split)}
                    data-testid={`split-${(s.split || "").replace(/\s+/g, "-").toLowerCase()}`}
                  >
                    {s.split}
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeSplit ? (
            <div className="px-5 mt-3">
              <div className="ios-card p-4 grid grid-cols-3 gap-4" data-testid="stats-grid">
                {activeSplit.stats.slice(0, 15).map((s, i) => (
                  <div key={i}>
                    <div className="text-[10px] uppercase tracking-wider" style={{ color: "var(--grid-text-2)" }}>{s.label || s.name}</div>
                    <div className="font-display font-extrabold text-lg tabular-nums leading-tight">{s.value ?? "—"}</div>
                  </div>
                ))}
              </div>
            </div>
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
        <div className="px-5 text-sm text-center" style={{ color: "var(--grid-text-2)" }}>Couldn&apos;t load that player.</div>
      )}
    </div>
  );
}
