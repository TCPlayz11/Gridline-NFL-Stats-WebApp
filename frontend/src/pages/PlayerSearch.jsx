import { useEffect, useState, useRef } from "react";
import { Link } from "react-router-dom";
import { Search as SearchIcon, ArrowLeft, Star } from "lucide-react";
import TeamBadge from "../components/gridline/TeamBadge";
import { searchPlayers } from "../lib/api";
import { motion } from "framer-motion";
import { useApp } from "../context/AppContext";
import { toast } from "sonner";

export default function PlayerSearch() {
  const [q, setQ] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const debounceRef = useRef(null);
  const inputRef = useRef(null);
  const { togglePlayerFavorite, isPlayerFavorited, favoritePlayers } = useApp();

  useEffect(() => { inputRef.current?.focus(); }, []);

  useEffect(() => {
    if (!q.trim()) { setResults([]); return; }
    setLoading(true);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      searchPlayers(q)
        .then(setResults)
        .catch(() => setResults([]))
        .finally(() => setLoading(false));
    }, 220);
    return () => clearTimeout(debounceRef.current);
  }, [q]);

  const displayed = q.trim() ? results : favoritePlayers;

  const toggle = (p, e) => {
    e.preventDefault();
    e.stopPropagation();
    togglePlayerFavorite(p);
    toast.success(isPlayerFavorited(p.id) ? `Removed ${p.name}` : `Added ${p.name} to favorites`);
  };

  return (
    <div>
      <div className="flex items-center gap-2 px-5 pt-6 pb-3">
        <Link to="/" data-testid="back-link" className="tap w-10 h-10 rounded-full flex items-center justify-center" style={{ background: "var(--grid-surface)" }}>
          <ArrowLeft size={18} />
        </Link>
        <h1 className="team-hero-title font-display text-2xl font-bold">Player search</h1>
      </div>

      <div className="px-5">
        <div className="ios-card flex items-center gap-2 px-4">
          <SearchIcon size={18} color="#8E8E93" />
          <input
            ref={inputRef}
            data-testid="player-search-input"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search NFL players — Mahomes, Barkley…"
            className="flex-1 bg-transparent outline-none py-3 text-[15px]"
          />
        </div>
        {loading && q && <div className="text-xs mt-2 text-center" style={{ color: "var(--grid-text-2)" }}>searching…</div>}
      </div>

      {!q && favoritePlayers.length > 0 && (
        <div className="px-5 mt-4 mb-1 flex items-center gap-2">
          <Star size={14} color="#FFCC00" fill="#FFCC00" />
          <span className="text-[11px] font-bold uppercase tracking-wider team-hero-sub" style={{ color: "var(--grid-text-2)" }}>Your favorites</span>
        </div>
      )}

      <div className="px-5 mt-2 space-y-2">
        {displayed.map((p, i) => {
          const isFav = isPlayerFavorited(p.id);
          return (
            <motion.div key={p.id} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i * 0.02, 0.2) }}>
              <div className="ios-card p-3 flex items-center gap-3" data-testid={`player-result-${p.id}`}>
                <Link to={`/player/${p.id}`} className="flex items-center gap-3 flex-1 min-w-0">
                  {p.headshot ? (
                    <img src={p.headshot} alt="" className="w-11 h-11 rounded-full object-cover bg-neutral-100" onError={(e) => { e.target.style.display = 'none'; }} />
                  ) : (
                    <div className="w-11 h-11 rounded-full bg-neutral-100 flex items-center justify-center text-xs font-bold">{p.name?.[0]}</div>
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="font-display font-bold truncate">{p.name}</div>
                    <div className="text-[11px]" style={{ color: "var(--grid-text-2)" }}>
                      {p.position || "—"} · {p.team_info?.city} {p.team_info?.name}
                    </div>
                  </div>
                  <TeamBadge team={p.team_info} size={32} />
                </Link>
                <button
                  onClick={(e) => toggle(p, e)}
                  data-testid={`fav-toggle-${p.id}`}
                  aria-label={isFav ? "Unfavorite" : "Favorite"}
                  className="tap w-9 h-9 rounded-full flex items-center justify-center shrink-0"
                  style={{ background: isFav ? "#FFCC00" : "rgba(120,120,128,0.12)" }}
                >
                  <Star size={16} color={isFav ? "#fff" : "var(--grid-text-2)"} fill={isFav ? "#fff" : "none"} />
                </button>
              </div>
            </motion.div>
          );
        })}
        {!loading && q && results.length === 0 && (
          <div className="ios-card p-6 text-center text-sm" style={{ color: "var(--grid-text-2)" }}>No players found.</div>
        )}
        {!q && favoritePlayers.length === 0 && (
          <div className="ios-card p-6 text-center text-sm" style={{ color: "var(--grid-text-2)" }}>
            Search across all 32 active team rosters. Tap the star to make a player a favorite and pin them to your Home.
          </div>
        )}
      </div>
    </div>
  );
}
