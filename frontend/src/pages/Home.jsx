import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ChevronRight, Flame } from "lucide-react";
import PageHeader from "../components/gridline/PageHeader";
import TeamBadge from "../components/gridline/TeamBadge";
import { fetchGames, fetchFunStats } from "../lib/api";
import { useApp } from "../context/AppContext";

const ACCENTS = { blue: "#007AFF", purple: "#AF52DE", orange: "#FF9500", green: "#34C759", pink: "#FF2D55" };

export default function Home() {
  const { user, favoriteTeam, teams, theme } = useApp();
  const [games, setGames] = useState([]);
  const [fun, setFun] = useState([]);

  useEffect(() => {
    fetchGames().then(setGames).catch(() => {});
    fetchFunStats().then(setFun).catch(() => {});
    // Poll for live updates every 20s
    const iv = setInterval(() => {
      fetchGames().then(setGames).catch(() => {});
    }, 20000);
    return () => clearInterval(iv);
  }, []);

  const fav = teams.find((t) => t.id === favoriteTeam);
  const live = games.find((g) => g.status === "LIVE");
  const upcomingFav = games.find((g) => (g.home === favoriteTeam || g.away === favoriteTeam));
  const greeting = user ? `Hey, ${user.name.split(" ")[0]}` : "Hey, fan";
  const eyebrowColor = theme === "team" && fav ? fav.primary : "#007AFF";

  return (
    <div>
      <PageHeader eyebrow="Gridline" title={greeting} accent={eyebrowColor} />

      {/* Favorite team card */}
      {fav && (
        <div className="px-5">
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="ios-card p-5 flex items-center gap-4"
            data-testid="favorite-team-card"
            style={{
              background: `linear-gradient(135deg, ${fav.primary} 0%, ${fav.secondary} 120%)`,
              color: "#fff",
              border: "none",
            }}
          >
            <TeamBadge team={fav} size={56} />
            <div className="flex-1">
              <div className="text-xs opacity-80 font-semibold uppercase tracking-wider">Your team</div>
              <div className="font-display text-2xl font-bold leading-tight">{fav.city} {fav.name}</div>
            </div>
            <Link to="/settings" className="text-xs bg-white/20 rounded-full px-3 py-1.5 font-semibold" data-testid="change-team-link">
              Change
            </Link>
          </motion.div>
        </div>
      )}

      {/* Featured live game */}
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

      {/* Upcoming fav team game if no live */}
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

      {/* Fun stat badges */}
      <div className="mt-6">
        <div className="px-5 flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Flame size={16} color={theme === "team" && fav ? fav.primary : "#FF9500"} />
            <h2 className="font-display text-lg font-bold">Around the league</h2>
          </div>
        </div>
        <div className="flex gap-3 px-5 overflow-x-auto no-scrollbar pb-2" data-testid="fun-stats-scroll">
          {fun.map((f, i) => {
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
      </div>

      {/* Quick links */}
      <div className="px-5 mt-6 grid grid-cols-2 gap-3" data-testid="quick-links">
        <QuickLink to="/scores" label="Live scores" color="#FF9500" desc="Watch games in real time" />
        <QuickLink to="/leaders" label="Stat leaders" color="#34C759" desc="Top passers, rushers, receivers" />
        <QuickLink to="/compare" label="Compare teams" color="#AF52DE" desc="Head to head visualized" />
        <QuickLink to="/settings" label="Settings" color="#007AFF" desc="Team, theme, and account" />
      </div>
    </div>
  );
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
