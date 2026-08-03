import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import PageHeader from "../components/gridline/PageHeader";
import TeamBadge from "../components/gridline/TeamBadge";
import TeamSearchPicker from "../components/gridline/TeamSearchPicker";
import PlayerSearchPicker, { playerGroup, GROUP_LABEL } from "../components/gridline/PlayerSearchPicker";
import { fetchStandingsYear, fetchPlayer } from "../lib/api";
import { useApp } from "../context/AppContext";
import { readableTeamColor } from "../lib/colors";
import {
  BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid, Cell,
} from "recharts";

const NOW_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 5 }, (_, i) => NOW_YEAR - i);

// Which stat labels to compare per player group
const PLAYER_METRICS = {
  qb:   ["CMP", "ATT", "YDS", "TD", "INT", "RTG"],
  rb:   ["ATT", "YDS", "AVG", "TD", "LNG", "FUM"],
  recv: ["REC", "YDS", "AVG", "TD", "LNG", "TGTS"],
  k:    ["FGM", "FGA", "FG%", "LNG", "XPM", "PTS"],
  p:    ["PUNTS", "YDS", "AVG", "LNG", "IN20", "TB"],
  def:  ["TOT", "SOLO", "SACK", "TFL", "INT", "PD"],
};

export default function Compare() {
  const [mode, setMode] = useState(null); // null | "teams" | "players"
  const { theme, teams, favoriteTeam } = useApp();
  const isDark = theme === "dark";
  const favT = teams.find((t) => t.id === favoriteTeam);
  const accent = theme === "team" && favT ? favT.primary : "#AF52DE";
  const headerAccent = theme === "team" && favT ? "#FFFFFF" : "#AF52DE";

  return (
    <div>
      <PageHeader eyebrow="Head to head" title="Compare" accent={headerAccent} />

      <div className="px-5 mb-4">
        <div className="seg" data-testid="compare-mode">
          <button data-active={mode === "teams"} onClick={() => setMode("teams")} data-testid="mode-teams">Teams</button>
          <button data-active={mode === "players"} onClick={() => setMode("players")} data-testid="mode-players">Players</button>
        </div>
      </div>

      {!mode && (
        <div className="px-5">
          <div className="ios-card p-8 text-center" data-testid="compare-empty">
            <div className="font-display font-bold text-lg mb-1">Pick a mode</div>
            <div className="text-sm" style={{ color: "var(--grid-text-2)" }}>
              Compare two teams or two players (must play similar positions).
            </div>
          </div>
        </div>
      )}

      {mode === "teams" && <TeamCompare accent={accent} isDark={isDark} />}
      {mode === "players" && <PlayerCompare accent={accent} isDark={isDark} />}
    </div>
  );
}

