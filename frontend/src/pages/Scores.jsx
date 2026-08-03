import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import PageHeader from "../components/gridline/PageHeader";
import TeamBadge from "../components/gridline/TeamBadge";
import { fetchGames } from "../lib/api";
import { useApp } from "../context/AppContext";

const SEASON_TYPES = [
  { v: 1, label: "Pre", weeks: 4 },
  { v: 2, label: "Reg", weeks: 18 },
  { v: 3, label: "Post", weeks: 5 },
];

export default function Scores() {
  const [games, setGames] = useState([]);
  const [filter, setFilter] = useState("all");
  const [seasontype, setSeasontype] = useState(2);
  const [week, setWeek] = useState(null); // null = current
  const { favoriteTeam, theme, teams } = useApp();
  const fav = teams.find((t) => t.id === favoriteTeam);
  const accent = theme === "team" && fav ? fav.primary : "#FF9500";

  useEffect(() => {
    const params = {};
    if (week) params.week = week;
    if (seasontype) params.seasontype = seasontype;
    fetchGames(params).then(setGames).catch(() => setGames([]));
    const iv = setInterval(() => {
      fetchGames(params).then(setGames).catch(() => {});
    }, 20000);
    return () => clearInterval(iv);
  }, [week, seasontype]);

  const filtered = games.filter((g) => {
    if (filter === "live") return g.status === "LIVE";
    if (filter === "final") return g.status === "FINAL";
    if (filter === "upcoming") return g.status === "SCHEDULED";
    return true;
  });

  const st = SEASON_TYPES.find((s) => s.v === seasontype) || SEASON_TYPES[1];
  const weeks = Array.from({ length: st.weeks }, (_, i) => i + 1);

  return (
    <div>
      <PageHeader eyebrow="Scoreboard" title="Scores" accent={theme === "team" && fav ? "#FFFFFF" : accent} />

      <div className="px-5 mb-3">
        <div className="seg" data-testid="season-type">
          {SEASON_TYPES.map((s) => (
            <button
              key={s.v}
              data-active={seasontype === s.v}
              onClick={() => { setSeasontype(s.v); setWeek(null); }}
              data-testid={`seasontype-${s.v}`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="px-5 mb-3">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1" data-testid="week-picker">
          <button
            data-active={week === null}
            onClick={() => setWeek(null)}
            data-testid="week-now"
            className="shrink-0 px-3 py-1.5 rounded-full text-xs font-bold border"
            style={week === null
              ? { background: accent, color: "#fff", borderColor: accent }
              : { background: "var(--grid-surface)", color: "var(--grid-text)", borderColor: "var(--grid-border)" }}
          >
            Now
          </button>
          {weeks.map((w) => (
            <button
              key={w}
              data-active={week === w}
              onClick={() => setWeek(w)}
              data-testid={`week-${w}`}
              className="shrink-0 px-3 py-1.5 rounded-full text-xs font-bold border"
              style={week === w
                ? { background: accent, color: "#fff", borderColor: accent }
                : { background: "var(--grid-surface)", color: "var(--grid-text)", borderColor: "var(--grid-border)" }}
            >
              W{w}
            </button>
          ))}
        </div>
      </div>

      <div className="px-5 mb-4">
        <div className="seg" data-testid="scores-filter">
          {[["all", "All"], ["live", "Live"], ["final", "Final"], ["upcoming", "Upcoming"]].map(([k, l]) => (
            <button key={k} data-active={filter === k} onClick={() => setFilter(k)} data-testid={`filter-${k}`}>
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
