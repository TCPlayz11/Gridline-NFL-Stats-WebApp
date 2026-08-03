import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, HeartPulse, Calendar, Users } from "lucide-react";
import TeamBadge from "../components/gridline/TeamBadge";
import { fetchTeamDetail } from "../lib/api";
import { useApp } from "../context/AppContext";

const TABS = [
  { k: "schedule", label: "Schedule", icon: Calendar },
  { k: "roster", label: "Roster", icon: Users },
  { k: "injuries", label: "Injuries", icon: HeartPulse },
];

export default function TeamDetail() {
  const { id } = useParams();
  const { teams } = useApp();
  const [tab, setTab] = useState("schedule");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetchTeamDetail(id).then(setData).catch(() => setData(null)).finally(() => setLoading(false));
  }, [id]);

  const team = data?.team || teams.find((t) => t.id === id);
  const roster = (data?.roster || []).filter((p) => p.name);
  const schedule = data?.schedule || [];
  const injuries = data?.injuries || [];
  const past5 = schedule.filter((g) => g.status === "Final").slice(-5).reverse();

  return (
    <div>
      <div className="flex items-center gap-2 px-5 pt-6 pb-3">
        <Link to="/" className="tap w-10 h-10 rounded-full flex items-center justify-center" style={{ background: "var(--grid-surface)" }}>
          <ArrowLeft size={18} />
        </Link>
        <h1 className="team-hero-title font-display text-xl font-bold">Team profile</h1>
      </div>

      {team && (
        <div className="px-5">
          <div
            className="ios-card p-5"
            data-testid="team-hero-card"
            style={{
              background: `linear-gradient(135deg, ${team.primary} 0%, ${team.secondary} 130%)`,
              color: "#fff",
              border: "none",
            }}
          >
            <div className="flex items-center gap-4">
              <TeamBadge team={team} size={60} />
              <div className="flex-1">
                <div className="text-xs opacity-80 font-semibold uppercase tracking-wider">{team.conference} {team.division}</div>
                <div className="font-display text-2xl font-bold leading-tight">{team.city}</div>
                <div className="font-display text-2xl font-bold leading-tight">{team.name}</div>
              </div>
              {data?.record && (
                <div className="text-right">
                  <div className="text-xs opacity-80 uppercase tracking-wider">Record</div>
                  <div className="font-display text-2xl font-extrabold">{data.record}</div>
                </div>
              )}
            </div>
            {data?.next_event && (
              <div className="mt-4 text-xs bg-white/15 rounded-2xl px-3 py-2">
                Next: <span className="font-bold">{data.next_event.short || data.next_event.name}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {past5.length > 0 && (
        <div className="px-5 mt-4">
          <div className="text-[11px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--grid-text-2)" }}>Last 5</div>
          <div className="ios-card p-3 flex gap-2 justify-around">
            {past5.map((g, i) => {
              const isHome = g.home?.id === id;
              const myScore = isHome ? g.home_score : g.away_score;
              const oppScore = isHome ? g.away_score : g.home_score;
              const opp = isHome ? g.away : g.home;
              const won = myScore > oppScore;
              return (
                <div key={i} className="flex flex-col items-center gap-1 text-center flex-1">
                  <div
                    className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white"
                    style={{ background: won ? "#34C759" : "#FF3B30" }}
                  >
                    {won ? "W" : "L"}
                  </div>
                  <div className="text-[10px]" style={{ color: "var(--grid-text-2)" }}>
                    {isHome ? "vs" : "@"} {opp?.abbr}
                  </div>
                  <div className="text-[10px] font-semibold">{myScore}-{oppScore}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="px-5 mt-4">
        <div className="seg" data-testid="team-tabs">
          {TABS.map((t) => (
            <button key={t.k} data-active={tab === t.k} onClick={() => setTab(t.k)} data-testid={`tab-${t.k}`}>
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="px-5 mt-3 space-y-2">
        {loading && <div className="text-sm text-center" style={{ color: "var(--grid-text-2)" }}>Loading…</div>}

        {tab === "schedule" && !loading && (
          schedule.length > 0 ? schedule.map((g, i) => (
            <div key={i} className="ios-card p-3 flex items-center justify-between" data-testid={`schedule-row-${i}`}>
              <div className="flex items-center gap-2">
                <div className="w-6 text-[11px] font-bold" style={{ color: "var(--grid-text-2)" }}>W{g.week || "-"}</div>
                <div className="text-sm">{g.name}</div>
              </div>
              <div className="text-right">
                <div className="text-[11px]" style={{ color: "var(--grid-text-2)" }}>{g.status}</div>
                {g.status === "Final" && <div className="font-display font-bold text-sm tabular-nums">{g.away_score}-{g.home_score}</div>}
              </div>
            </div>
          )) : <div className="ios-card p-6 text-center text-sm" style={{ color: "var(--grid-text-2)" }}>No schedule available.</div>
        )}

        {tab === "roster" && !loading && (
          roster.length > 0 ? (
            <div className="grid gap-2">
              {["Offense", "Defense", "Special Teams"].map((group) => {
                const list = roster.filter((p) => (p.position_group || "").toLowerCase().includes(group.split(" ")[0].toLowerCase()));
                if (!list.length) return null;
                return (
                  <div key={group}>
                    <div className="text-[11px] font-bold uppercase tracking-wider mt-2 mb-1 px-1" style={{ color: "var(--grid-text-2)" }}>{group}</div>
                    <div className="ios-card divide-y" style={{ borderColor: "var(--grid-border)" }}>
                      {list.slice(0, 20).map((pl) => (
                        <Link
                          key={pl.id}
                          to={`/player/${pl.id}`}
                          data-testid={`roster-player-${pl.id}`}
                          className="tap flex items-center gap-3 p-3"
                          style={{ borderColor: "var(--grid-border)" }}
                        >
                          {pl.headshot ? (
                            <img src={pl.headshot} className="w-9 h-9 rounded-full object-cover bg-neutral-100" alt="" onError={(e) => { e.target.style.display = 'none'; }} />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-neutral-100 flex items-center justify-center text-xs font-bold">{pl.name?.[0]}</div>
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="font-semibold text-sm truncate">{pl.name}</div>
                            <div className="text-[11px]" style={{ color: "var(--grid-text-2)" }}>#{pl.jersey || "—"} · {pl.position}</div>
                          </div>
                        </Link>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : <div className="ios-card p-6 text-center text-sm" style={{ color: "var(--grid-text-2)" }}>No roster available.</div>
        )}

        {tab === "injuries" && !loading && (
          injuries.length > 0 ? injuries.map((inj, i) => (
            <div key={i} className="ios-card p-3 flex items-center justify-between" data-testid={`injury-row-${i}`}>
              <div>
                <div className="font-semibold text-sm">{inj.name}</div>
                <div className="text-[11px]" style={{ color: "var(--grid-text-2)" }}>{inj.position} · {inj.type || "—"}</div>
              </div>
              <div className="text-[11px] font-bold px-2 py-1 rounded-full" style={{ background: "rgba(255,59,48,0.12)", color: "#FF3B30" }}>{inj.status}</div>
            </div>
          )) : <div className="ios-card p-6 text-center text-sm" style={{ color: "var(--grid-text-2)" }}>No injuries reported.</div>
        )}
      </div>
    </div>
  );
}