/* ---------------- TEAM COMPARE ---------------- */
function TeamCompare({ accent, isDark }) {
  const [year, setYear] = useState(NOW_YEAR);
  const [standings, setStandings] = useState([]);
  const [a, setA] = useState(null);
  const [b, setB] = useState(null);

  useEffect(() => {
    fetchStandingsYear(year !== NOW_YEAR ? year : undefined)
      .then((r) => setStandings(r?.entries || []))
      .catch(() => setStandings([]));
  }, [year]);

  const aFull = a && standings.find((t) => t.id === a.id);
  const bFull = b && standings.find((t) => t.id === b.id);

  const chartData = useMemo(() => {
    if (!aFull || !bFull) return [];
    return [
      { metric: "PPG", A: aFull.ppg, B: bFull.ppg },
      { metric: "PA/G", A: aFull.papg, B: bFull.papg },
      { metric: "Diff", A: aFull.diff, B: bFull.diff },
      { metric: "Win %", A: Math.round(aFull.win_pct * 100), B: Math.round(bFull.win_pct * 100) },
    ];
  }, [aFull, bFull]);

  return (
    <>
      <YearBar year={year} setYear={setYear} accent={accent} />
      <div className="px-5 grid grid-cols-1 gap-3 mb-4">
        <TeamSearchPicker label="Team A" value={a} onPick={setA} onClear={() => setA(null)} exclude={b?.id} testid="team-a" />
        <TeamSearchPicker label="Team B" value={b} onPick={setB} onClear={() => setB(null)} exclude={a?.id} testid="team-b" />
      </div>

      {aFull && bFull && (
        <>
          <div className="px-5">
            <motion.div className="ios-card p-4 flex items-center justify-between" initial={{ opacity: 0 }} animate={{ opacity: 1 }} data-testid="compare-header">
              <div className="flex items-center gap-2">
                <TeamBadge team={aFull} size={44} />
                <div>
                  <div className="font-display font-bold">{aFull.abbr}</div>
                  <div className="text-[11px]" style={{ color: "var(--grid-text-2)" }}>{aFull.wins}-{aFull.losses}</div>
                </div>
              </div>
              <div className="font-display text-sm font-extrabold" style={{ color: accent }}>VS</div>
              <div className="flex items-center gap-2">
                <div className="text-right">
                  <div className="font-display font-bold">{bFull.abbr}</div>
                  <div className="text-[11px]" style={{ color: "var(--grid-text-2)" }}>{bFull.wins}-{bFull.losses}</div>
                </div>
                <TeamBadge team={bFull} size={44} />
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
                  <Bar dataKey="A" radius={[8, 8, 0, 0]} name={aFull.abbr}>
                    {chartData.map((_, i) => <Cell key={i} fill={aFull.primary} />)}
                  </Bar>
                  <Bar dataKey="B" radius={[8, 8, 0, 0]} name={bFull.abbr}>
                    {chartData.map((_, i) => <Cell key={i} fill={bFull.primary} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="px-5 mt-3 grid grid-cols-2 gap-3">
            <StatCard label="PPG"        a={aFull} b={bFull} k="ppg"     isDark={isDark} />
            <StatCard label="PA/G"       a={aFull} b={bFull} k="papg"    isDark={isDark} invert />
            <StatCard label="Point Diff" a={aFull} b={bFull} k="diff"    isDark={isDark} prefix="+" />
            <StatCard label="Win %"      a={aFull} b={bFull} k="win_pct" isDark={isDark} format={(v) => `${Math.round(v * 100)}%`} />
          </div>
        </>
      )}
    </>
  );
}

/* ---------------- PLAYER COMPARE ---------------- */
function PlayerCompare({ accent, isDark }) {
  const [a, setA] = useState(null); // basic player from search
  const [b, setB] = useState(null);
  const [aDetail, setADetail] = useState(null);
  const [bDetail, setBDetail] = useState(null);

  useEffect(() => {
    if (a?.id) fetchPlayer(a.id).then(setADetail).catch(() => setADetail(null));
    else setADetail(null);
  }, [a?.id]);
  useEffect(() => {
    if (b?.id) fetchPlayer(b.id).then(setBDetail).catch(() => setBDetail(null));
    else setBDetail(null);
  }, [b?.id]);

  const aGroup = a ? playerGroup(a.position) : null;
  const bGroup = b ? playerGroup(b.position) : null;
  const compatible = a && b ? aGroup === bGroup : true;
  const bRestrict = a ? aGroup : null;
  const aRestrict = b ? bGroup : null;

  const stats = (aGroup && PLAYER_METRICS[aGroup]) || [];
  const rows = useMemo(() => {
    if (!aDetail || !bDetail) return [];
    const aSplit = (aDetail.stats || []).find((s) => (s.split || "").toLowerCase().includes("regular")) || aDetail.stats?.[0];
    const bSplit = (bDetail.stats || []).find((s) => (s.split || "").toLowerCase().includes("regular")) || bDetail.stats?.[0];
    if (!aSplit || !bSplit) return [];
    const aMap = Object.fromEntries((aSplit.stats || []).map((s) => [(s.label || "").toUpperCase(), s.value]));
    const bMap = Object.fromEntries((bSplit.stats || []).map((s) => [(s.label || "").toUpperCase(), s.value]));
    return stats.map((k) => ({ metric: k, A: aMap[k] ?? "—", B: bMap[k] ?? "—" }));
  }, [aDetail, bDetail, stats]);

  const chartData = useMemo(() => {
    return rows
      .map((r) => {
        const av = Number(String(r.A).replace(/[^0-9.-]/g, ""));
        const bv = Number(String(r.B).replace(/[^0-9.-]/g, ""));
        if (!Number.isFinite(av) || !Number.isFinite(bv)) return null;
        return { metric: r.metric, A: av, B: bv };
      })
      .filter(Boolean)
      .slice(0, 5);
  }, [rows]);

  return (
    <>
      <div className="px-5 grid grid-cols-1 gap-3 mb-4">
        <PlayerSearchPicker label="Player A" value={a} onPick={setA} onClear={() => setA(null)} restrictGroup={aRestrict} testid="player-a" />
        <PlayerSearchPicker label="Player B" value={b} onPick={setB} onClear={() => setB(null)} restrictGroup={bRestrict} testid="player-b" />
      </div>

      {a && b && !compatible && (
        <div className="px-5">
          <div className="ios-card p-4 text-sm" data-testid="incompatible" style={{ color: "var(--grid-text-2)" }}>
            Can&apos;t compare a <b>{GROUP_LABEL[aGroup] || a.position}</b> to a <b>{GROUP_LABEL[bGroup] || b.position}</b> — they don&apos;t share stat types.
          </div>
        </div>
      )}

      {a && b && compatible && (
        <>
          <div className="px-5">
            <div className="ios-card p-4 flex items-center justify-between" data-testid="pcompare-header">
              <div className="flex items-center gap-2 min-w-0">
                <TeamBadge team={a.team_info} size={40} />
                <div className="min-w-0">
                  <div className="font-display font-bold text-sm truncate">{a.name}</div>
                  <div className="text-[10px]" style={{ color: "var(--grid-text-2)" }}>{a.position} · {a.team_info?.abbr}</div>
                </div>
              </div>
              <div className="font-display text-sm font-extrabold px-2" style={{ color: accent }}>VS</div>
              <div className="flex items-center gap-2 min-w-0 justify-end">
                <div className="min-w-0 text-right">
                  <div className="font-display font-bold text-sm truncate">{b.name}</div>
                  <div className="text-[10px]" style={{ color: "var(--grid-text-2)" }}>{b.position} · {b.team_info?.abbr}</div>
                </div>
                <TeamBadge team={b.team_info} size={40} />
              </div>
            </div>
          </div>

          {chartData.length > 0 && (
            <div className="px-5 mt-3">
              <div className="ios-card p-4" data-testid="pcompare-chart">
                <div className="text-[11px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--grid-text-2)" }}>Regular season</div>
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={chartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="4 4" vertical={false} />
                    <XAxis dataKey="metric" tickLine={false} axisLine={false} fontSize={11} />
                    <YAxis tickLine={false} axisLine={false} fontSize={11} />
                    <Tooltip contentStyle={{ borderRadius: 12, border: "none", boxShadow: "0 6px 20px rgba(0,0,0,0.12)" }} />
                    <Bar dataKey="A" radius={[8, 8, 0, 0]} name={a.name} fill={a.team_info?.primary || "#007AFF"} />
                    <Bar dataKey="B" radius={[8, 8, 0, 0]} name={b.name} fill={b.team_info?.primary || "#AF52DE"} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          <div className="px-5 mt-3 grid grid-cols-2 gap-3">
            {rows.map((r) => (
              <PlayerStatCard key={r.metric} label={r.metric} a={a} b={b} av={r.A} bv={r.B} isDark={isDark} />
            ))}
          </div>
        </>
      )}
    </>
  );
}

function YearBar({ year, setYear, accent }) {
  return (
    <div className="px-5 mb-3 flex items-center gap-2">
      <span className="text-[11px] font-bold uppercase tracking-wider team-hero-sub" style={{ color: "var(--grid-text-2)" }}>Season</span>
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar" data-testid="year-picker">
        {YEARS.map((y) => (
          <button key={y} onClick={() => setYear(y)} data-testid={`year-${y}`}
            className="shrink-0 px-3 py-1 rounded-full text-xs font-bold border"
            style={year === y
              ? { background: accent, color: "#fff", borderColor: accent }
              : { background: "var(--grid-surface)", color: "var(--grid-text)", borderColor: "var(--grid-border)" }}
          >{y}</button>
        ))}
      </div>
    </div>
  );
}

function StatCard({ label, a, b, k, prefix = "", invert = false, format, isDark }) {
  const av = a[k];
  const bv = b[k];
  const aWin = invert ? av < bv : av > bv;
  const fmt = (v) => (format ? format(v) : `${prefix && v > 0 ? prefix : ""}${v}`);
  const aColor = readableTeamColor(a, isDark);
  const bColor = readableTeamColor(b, isDark);
  return (
    <div className="ios-card p-3" data-testid={`statcard-${k}`}>
      <div className="text-[10px] uppercase tracking-wider mb-2" style={{ color: "var(--grid-text-2)" }}>{label}</div>
      <div className="flex items-center justify-between">
        <div className="font-display font-extrabold text-lg tabular-nums" style={{ color: aWin ? aColor : "var(--grid-text-2)" }}>{fmt(av)}</div>
        <div className="font-display font-extrabold text-lg tabular-nums" style={{ color: !aWin ? bColor : "var(--grid-text-2)" }}>{fmt(bv)}</div>
      </div>
      <div className="flex justify-between text-[10px] mt-1" style={{ color: "var(--grid-text-2)" }}>
        <span>{a.abbr}</span><span>{b.abbr}</span>
      </div>
    </div>
  );
}

function PlayerStatCard({ label, a, b, av, bv, isDark }) {
  const aN = Number(String(av).replace(/[^0-9.-]/g, ""));
  const bN = Number(String(bv).replace(/[^0-9.-]/g, ""));
  const invert = ["INT", "FUM"].includes(label); // lower is better
  const aWin = Number.isFinite(aN) && Number.isFinite(bN) ? (invert ? aN < bN : aN > bN) : false;
  const aColor = readableTeamColor(a.team_info, isDark);
  const bColor = readableTeamColor(b.team_info, isDark);
  return (
    <div className="ios-card p-3" data-testid={`pstatcard-${label}`}>
      <div className="text-[10px] uppercase tracking-wider mb-2" style={{ color: "var(--grid-text-2)" }}>{label}</div>
      <div className="flex items-center justify-between">
        <div className="font-display font-extrabold text-lg tabular-nums" style={{ color: aWin ? aColor : "var(--grid-text-2)" }}>{av}</div>
        <div className="font-display font-extrabold text-lg tabular-nums" style={{ color: !aWin ? bColor : "var(--grid-text-2)" }}>{bv}</div>
      </div>
      <div className="flex justify-between text-[10px] mt-1" style={{ color: "var(--grid-text-2)" }}>
        <span className="truncate max-w-[45%]">{a.team_info?.abbr}</span>
        <span className="truncate max-w-[45%] text-right">{b.team_info?.abbr}</span>
      </div>
    </div>
  );
}
