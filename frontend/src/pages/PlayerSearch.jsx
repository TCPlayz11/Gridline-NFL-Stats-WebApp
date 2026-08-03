import { useEffect, useState, useRef } from "react";
import { Link } from "react-router-dom";
import { Search as SearchIcon, ArrowLeft } from "lucide-react";
import TeamBadge from "../components/gridline/TeamBadge";
import { searchPlayers } from "../lib/api";
import { motion } from "framer-motion";

export default function PlayerSearch() {
  const [q, setQ] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const debounceRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!q.trim()) {
      setResults([]);
      return;
    }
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

      <div className="px-5 mt-4 space-y-2">
        {results.map((p, i) => (
          <motion.div
            key={p.id}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: Math.min(i * 0.02, 0.2) }}
          >
            <Link
              to={`/player/${p.id}`}
              data-testid={`player-result-${p.id}`}
              className="tap ios-card p-3 flex items-center gap-3 block"
            >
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
          </motion.div>
        ))}
        {!loading && q && results.length === 0 && (
          <div className="ios-card p-6 text-center text-sm" style={{ color: "var(--grid-text-2)" }}>
            No players found. Try a different spelling.
          </div>
        )}
        {!q && (
          <div className="ios-card p-6 text-center text-sm" style={{ color: "var(--grid-text-2)" }}>
            Search across all 32 active team rosters. Try “Mahomes”, “Barkley”, “Chase”.
          </div>
        )}
      </div>
    </div>
  );
}
