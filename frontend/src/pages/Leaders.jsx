import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Medal } from "lucide-react";
import PageHeader from "../components/gridline/PageHeader";
import TeamBadge from "../components/gridline/TeamBadge";
import { fetchLeaders } from "../lib/api";
import { useApp } from "../context/AppContext";

// Position group -> { label, metrics: [{k, label, category, testid}] }
const GROUPS = [
  {
    k: "passing", label: "QB", metrics: [
      { k: "yds", label: "Yards", cat: "passing" },
      { k: "td", label: "TDs", cat: "passing" },
      { k: "rating", label: "Rating", cat: "passing" },
    ],
  },
  {
    k: "rushing", label: "RB", metrics: [
      { k: "yds", label: "Yards", cat: "rushing" },
      { k: "td", label: "TDs", cat: "rushing" },
    ],
  },
  {
    k: "receiving", label: "WR/TE", metrics: [
      { k: "yds", label: "Yards", cat: "receiving" },
      { k: "td", label: "TDs", cat: "receiving" },
      { k: "rec", label: "Rec", cat: "receiving" },
    ],
  },
  {
    k: "kicking", label: "K", metrics: [
      { k: "totalPoints", label: "Points", cat: "kicking" },
    ],
  },
  {
    k: "defense", label: "Defense", metrics: [
      { k: "sacks", label: "Sacks", cat: "defense" },
      { k: "int", label: "INT", cat: "defense" },
      { k: "tackles", label: "Tackles", cat: "defense" },
      { k: "pd", label: "Pass Def", cat: "defense" },
    ],
  },
  {
    k: "punting", label: "Punter", metrics: [
      { k: "puntYds", label: "Punt Yds", cat: "punting" },
    ],
  },
];

const MEDAL_COLORS = ["#FFD700", "#C0C0C0", "#CD7F32"];
const NOW_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 5 }, (_, i) => NOW_YEAR - i);

export default function Leaders() {
  const [groupK, setGroupK] = useState("passing");
  const [metricK, setMetricK] = useState("yds");
  const [year, setYear] = useState(NOW_YEAR);
  const [rows, setRows] = useState([]);
  const [sourceYear, setSourceYear] = useState(null);
  const { theme, teams, favoriteTeam } = useApp();
  const fav = teams.find((t) => t.id === favoriteTeam);
  const accent = theme === "team" && fav ? fav.primary : "#34C759";

  const group = GROUPS.find((g) => g.k === groupK) || GROUPS[0];
  const metric = group.metrics.find((m) => m.k === metricK) || group.metrics[0];

  useEffect(() => {
    fetchLeaders(metric.cat, year !== NOW_YEAR ? year : undefined, metric.k)
      .then((r) => {
        setRows(r?.rows || []);
        setSourceYear(r?.source_year || null);
      })
      .catch(() => { setRows([]); setSourceYear(null); });
  }, [metric.cat, metric.k, year]);

  const showingFallback = sourceYear && sourceYear !== year;

  const changeGroup = (k) => {
    setGroupK(k);
    const g = GROUPS.find((x) => x.k === k);
    setMetricK(g?.metrics?.[0]?.k || "yds");
  };

  return (
    <div>
      <PageHeader eyebrow="Stat leaders" title="Leaders" accent={theme === "team" && fav ? "#FFFFFF" : "#34C759"} />

      <div className="px-5 mb-3 flex items-center gap-2 flex-wrap">
        <span className="text-[11px] font-bold uppercase tracking-wider team-hero-sub" style={{ color: "var(--grid-text-2)" }}>Season</span>
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar" data-testid="year-picker">
          {YEARS.map((y) => (
            <button
              key={y} onClick={() => setYear(y)} data-testid={`year-${y}`}
              className="shrink-0 px-3 py-1 rounded-full text-xs font-bold border"
              style={year === y
                ? { background: accent, color: "#fff", borderColor: accent }
                : { background: "var(--grid-surface)", color: "var(--grid-text)", borderColor: "var(--grid-border)" }}
            >
              {y}
            </button>
          ))}
        </div>
        {showingFallback && (
          <span data-testid="source-year-pill" className="text-[10px] font-bold px-2 py-1 rounded-full" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
            Showing {sourceYear} · season not started
          </span>
        )}
      </div>

      <div className="px-5 mb-3">
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar" data-testid="leaders-group">
          {GROUPS.map((g) => (
            <button
              key={g.k} onClick={() => changeGroup(g.k)} data-testid={`group-${g.k}`}
              className="shrink-0 px-3 py-1.5 rounded-full text-xs font-bold border"
              style={groupK === g.k
                ? { background: accent, color: "#fff", borderColor: accent }
                : { background: "var(--grid-surface)", color: "var(--grid-text)", borderColor: "var(--grid-border)" }}
            >
              {g.label}
            </button>
          ))}
        </div>
      </div>

      <div className="px-5 mb-4">
        <div className="seg" data-testid="leaders-metric">
          {group.metrics.map((m) => (
            <button key={m.k} data-active={metricK === m.k} onClick={() => setMetricK(m.k)} data-testid={`metric-${m.k}`}>
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div className="px-5 space-y-2">
        {rows.length === 0 && (
          <div className="ios-card p-6 text-center text-sm" style={{ color: "var(--grid-text-2)" }}>
            No leader data for {year}.
          </div>
        )}
        {rows.map((r, idx) => {
          const medal = idx < 3 ? MEDAL_COLORS[idx] : null;
          return (
            <motion.div
              key={`${r.name}-${idx}`}
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: idx * 0.03 }}
              className="ios-card p-4 flex items-center gap-3"
              data-testid={`leader-row-${idx}`}
              style={medal ? { border: `2px solid ${medal}44` } : {}}
            >
              <div
                className="w-9 h-9 rounded-full flex items-center justify-center font-display font-extrabold text-sm shrink-0"
                style={{ background: medal ? `${medal}22` : "rgba(120,120,128,0.1)", color: medal || "var(--grid-text)" }}
              >
                {medal ? <Medal size={16} color={medal} fill={medal} /> : r.rank}
              </div>
              <TeamBadge team={r.team_info} size={40} />
              <Link to={r.player_id ? `/player/${r.player_id}` : "#"} className="flex-1 min-w-0">
                <div className="font-display font-bold text-base truncate">{r.name}</div>
                <div className="text-[11px]" style={{ color: "var(--grid-text-2)" }}>
                  {r.team_info?.city} {r.team_info?.name}
                </div>
              </Link>
              <div className="text-right">
                <div className="font-display font-extrabold text-lg tabular-nums" style={{ color: accent }}>{r.value}</div>
                <div className="text-[10px] uppercase tracking-wider" style={{ color: "var(--grid-text-2)" }}>{metric.label}</div>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
