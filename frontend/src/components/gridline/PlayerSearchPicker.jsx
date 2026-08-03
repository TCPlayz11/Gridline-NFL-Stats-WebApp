import { useEffect, useRef, useState } from "react";
import { X, Search as SearchIcon } from "lucide-react";
import TeamBadge from "./TeamBadge";
import { searchPlayers } from "../../lib/api";

// Position → group. Two players can only be compared if they share a group.
const POSITION_GROUP = {
  QB: "qb",
  RB: "rb", HB: "rb", FB: "rb",
  WR: "recv", TE: "recv",
  K: "k", PK: "k",
  P: "p",
  DE: "def", DT: "def", NT: "def",
  LB: "def", MLB: "def", OLB: "def", ILB: "def",
  CB: "def", S: "def", SS: "def", FS: "def", DB: "def",
};
export function playerGroup(pos) { return POSITION_GROUP[(pos || "").toUpperCase()] || "other"; }

export const GROUP_LABEL = {
  qb: "Quarterbacks", rb: "Runners", recv: "Receivers",
  k: "Kickers", p: "Punters", def: "Defense", other: "Other",
};

/**
 * A picker that swaps between a compact selection chip and an inline search dropdown.
 * onPick(player) is called when a player is chosen. `restrictGroup` filters results.
 */
export default function PlayerSearchPicker({ label, value, onPick, onClear, restrictGroup, testid = "player-picker" }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const debounceRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 30);
  }, [open]);

  useEffect(() => {
    if (!q.trim()) { setResults([]); return; }
    setLoading(true);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      searchPlayers(q)
        .then((all) => {
          const filtered = restrictGroup
            ? all.filter((p) => playerGroup(p.position) === restrictGroup)
            : all;
          setResults(filtered.slice(0, 8));
        })
        .catch(() => setResults([]))
        .finally(() => setLoading(false));
    }, 200);
    return () => clearTimeout(debounceRef.current);
  }, [q, restrictGroup]);

  if (value && !open) {
    return (
      <div className="ios-card p-3 flex items-center gap-2" data-testid={testid}>
        <div className="text-[10px] uppercase tracking-wider shrink-0" style={{ color: "var(--grid-text-2)" }}>{label}</div>
        <TeamBadge team={value.team_info} size={30} />
        <div className="flex-1 min-w-0">
          <div className="font-display font-bold text-sm truncate">{value.name}</div>
          <div className="text-[10px]" style={{ color: "var(--grid-text-2)" }}>{value.position} · {value.team_info?.abbr}</div>
        </div>
        <button onClick={() => { onClear?.(); setQ(""); }} data-testid={`${testid}-clear`} className="tap w-7 h-7 rounded-full flex items-center justify-center" style={{ background: "rgba(120,120,128,0.14)" }}>
          <X size={13} />
        </button>
      </div>
    );
  }

  return (
    <div className="ios-card p-2" data-testid={testid}>
      <div className="text-[10px] uppercase tracking-wider px-1 mb-1" style={{ color: "var(--grid-text-2)" }}>{label}</div>
      <div className="flex items-center gap-2 px-2">
        <SearchIcon size={15} color="#8E8E93" />
        <input
          ref={inputRef}
          data-testid={`${testid}-input`}
          value={q}
          onChange={(e) => { setQ(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          placeholder={restrictGroup ? `Search ${GROUP_LABEL[restrictGroup] || "players"}…` : "Search players…"}
          className="flex-1 bg-transparent outline-none py-2 text-sm"
        />
      </div>
      {open && q && (
        <div className="mt-2 max-h-72 overflow-y-auto space-y-1">
          {loading && <div className="text-[11px] text-center py-1" style={{ color: "var(--grid-text-2)" }}>searching…</div>}
          {!loading && results.length === 0 && (
            <div className="text-[11px] text-center py-2" style={{ color: "var(--grid-text-2)" }}>
              {restrictGroup ? `No ${GROUP_LABEL[restrictGroup]?.toLowerCase()} match.` : "No results."}
            </div>
          )}
          {results.map((p) => (
            <button
              key={p.id}
              onClick={() => { onPick?.(p); setOpen(false); setQ(""); }}
              data-testid={`${testid}-result-${p.id}`}
              className="tap w-full flex items-center gap-2 py-2 px-2 rounded-xl hover:bg-black/5 text-left"
            >
              <TeamBadge team={p.team_info} size={28} />
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-sm truncate">{p.name}</div>
                <div className="text-[10px]" style={{ color: "var(--grid-text-2)" }}>{p.position} · {p.team_info?.abbr}</div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
