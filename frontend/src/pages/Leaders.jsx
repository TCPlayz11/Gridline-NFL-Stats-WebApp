import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Medal } from "lucide-react";
import PageHeader from "../components/gridline/PageHeader";
import TeamBadge from "../components/gridline/TeamBadge";
import { fetchLeaders } from "../lib/api";
import { useApp } from "../context/AppContext";

const CATS = [
  { k: "passing", label: "Passing", stat: "yds", cols: ["td", "int", "rating"], colLabels: ["TD", "INT", "RTG"] },
  { k: "rushing", label: "Rushing", stat: "yds", cols: ["td", "avg", "long"], colLabels: ["TD", "AVG", "LONG"] },
  { k: "receiving", label: "Receiving", stat: "yds", cols: ["rec", "td", "avg"], colLabels: ["REC", "TD", "AVG"] },
];

const MEDAL_COLORS = ["#FFD700", "#C0C0C0", "#CD7F32"];
const NOW_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 5 }, (_, i) => NOW_YEAR - i);

export default function Leaders() {
  const [cat, setCat] = useState("passing");
  const [year, setYear] = useState(NOW_YEAR);
  const [rows, setRows] = useState([]);
  const [sourceYear, setSourceYear] = useState(null);
  const { theme, teams, favoriteTeam } = useApp();
  const fav = teams.find((t) => t.id === favoriteTeam);
  const accent = theme === "team" && fav ? fav.primary : "#34C759";

  useEffect(() => {
    fetchLeaders(cat, year !== NOW_YEAR ? year : undefined)
      .then((r) => {
        setRows(r?.rows || []);
        setSourceYear(r?.source_year || null);
      })
      .catch(() => { setRows([]); setSourceYear(null); });
  }, [cat, year]);

  const conf = CATS.find((c) => c.k === cat);
  const showingFallback = sourceYear && sourceYear !== year;

  return (
    <div>
      <PageHeader eyebrow="Stat leaders" title="Leaders" accent={theme === "team" && fav ? "#FFFFFF" : "#34C759"} />

      <div className="px-5 mb-3 flex items-center gap-2 flex-wrap">
        <span className="text-[11px] font-bold uppercase tracking-wider team-hero-sub" style={{ color: "var(--grid-text-2)" }}>Season</span>
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar" data-testid="year-picker">
          {YEARS.map((y) => (
            <button
              key={y}
              onClick={() => setYear(y)}
              data-testid={`year-${y}`}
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
          <span
            data-testid="source-year-pill"
            className="text-[10px] font-bold px-2 py-1 rounded-full"
            style={{ background: "var(--accent-soft)", color: "var(--accent)" }}
          >
            Showing {sourceYear} · season not started
          </span>
        )}
      </div>

      <div className="px-5 mb-4">
        <div className="seg" data-testid="leaders-cat">
          {CATS.map((c) => (
            <button key={c.k} data-active={cat === c.k} onClick={() => setCat(c.k)} data-testid={`cat-${c.k}`}>
              {c.label}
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
                style={{
                  background: medal ? `${medal}22` : "rgba(120,120,128,0.1)",
                  color: medal || "var(--grid-text)",
                }}
              >
                {medal ? <Medal size={16} color={medal} fill={medal} /> : r.rank}
              </div>
              <TeamBadge team={r.team_info} size={40} />
              <div className="flex-1 min-w-0">
                <div className="font-display font-bold text-base truncate">{r.name}</div>
                <div className="text-[11px]" style={{ color: "var(--grid-text-2)" }}>
                  {r.team_info?.city} {r.team_info?.name}
                </div>
              </div>
              <div className="text-right">
                <div className="font-display font-extrabold text-lg tabular-nums" style={{ color: accent }}>{r[conf.stat]}</div>
                <div className="text-[10px] uppercase tracking-wider" style={{ color: "var(--grid-text-2)" }}>{conf.stat}</div>
              </div>
            </motion.div>
          );
        })}
      </div>

      {rows.length > 0 && (
        <div className="px-5 mt-4 grid grid-cols-3 gap-2">
          {conf.cols.map((c, i) => (
            <div key={c} className="ios-card p-3 text-center">
              <div className="text-[10px] uppercase tracking-wider mb-1" style={{ color: "var(--grid-text-2)" }}>{conf.colLabels[i]} leader</div>
              <div className="font-display font-bold text-sm truncate">{rows.length ? [...rows].sort((a, b) => (c === "int" ? a[c] - b[c] : b[c] - a[c]))[0]?.name : "—"}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
