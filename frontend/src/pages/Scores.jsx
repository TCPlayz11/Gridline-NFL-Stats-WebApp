import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import PageHeader from "../components/gridline/PageHeader";
import TeamBadge from "../components/gridline/TeamBadge";
import { fetchGames } from "../lib/api";
import { useApp } from "../context/AppContext";

export default function Scores() {
  const [games, setGames] = useState([]);
  const [filter, setFilter] = useState("all");
  const { favoriteTeam, theme, teams } = useApp();
  const fav = teams.find((t) => t.id === favoriteTeam);
  const accent = theme === "team" && fav ? fav.primary : "#FF9500";

  useEffect(() => {
    fetchGames().then(setGames).catch(() => {});
    // Poll ESPN every 20s for live updates
    const iv = setInterval(() => {
      fetchGames().then(setGames).catch(() => {});
    }, 20000);
    return () => clearInterval(iv);
  }, []);

  const filtered = games.filter((g) => {
    if (filter === "live") return g.status === "LIVE";
    if (filter === "final") return g.status === "FINAL";
    if (filter === "upcoming") return g.status === "SCHEDULED";
    return true;
  });

  return (
    <div>
      <PageHeader eyebrow="Scoreboard" title="Scores" accent={accent} />
      <div className="px-5 mb-4">
        <div className="seg" data-testid="scores-filter">
          {[
            ["all", "All"],
            ["live", "Live"],
            ["final", "Final"],
            ["upcoming", "Upcoming"],
          ].map(([k, l]) => (
            <button
              key={k}
              data-active={filter === k}
              onClick={() => setFilter(k)}
              data-testid={`filter-${k}`}
            >
              {l}
            </button>
          ))}
        </div>
      </div>

      <div className="px-5 space-y-3">
        {filtered.map((g) => (
          <GameCard key={g.id} g={g} fav={favoriteTeam} accent={accent} />
        ))}
        {filtered.length === 0 && (
          <div className="ios-card p-8 text-center text-sm" style={{ color: "var(--grid-text-2)" }}>
            No games in this filter.
          </div>
        )}
      </div>
    </div>
  );
}

function GameCard({ g, fav, accent }) {
  const isFav = g.home === fav || g.away === fav;
  const isLive = g.status === "LIVE";
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className="ios-card p-4"
      data-testid={`game-card-${g.id}`}
      style={isFav ? { border: `2px solid ${accent}` } : {}}
    >
      <div className="flex items-center justify-between mb-3">
        {isLive ? (
          <div className="flex items-center gap-2">
            <span className="live-dot" />
            <span className="text-[11px] font-extrabold text-red-500 tracking-wider">LIVE · {g.quarter} · {g.clock}</span>
          </div>
        ) : g.status === "FINAL" ? (
          <span className="text-[11px] font-bold tracking-wider" style={{ color: "var(--grid-text-2)" }}>FINAL</span>
        ) : (
          <span className="text-[11px] font-bold tracking-wider" style={{ color: accent }}>{g.clock}</span>
        )}
        {isFav && (
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: `${accent}22`, color: accent }}>
            YOUR TEAM
          </span>
        )}
      </div>
      <Row t={g.away_team} score={g.away_score} status={g.status} />
      <div className="my-2 border-t" style={{ borderColor: "var(--grid-border)" }} />
      <Row t={g.home_team} score={g.home_score} status={g.status} />
    </motion.div>
  );
}

function Row({ t, score, status }) {
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-3">
        <TeamBadge team={t} size={40} />
        <div>
          <div className="text-[12px]" style={{ color: "var(--grid-text-2)" }}>{t?.city}</div>
          <div className="font-display font-bold text-base">{t?.name}</div>
        </div>
      </div>
      <div className="font-display font-bold text-2xl tabular-nums" style={{ opacity: status === "SCHEDULED" ? 0.25 : 1 }}>
        {status === "SCHEDULED" ? "—" : score}
      </div>
    </div>
  );
}
