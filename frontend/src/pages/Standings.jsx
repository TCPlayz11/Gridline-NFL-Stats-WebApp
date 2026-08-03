import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import PageHeader from "../components/gridline/PageHeader";
import TeamBadge from "../components/gridline/TeamBadge";
import { fetchStandingsYear } from "../lib/api";
import { useApp } from "../context/AppContext";

const NOW_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 5 }, (_, i) => NOW_YEAR - i);
const CONFS = ["AFC", "NFC"];
const DIVS = ["East", "North", "South", "West"];

export default function Standings() {
  const { favoriteTeam, theme, teams } = useApp();
  const [year, setYear] = useState(null); // null = auto (latest completed if offseason)
  const [conf, setConf] = useState("AFC");
  const [data, setData] = useState({ entries: [], source_year: null });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetchStandingsYear(year || undefined)
      .then((d) => setData(d || { entries: [], source_year: null }))
      .catch(() => setData({ entries: [], source_year: null }))
      .finally(() => setLoading(false));
  }, [year]);

  const fav = teams.find((t) => t.id === favoriteTeam);
  const eyebrowColor = theme === "team" && fav ? "#FFFFFF" : "#007AFF";

  const byDiv = useMemo(() => {
    const map = {};
    for (const e of data.entries || []) {
      if (e.conference !== conf) continue;
      const key = e.division;
      (map[key] = map[key] || []).push(e);
    }
    // sort each division: wins desc, then diff desc, then win_pct desc
    for (const k of Object.keys(map)) {
      map[k].sort((a, b) => b.wins - a.wins || b.diff - a.diff || b.win_pct - a.win_pct);
    }
    return map;
  }, [data.entries, conf]);

  return (
    <div className="pb-8">
      <PageHeader eyebrow="Gridline" title="Standings" accent={eyebrowColor} />

      {/* Year + conf pickers */}
      <div className="px-5 flex items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar" data-testid="standings-year-picker">
          <YearChip label="Auto" active={year === null} onClick={() => setYear(null)} testid="standings-year-auto" />
          {YEARS.map((y) => (
            <YearChip key={y} label={String(y)} active={year === y} onClick={() => setYear(y)} testid={`standings-year-${y}`} />
          ))}
        </div>
      </div>
      <div className="px-5 flex gap-2 mb-4" data-testid="standings-conf-picker">
        {CONFS.map((c) => (
          <button
            key={c}
            data-testid={`standings-conf-${c}`}
            onClick={() => setConf(c)}
            className="tap flex-1 py-2 rounded-full text-[13px] font-bold transition-all"
            style={
              conf === c
                ? { background: "var(--grid-accent, #007AFF)", color: "#fff" }
                : { background: "var(--grid-surface)", color: "var(--grid-text-2)" }
            }
          >
            {c}
          </button>
        ))}
      </div>

      {data.source_year && year === null && data.source_year !== NOW_YEAR && (
        <div className="px-5 mb-3">
          <div
            data-testid="standings-fallback-note"
            className="text-[11px] px-3 py-2 rounded-xl font-semibold text-center"
            style={{ background: "rgba(120,120,128,0.12)", color: "var(--grid-text-2)" }}
          >
            Showing final {data.source_year} standings · season hasn&apos;t kicked off yet
          </div>
        </div>
      )}

      {loading && (data.entries || []).length === 0 ? (
        <div className="px-5">
          <div className="ios-card p-6 text-center text-sm" style={{ color: "var(--grid-text-2)" }} data-testid="standings-loading">
            Loading standings…
          </div>
        </div>
      ) : (data.entries || []).length === 0 ? (
        <div className="px-5">
          <div className="ios-card p-6 text-center text-sm" style={{ color: "var(--grid-text-2)" }} data-testid="standings-empty">
            No standings available for that season.
          </div>
        </div>
      ) : (
        <div className="px-5 space-y-4">
          {DIVS.map((div) => {
            const rows = byDiv[div] || [];
            if (!rows.length) return null;
            return (
              <div key={div} data-testid={`standings-div-${conf}-${div}`}>
                <div className="flex items-center justify-between px-2 mb-2">
                  <h2 className="font-display text-sm font-bold uppercase tracking-wider" style={{ color: "var(--grid-text-2)" }}>
                    {conf} {div}
                  </h2>
                  <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--grid-text-3)" }}>
                    W-L · PF-PA · Diff
                  </div>
                </div>
                <div className="ios-card overflow-hidden">
                  {rows.map((r, i) => (
                    <StandingsRow key={r.id} row={r} rank={i + 1} isFav={r.id === favoriteTeam} isLast={i === rows.length - 1} />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function YearChip({ label, active, onClick, testid }) {
  return (
    <button
      data-testid={testid}
      onClick={onClick}
      className="tap px-3 py-1.5 rounded-full text-[12px] font-bold whitespace-nowrap transition-all"
      style={
        active
          ? { background: "var(--grid-text)", color: "var(--grid-surface)" }
          : { background: "var(--grid-surface)", color: "var(--grid-text-2)" }
      }
    >
      {label}
    </button>
  );
}

function StandingsRow({ row, rank, isFav, isLast }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: rank * 0.03 }}
      data-testid={`standings-row-${row.id}`}
      style={{
        background: isFav ? `linear-gradient(90deg, ${row.primary}22, transparent 60%)` : "transparent",
        borderBottom: isLast ? "none" : "1px solid var(--grid-border, rgba(120,120,128,0.14))",
      }}
    >
      <Link to={`/team/${row.id}`} className="tap flex items-center gap-3 px-3 py-2.5">
        <div className="w-5 text-center text-[12px] font-bold tabular-nums" style={{ color: "var(--grid-text-3)" }}>
          {rank}
        </div>
        <TeamBadge team={row} size={36} />
        <div className="flex-1 min-w-0">
          <div className="font-display font-bold text-[15px] leading-tight truncate">
            {row.city} {row.name}
          </div>
          <div className="text-[11px] flex items-center gap-1.5" style={{ color: "var(--grid-text-2)" }}>
            <span className="font-semibold tabular-nums">{row.wins}-{row.losses}</span>
            <span>·</span>
            <span>{row.streak}</span>
          </div>
        </div>
        <div className="text-right">
          <div className="text-[13px] font-bold tabular-nums" style={{ color: "var(--grid-text)" }}>
            {row.pf}-{row.pa}
          </div>
          <div
            className="text-[11px] font-bold tabular-nums"
            style={{ color: row.diff > 0 ? "#34C759" : row.diff < 0 ? "#FF3B30" : "var(--grid-text-2)" }}
          >
            {row.diff > 0 ? "+" : ""}{row.diff}
          </div>
        </div>
      </Link>
    </motion.div>
  );
}
