import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import PageHeader from "../components/gridline/PageHeader";
import TeamBadge from "../components/gridline/TeamBadge";
import { fetchStandingsYear } from "../lib/api";
import { useApp } from "../context/AppContext";
import {
  BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid, Cell,
} from "recharts";

const NOW_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 5 }, (_, i) => NOW_YEAR - i);

export default function Compare() {
  const { favoriteTeam, teams, theme } = useApp();
  const [year, setYear] = useState(NOW_YEAR);
  const [standings, setStandings] = useState([]);
  const [teamA, setTeamA] = useState(favoriteTeam);
  const [teamB, setTeamB] = useState("KC");
  const fav = teams.find((t) => t.id === favoriteTeam);
  const accent = theme === "team" && fav ? fav.primary : "#AF52DE";

  useEffect(() => {
    fetchStandingsYear(year !== NOW_YEAR ? year : undefined)
      .then((r) => setStandings(r?.entries || []))
      .catch(() => setStandings([]));
  }, [year]);

  const a = standings.find((t) => t.id === teamA);
  const b = standings.find((t) => t.id === teamB);

  const chartData = useMemo(() => {
    if (!a || !b) return [];
    return [
      { metric: "PPG", A: a.ppg, B: b.ppg },
      { metric: "PA/G", A: a.papg, B: b.papg },
      { metric: "Diff", A: a.diff, B: b.diff },
      { metric: "Win %", A: Math.round(a.win_pct * 100), B: Math.round(b.win_pct * 100) },
    ];
  }, [a, b]);

  return (
    <div>
      <PageHeader eyebrow="Head to head" title="Compare" accent={theme === "team" && fav ? "#FFFFFF" : "#AF52DE"} />

      <div className="px-5 mb-3 flex items-center gap-2">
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
      </div>

      <div className="px-5 grid grid-cols-2 gap-3 mb-4">
        <TeamPicker label="Team A" value={teamA} onChange={setTeamA} teams={teams} exclude={teamB} testid="picker-a" />
        <TeamPicker label="Team B" value={teamB} onChange={setTeamB} teams={teams} exclude={teamA} testid="picker-b" />
      </div>

      {a && b && (
        <>
          <div className="px-5">
            <motion.div className="ios-card p-4 flex items-center justify-between" initial={{ opacity: 0 }} animate={{ opacity: 1 }} data-testid="compare-header">
              <div className="flex items-center gap-2">
                <TeamBadge team={a} size={44} />
                <div>
                  <div className="font-display font-bold">{a.abbr}</div>
                  <div className="text-[11px]" style={{ color: "var(--grid-text-2)" }}>{a.wins}-{a.losses}</div>
                </div>
              </div>
              <div className="font-display text-sm font-extrabold" style={{ color: accent }}>VS</div>
              <div className="flex items-center gap-2">
                <div className="text-right">
                  <div className="font-display font-bold">{b.abbr}</div>
                  <div className="text-[11px]" style={{ color: "var(--grid-text-2)" }}>{b.wins}-{b.losses}</div>
                </div>
                <TeamBadge team={b} size={44} />
              </div>
            </motion.div>
          </div>

          <div className="px-5 mt-3">
            <div className="ios-card p-4" data-testid="compare-chart">
              <div className="text-[11px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--grid-text-2)" }}>Head to head · {year}</div>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={chartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="4 4" vertical={false} />
                  <XAxis dataKey="metric" tickLine={false} axisLine={false} fontSize={11} />
                  <YAxis tickLine={false} axisLine={false} fontSize={11} />
                  <Tooltip contentStyle={{ borderRadius: 12, border: "none", boxShadow: "0 6px 20px rgba(0,0,0,0.12)" }} />
                  <Bar dataKey="A" radius={[8, 8, 0, 0]} name={a.abbr}>
                    {chartData.map((_, i) => <Cell key={i} fill={a.primary} />)}
                  </Bar>
                  <Bar dataKey="B" radius={[8, 8, 0, 0]} name={b.abbr}>
                    {chartData.map((_, i) => <Cell key={i} fill={b.primary} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="px-5 mt-3 grid grid-cols-2 gap-3">
            <StatCard label="PPG" a={a} b={b} k="ppg" />
            <StatCard label="PA/G" a={a} b={b} k="papg" invert />
            <StatCard label="Point Diff" a={a} b={b} k="diff" prefix="+" />
            <StatCard label="Win %" a={a} b={b} k="win_pct" format={(v) => `${Math.round(v * 100)}%`} />
          </div>
        </>
      )}

      {(!a || !b) && (
        <div className="px-5 mt-4">
          <div className="ios-card p-6 text-center text-sm" style={{ color: "var(--grid-text-2)" }}>
            Loading {year} standings…
          </div>
        </div>
      )}
    </div>
  );
}

function TeamPicker({ label, value, onChange, teams, exclude, testid }) {
  const t = teams.find((x) => x.id === value);
  return (
    <label className="ios-card p-3 block" data-testid={testid}>
      <div className="text-[10px] uppercase tracking-wider" style={{ color: "var(--grid-text-2)" }}>{label}</div>
      <div className="flex items-center gap-2 mt-1">
        <TeamBadge team={t} size={32} />
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="flex-1 bg-transparent font-display font-bold text-sm outline-none"
          style={{ color: "var(--grid-text)" }}
        >
          {teams.filter((x) => x.id !== exclude).map((x) => (
            <option key={x.id} value={x.id}>{x.city} {x.name}</option>
          ))}
        </select>
      </div>
    </label>
  );
}

function StatCard({ label, a, b, k, prefix = "", invert = false, format }) {
  const av = a[k];
  const bv = b[k];
  const aWin = invert ? av < bv : av > bv;
  const fmt = (v) => (format ? format(v) : `${prefix && v > 0 ? prefix : ""}${v}`);
  return (
    <div className="ios-card p-3" data-testid={`statcard-${k}`}>
      <div className="text-[10px] uppercase tracking-wider mb-2" style={{ color: "var(--grid-text-2)" }}>{label}</div>
      <div className="flex items-center justify-between">
        <div className="font-display font-extrabold text-lg tabular-nums" style={{ color: aWin ? a.primary : "var(--grid-text-2)" }}>{fmt(av)}</div>
        <div className="font-display font-extrabold text-lg tabular-nums" style={{ color: !aWin ? b.primary : "var(--grid-text-2)" }}>{fmt(bv)}</div>
      </div>
      <div className="flex justify-between text-[10px] mt-1" style={{ color: "var(--grid-text-2)" }}>
        <span>{a.abbr}</span><span>{b.abbr}</span>
      </div>
    </div>
  );
}
