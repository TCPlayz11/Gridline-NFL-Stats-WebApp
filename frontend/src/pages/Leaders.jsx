import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Medal } from "lucide-react";
import PageHeader from "../components/gridline/PageHeader";
import TeamBadge from "../components/gridline/TeamBadge";
import { fetchLeaders } from "../lib/api";

const CATS = [
  { k: "passing", label: "Passing", stat: "yds", cols: ["td", "int", "rating"], colLabels: ["TD", "INT", "RTG"] },
  { k: "rushing", label: "Rushing", stat: "yds", cols: ["td", "avg", "long"], colLabels: ["TD", "AVG", "LONG"] },
  { k: "receiving", label: "Receiving", stat: "yds", cols: ["rec", "td", "avg"], colLabels: ["REC", "TD", "AVG"] },
];

const MEDAL_COLORS = ["#FFD700", "#C0C0C0", "#CD7F32"];

export default function Leaders() {
  const [cat, setCat] = useState("passing");
  const [rows, setRows] = useState([]);

  useEffect(() => {
    fetchLeaders(cat).then(setRows);
  }, [cat]);

  const conf = CATS.find((c) => c.k === cat);

  return (
    <div>
      <PageHeader eyebrow="Stat leaders" title="Leaders" accent="#34C759" />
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
        {rows.map((r, idx) => {
          const medal = idx < 3 ? MEDAL_COLORS[idx] : null;
          return (
            <motion.div
              key={r.name}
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
                <div className="font-display font-extrabold text-lg tabular-nums" style={{ color: "#34C759" }}>{r[conf.stat]}</div>
                <div className="text-[10px] uppercase tracking-wider" style={{ color: "var(--grid-text-2)" }}>{conf.stat}</div>
              </div>
            </motion.div>
          );
        })}
      </div>

      <div className="px-5 mt-4 grid grid-cols-3 gap-2">
        {conf.cols.map((c, i) => (
          <div key={c} className="ios-card p-3 text-center">
            <div className="text-[10px] uppercase tracking-wider mb-1" style={{ color: "var(--grid-text-2)" }}>{conf.colLabels[i]} leader</div>
            <div className="font-display font-bold text-sm truncate">{rows.length ? [...rows].sort((a, b) => (c === "int" ? a[c] - b[c] : b[c] - a[c]))[0]?.name : "—"}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
