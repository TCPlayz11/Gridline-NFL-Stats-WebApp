import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ChevronRight, Flame, Star, Trophy } from "lucide-react";
import PageHeader from "../components/gridline/PageHeader";
import TeamBadge from "../components/gridline/TeamBadge";
import FavoritePlayerCard from "../components/gridline/FavoritePlayerCard";
import { fetchGames, fetchFunStats, fetchPlayer, fetchWeeklyStars } from "../lib/api";
import { useApp } from "../context/AppContext";

const ACCENTS = { blue: "#007AFF", purple: "#AF52DE", orange: "#FF9500", green: "#34C759", pink: "#FF2D55" };

export default function Home() {
  const { user, favoriteTeam, teams, theme, favoritePlayers } = useApp();
  const [games, setGames] = useState([]);
  const [fun, setFun] = useState({ cards: [], source_year: null });
  const [stars, setStars] = useState({ stars: [], season_year: null, season_type: null, week: null });
  const [playerStats, setPlayerStats] = useState({});

  useEffect(() => {
    fetchGames().then(setGames).catch(() => {});
    fetchFunStats().then(setFun).catch(() => setFun({ cards: [], source_year: null }));
    fetchWeeklyStars().then(setStars).catch(() => {});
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
          <Link
            to="/standings"
            data-testid="home-standings-link"
            className="text-[11px] font-semibold flex items-center gap-0.5"
            style={{ color: theme === "team" && fav ? "#FFFFFF" : "var(--grid-text-2)" }}
          >
            Standings <ChevronRight size={12} />
          </Link>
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

      <div className="px-5 mt-6" data-testid="weekly-stars-section">
        <div className="flex items-center gap-2 mb-3">
          <Trophy size={16} color={theme === "team" && fav ? "#FFFFFF" : "#FFCC00"} fill={theme === "team" && fav ? "rgba(255,255,255,0.2)" : "#FFCC0033"} />
          <h2 className="team-hero-sub font-display text-lg font-bold">This week&apos;s stars</h2>
          {stars.season_year && (
            <span
              data-testid="weekly-stars-week"
              className="text-[10px] font-bold px-2 py-0.5 rounded-full"
              style={{ background: "rgba(120,120,128,0.14)", color: "var(--grid-text-2)" }}
            >
              {starsWeekLabel(stars)}
            </span>
          )}
        </div>
        {stars.stars.length === 0 ? (
          <div className="ios-card p-5 text-sm text-center" data-testid="weekly-stars-empty" style={{ color: "var(--grid-text-2)" }}>
            No completed games yet. Star performances will land here after Week 1.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3" data-testid="weekly-stars-list">
            {stars.stars.map((s, i) => {
              const c = ACCENTS[s.accent] || "#007AFF";
              const bg = s.team_info
                ? `linear-gradient(135deg, ${s.team_info.primary}22 0%, var(--grid-surface) 70%)`
                : `linear-gradient(160deg, ${c}18, var(--grid-surface))`;
              const inner = (
                <div
                  className="ios-card p-4 flex items-center gap-4"
                  data-testid={`weekly-star-${i}`}
                  style={{ background: bg }}
                >
                  <div
                    className="w-14 h-14 rounded-full shrink-0 overflow-hidden flex items-center justify-center"
                    style={{ background: s.team_info?.primary || c }}
                  >
                    {s.headshot ? (
                      <img src={s.headshot} alt={s.player} className="w-full h-full object-cover" />
                    ) : (
                      <TeamBadge team={s.team_info} size={44} />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-[10px] font-bold uppercase tracking-widest" style={{ color: c }}>
                      {s.category}
                    </div>
                    <div className="font-display text-lg font-bold leading-tight truncate">{s.player}</div>
                    <div className="text-[11px] flex items-center gap-1.5" style={{ color: "var(--grid-text-2)" }}>
                      {s.position && <span className="font-semibold">{s.position}</span>}
                      {s.position && s.team_info && <span>·</span>}
                      {s.team_info && <span>{s.team_info.abbr}</span>}
                    </div>
                    {s.line && (
                      <div className="text-[10px] mt-0.5 truncate" data-testid={`weekly-star-line-${i}`} style={{ color: "var(--grid-text-2)" }}>
                        {s.line}
                      </div>
                    )}
                  </div>
                  <div className="text-right">
                    <div className="font-display text-2xl font-bold tabular-nums leading-none">{s.value}</div>
                    <div className="text-[10px] font-semibold mt-1" style={{ color: "var(--grid-text-2)" }}>{s.unit}</div>
                  </div>
                </div>
              );
              return s.player_id ? (
                <Link key={i} to={`/player/${s.player_id}`} className="tap block">{inner}</Link>
              ) : (
                <div key={i}>{inner}</div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function starsWeekLabel(s) {
  const parts = [];
  if (s.season_type === 3) {
    // Postseason rounds
    const round = { 1: "Wild Card", 2: "Divisional", 3: "Conference Championship", 4: "Pro Bowl", 5: "Super Bowl" }[s.week];
    if (round) parts.push(round);
  } else if (s.season_type === 1) {
    if (s.week) parts.push(`Preseason Week ${s.week}`);
  } else {
    if (s.week) parts.push(`Week ${s.week}`);
  }
  if (s.season_year) parts.push(String(s.season_year));
  return parts.join(" · ") || "Latest";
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
