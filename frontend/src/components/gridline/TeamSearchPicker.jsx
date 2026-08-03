import { useEffect, useRef, useState } from "react";
import { X, Search as SearchIcon } from "lucide-react";
import TeamBadge from "./TeamBadge";
import { useApp } from "../../context/AppContext";

export default function TeamSearchPicker({ label, value, onPick, onClear, exclude, testid = "team-picker" }) {
  const { teams } = useApp();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => { if (open) setTimeout(() => inputRef.current?.focus(), 30); }, [open]);

  const results = q.trim()
    ? teams
        .filter((t) => t.id !== exclude)
        .filter((t) => `${t.city} ${t.name} ${t.abbr}`.toLowerCase().includes(q.toLowerCase()))
        .slice(0, 8)
    : [];

  const active = value && teams.find((t) => t.id === value.id);

  if (active && !open) {
    return (
      <div className="ios-card p-3 flex items-center gap-2" data-testid={testid}>
        <div className="text-[10px] uppercase tracking-wider shrink-0" style={{ color: "var(--grid-text-2)" }}>{label}</div>
        <TeamBadge team={active} size={30} />
        <div className="flex-1 min-w-0">
          <div className="font-display font-bold text-sm truncate">{active.abbr}</div>
          <div className="text-[10px] truncate" style={{ color: "var(--grid-text-2)" }}>{active.city} {active.name}</div>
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
          placeholder="Search teams…"
          className="flex-1 bg-transparent outline-none py-2 text-sm"
        />
      </div>
      {open && q && (
        <div className="mt-2 max-h-72 overflow-y-auto space-y-1">
          {results.length === 0 && (
            <div className="text-[11px] text-center py-2" style={{ color: "var(--grid-text-2)" }}>No teams match.</div>
          )}
          {results.map((t) => (
            <button
              key={t.id}
              onClick={() => { onPick?.(t); setOpen(false); setQ(""); }}
              data-testid={`${testid}-result-${t.id}`}
              className="tap w-full flex items-center gap-2 py-2 px-2 rounded-xl hover:bg-black/5 text-left"
            >
              <TeamBadge team={t} size={28} />
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-sm truncate">{t.abbr}</div>
                <div className="text-[10px]" style={{ color: "var(--grid-text-2)" }}>{t.city} {t.name}</div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
