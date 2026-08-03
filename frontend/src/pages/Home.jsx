import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ChevronRight, Flame, Star } from "lucide-react";
import PageHeader from "../components/gridline/PageHeader";
import TeamBadge from "../components/gridline/TeamBadge";
import FavoritePlayerCard from "../components/gridline/FavoritePlayerCard";
import { fetchGames, fetchFunStats, fetchPlayer } from "../lib/api";
import { useApp } from "../context/AppContext";

const ACCENTS = { blue: "#007AFF", purple: "#AF52DE", orange: "#FF9500", green: "#34C759", pink: "#FF2D55" };

export default function Home() {
  const { user, favoriteTeam, teams, theme, favoritePlayers } = useApp();
  const [games, setGames] = useState([]);
  const [fun, setFun] = useState({ cards: [], source_year: null });
  const [playerStats, setPlayerStats] = useState({});

  useEffect(() => {
    fetchGames().then(setGames).catch(() => {});
    fetchFunStats().then(setFun).catch(() => setFun({ cards: [], source_year: null }));
    const iv = setInterval(() => {
      fetchGames().then(setGames).catch(() => {});
    }, 20000);
    return () => clearInterval(iv);
  }, []);

  // For each favorite player, fetch top stat once
  useEffect(() => {
    let cancelled = false;
    favoritePlayers.forEach((p) => {
      if (playerStats[p.id]) return;
      fetchPlayer(p.id).then((d) => {
        if (cancelled) return;
        const stat = pickHeadlineStat(d);
        if (stat) setPlayerStats((prev) => ({ ...prev, [p.id]: stat }));
      }).catch(() => {});
    });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [favoritePlayers.length]);

  const fav = teams.find((t) => t.id === favoriteTeam);
  const live = games.find((g) => g.status === "LIVE");
  const upcomingFav = games.find((g) => (g.home === favoriteTeam || g.away === favoriteTeam));
  const greeting = user ? `Hey, ${user.name.split(" ")[0]}` : "Hey, fan";
  const eyebrowColor = theme === "team" && fav ? "#FFFFFF" : "#007AFF";

  return (
    <div>
      <PageHeader eyebrow="Gridline" title={greeting} accent={eyebrowColor} showSearch />

      {fav && (
        <div className="px-5">
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="ios-card"
            data-testid="favorite-team-card"
            style={{
              background: `linear-gradient(135deg, ${fav.primary} 0%, ${fav.secondary} 120%)`,
              color: "#fff", border: "none",
            }}
          >
            <Link to={`/team/${fav.id}`} className="tap p-5 flex items-center gap-4 block">
              <TeamBadge team={fav} size={56} />
              <div className="flex-1">
                <div className="text-xs opacity-80 font-semibold uppercase tracking-wider">Your team · tap for deep dive</div>
                <div className="font-display text-2xl font-bold leading-tight">{fav.city} {fav.name}</div>
              </div>
              <ChevronRight size={22} className="opacity-70" />
            </Link>
          </motion.div>
        </div>
      )}

      {live && (
        <div className="px-5 mt-4">
          <Link to="/scores" className="block tap">
            <div className="ios-card p-5" data-testid="featured-live-card" style={{ background: "#0B0B10", color: "#fff", border: "none" }}>
              <div className="flex items-center gap-2 mb-3">
                <span className="live-dot" />
                <span className="text-[11px] font-bold uppercase tracking-widest text-red-400">Live · {live.quarter} · {live.clock}</span>
              </div>
              <GameRow team={live.away_team} score={live.away_score} />
              <div className="my-3 border-t border-white/10" />
              <GameRow team={live.home_team} score={live.home_score} />
            </div>
          </Link>
        </div>
      )}

      {!live && upcomingFav && (
        <div className="px-5 mt-4">
          <div className="ios-card p-5" data-testid="upcoming-fav-card">
            <div className="text-[11px] font-bold uppercase tracking-widest mb-2" style={{ color: "var(--grid-text-2)" }}>Next up · {upcomingFav.clock}</div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <TeamBadge team={upcomingFav.away_team} size={40} />
                <div className="font-display font-bold">{upcomingFav.away_team?.abbr}</div>
              </div>
              <div className="text-sm font-bold" style={{ color: "var(--grid-text-2)" }}>vs</div>
              <div className="flex items-center gap-2">
                <div className="font-display font-bold">{upcomingFav.home_team?.abbr}</div>
                <TeamBadge team={upcomingFav.home_team} size={40} />
              </div>
            </div>
          </div>
        </div>
      )}

      {favoritePlayers.length > 0 && (
        <div className="mt-6">
          <div className="px-5 flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Star size={16} color={theme === "team" && fav ? "#FFFFFF" : "#FFCC00"} fill="#FFCC00" />
              <h2 className="team-hero-sub font-display text-lg font-bold">Your players</h2>
            </div>
            <Link to="/search" className="text-[11px] font-semibold" style={{ color: theme === "team" && fav ? "#FFFFFF" : "var(--grid-text-2)" }}>
              Add more
            </Link>
          </div>
          <div className="flex gap-3 px-5 overflow-x-auto no-scrollbar pb-2" data-testid="favorite-players-scroll">
            {favoritePlayers.map((p) => (
              <FavoritePlayerCard key={p.id} player={p} stat={playerStats[p.id]} />
            ))}
          </div>
        </div>
      )}

      <div className="mt-6">
        <div className="px-5 flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Flame size={16} color={theme === "team" && fav ? "#FFFFFF" : "#FF9500"} />
            <h2 className="team-hero-sub font-display text-lg font-bold">Around the league</h2>
            {fun.source_year && (
              <span
                data-testid="fun-stats-source-year"
                className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                style={{ background: "rgba(120,120,128,0.14)", color: "var(--grid-text-2)" }}
              >
                {fun.source_year}
              </span>
            )}
          </div>
        </div>
        {fun.cards.length === 0 ? (
          <div className="px-5">
            <div className="ios-card p-5 text-sm text-center" data-testid="fun-stats-empty" style={{ color: "var(--grid-text-2)" }}>
              Season hasn&apos;t kicked off yet. Check back after Week 1.
            </div>
          </div>
        ) : (
          <div className="flex gap-3 px-5 overflow-x-auto no-scrollbar pb-2" data-testid="fun-stats-scroll">
          {fun.cards.map((f, i) => {
            const c = ACCENTS[f.accent] || "#007AFF";
            return (
              <motion.div
                key={i}
                whileTap={{ scale: 0.97 }}
                className="ios-card p-4 min-w-[190px] shrink-0"
                data-testid={`fun-stat-${i}`}
                style={{ background: `linear-gradient(160deg, ${c}18, var(--grid-surface))` }}
              >
                <div className="flex items-center gap-2 mb-3">
                  <TeamBadge team={f.team_info} size={34} />
                  <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: c }}>{f.team_info?.abbr}</div>
                </div>
                <div className="font-display text-2xl font-bold leading-none">{f.value}</div>
                <div className="text-[12px] mt-1 leading-tight" style={{ color: "var(--grid-text-2)" }}>{f.label}</div>
                {f.player && <div className="text-[11px] mt-1 font-semibold">{f.player}</div>}
              </motion.div>
            );
          })}
          </div>
        )}
      </div>

      <div className="px-5 mt-6 grid grid-cols-2 gap-3" data-testid="quick-links">
        <QuickLink to="/scores" label="Live scores" color="#FF9500" desc="Watch games in real time" />
        <QuickLink to="/leaders" label="Stat leaders" color="#34C759" desc="Top passers, rushers, receivers" />
      </div>
    </div>
  );
}

function pickHeadlineStat(playerDetail) {
  const stats = playerDetail?.stats || [];
  const reg = stats.find((s) => (s.split || "").toLowerCase().includes("regular")) || stats[0];
  if (!reg) return null;
  // Try common headline labels in order
  const priorities = ["YDS", "TD", "REC", "RTG"];
  for (const label of priorities) {
    const found = reg.stats?.find((r) => (r.label || "").toUpperCase() === label && r.value);
    if (found) return { value: found.value, label: `${label} · ${reg.split}` };
  }
  const first = reg.stats?.find((r) => r.value);
  return first ? { value: first.value, label: `${first.label} · ${reg.split}` } : null;
}

function GameRow({ team, score }) {
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-3">
        <TeamBadge team={team} size={44} />
        <div>
          <div className="text-[13px] opacity-70">{team?.city}</div>
          <div className="font-display text-xl font-bold">{team?.name}</div>
        </div>
      </div>
      <div className="font-display text-3xl font-bold tabular-nums">{score}</div>
    </div>
  );
}

function QuickLink({ to, label, color, desc }) {
  return (
    <Link to={to} className="tap ios-card p-4 block" style={{ background: `linear-gradient(150deg, ${color}18, var(--grid-surface))` }}>
      <div className="text-[11px] font-bold uppercase tracking-wider mb-1" style={{ color }}>Go</div>
      <div className="font-display text-lg font-bold leading-tight">{label}</div>
      <div className="text-xs mt-1 flex items-center gap-1" style={{ color: "var(--grid-text-2)" }}>
        {desc} <ChevronRight size={12} />
      </div>
    </Link>
  );
}
