import { useState } from "react";
import { Link } from "react-router-dom";
import { LogOut, Sun, Moon, Palette, Check, ChevronDown, Sparkles, Eye, EyeOff, Clock, Database, ExternalLink } from "lucide-react";
import PageHeader from "../components/gridline/PageHeader";
import TeamBadge from "../components/gridline/TeamBadge";
import { useApp, STAT_SOURCES } from "../context/AppContext";
import { logout } from "../lib/api";
import { toast } from "sonner";
import { TIMEZONES } from "../lib/timezone";

const DIVISIONS = ["AFC East", "AFC North", "AFC South", "AFC West", "NFC East", "NFC North", "NFC South", "NFC West"];

export default function Settings() {
  const { user, setUser, favoriteTeam, setFavoriteTeam, theme, setTheme, teams, anthropicKey, setAnthropicKey, timezone, setTimezone, statSource, setStatSource, statKeys, setStatKey } = useApp();
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [keyInput, setKeyInput] = useState(anthropicKey || "");
  const [showKey, setShowKey] = useState(false);
  const [statKeyInputs, setStatKeyInputs] = useState({ ...statKeys });

  const grouped = DIVISIONS.map((d) => {
    const [conf, div] = d.split(" ");
    return { d, list: teams.filter((t) => t.conference === conf && t.division === div) };
  });

  const doLogout = async () => {
    try {
      await logout();
      setUser(null);
      toast.success("Signed out");
    } catch {
      toast.error("Could not sign out");
    }
  };

  const saveKey = () => {
    setAnthropicKey(keyInput);
    toast.success(keyInput.trim() ? "AI enabled — check the dock" : "AI disabled");
  };

  return (
    <div>
      <PageHeader eyebrow="Preferences" title="Settings" accent={theme === "team" ? "#FFFFFF" : "#8E8E93"} />

      {/* Account */}
      <div className="px-5">
        <div className="ios-card p-4 flex items-center gap-4" data-testid="account-card">
          {user ? (
            <>
              {user.picture ? (
                <img src={user.picture} alt="" className="w-14 h-14 rounded-full object-cover" />
              ) : (
                <div className="w-14 h-14 rounded-full bg-neutral-200 flex items-center justify-center font-display font-bold">{user.name?.[0]}</div>
              )}
              <div className="flex-1 min-w-0">
                <div className="font-display font-bold truncate">{user.name}</div>
                <div className="text-xs truncate" style={{ color: "var(--grid-text-2)" }}>{user.email}</div>
              </div>
              <button onClick={doLogout} className="tap p-2 rounded-full" data-testid="logout-btn" style={{ background: "rgba(255,59,48,0.12)", color: "#FF3B30" }}>
                <LogOut size={16} />
              </button>
            </>
          ) : (
            <>
              <div className="w-14 h-14 rounded-full bg-neutral-200 flex items-center justify-center font-display font-bold">?</div>
              <div className="flex-1">
                <div className="font-display font-bold">Guest</div>
                <div className="text-xs" style={{ color: "var(--grid-text-2)" }}>Sign in to save your preferences</div>
              </div>
              <Link to="/login" className="tap text-xs font-semibold px-3 py-2 rounded-full" data-testid="signin-btn" style={{ background: "#007AFF", color: "#fff" }}>
                Sign in
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Theme */}
      <div className="px-5 mt-6">
        <div className="team-hero-sub text-[11px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--grid-text-2)" }}>Theme</div>
        <div className="ios-card p-2 grid grid-cols-3 gap-2" data-testid="theme-picker">
          <ThemeChip active={theme === "light"} onClick={() => setTheme("light")} icon={<Sun size={16} />} label="Light" testid="theme-light" />
          <ThemeChip active={theme === "dark"} onClick={() => setTheme("dark")} icon={<Moon size={16} />} label="Dark" testid="theme-dark" />
          <ThemeChip active={theme === "team"} onClick={() => setTheme("team")} icon={<Palette size={16} />} label="Team" testid="theme-team" />
        </div>
      </div>

      {/* Timezone */}
      <div className="px-5 mt-6">
        <div className="team-hero-sub text-[11px] font-bold uppercase tracking-wider mb-2 flex items-center gap-1" style={{ color: "var(--grid-text-2)" }}>
          <Clock size={12} /> Time zone
        </div>
        <div className="ios-card p-2 grid grid-cols-5 gap-1" data-testid="timezone-picker">
          {TIMEZONES.map((tz) => (
            <button
              key={tz.id}
              onClick={() => { setTimezone(tz.id); toast.success(`Time zone: ${tz.label}`); }}
              data-testid={`tz-${tz.short.toLowerCase()}`}
              className="tap py-2 rounded-2xl flex flex-col items-center gap-0.5 font-semibold transition"
              style={timezone === tz.id
                ? { background: "var(--accent-soft)", color: "var(--accent)" }
                : { color: "var(--grid-text-2)" }}
            >
              <span className="text-xs font-extrabold">{tz.short}</span>
              <span className="text-[10px]">{tz.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Favorite team */}
      <div className="px-5 mt-6">
        <div className="team-hero-sub text-[11px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--grid-text-2)" }}>Favorite team</div>
        <div className="space-y-4" data-testid="favorite-picker">
          {grouped.map((g) => (
            <div key={g.d}>
              <div className="team-hero-sub text-[11px] font-semibold px-1 mb-1.5" style={{ color: "var(--grid-text-2)" }}>{g.d}</div>
              <div className="grid grid-cols-4 gap-2">
                {g.list.map((t) => {
                  const active = favoriteTeam === t.id;
                  return (
                    <button
                      key={t.id}
                      onClick={() => setFavoriteTeam(t.id)}
                      data-testid={`fav-${t.id}`}
                      className="tap ios-card p-2 flex flex-col items-center gap-1 relative"
                      style={active ? { border: `2px solid ${t.primary}` } : {}}
                    >
                      <TeamBadge team={t} size={34} />
                      <div className="text-[10px] font-bold">{t.abbr}</div>
                      {active && (
                        <div className="absolute -top-1 -right-1 w-4 h-4 rounded-full flex items-center justify-center" style={{ background: t.primary, color: "#fff" }}>
                          <Check size={10} strokeWidth={3} />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Advanced (buried) */}
      <div className="px-5 mt-6">
        <button
          onClick={() => setAdvancedOpen((v) => !v)}
          data-testid="advanced-toggle"
          className="tap ios-card w-full p-3 flex items-center justify-between"
        >
          <div className="team-hero-sub text-sm font-semibold" style={{ color: "var(--grid-text-2)" }}>Advanced</div>
          <ChevronDown size={16} style={{ color: "var(--grid-text-2)", transform: advancedOpen ? "rotate(180deg)" : "rotate(0)", transition: "transform 200ms" }} />
        </button>
        {advancedOpen && (
          <div className="ios-card p-4 mt-2" data-testid="advanced-panel">
            {/* Stat source picker */}
            <div className="flex items-center gap-2 mb-1">
              <Database size={14} color="#34C759" />
              <div className="font-display font-bold text-sm">Stat source</div>
            </div>
            <p className="text-xs mb-3" style={{ color: "var(--grid-text-2)" }}>
              ESPN is used by default (free, no key). You can pick a different provider — some features may not work depending on which one you choose. Keys stay in this browser only.
            </p>
            <div className="space-y-2" data-testid="stat-source-picker">
              {STAT_SOURCES.map((s) => {
                const active = statSource === s.id;
                return (
                  <div key={s.id} className="rounded-2xl border p-3" style={{ borderColor: active ? "var(--accent)" : "var(--grid-border)", background: active ? "var(--accent-soft)" : "transparent" }}>
                    <button
                      onClick={() => { setStatSource(s.id); toast.success(`Stat source: ${s.label}`); }}
                      data-testid={`stat-source-${s.id}`}
                      className="tap w-full flex items-center justify-between text-left"
                    >
                      <div>
                        <div className="font-display font-bold text-sm flex items-center gap-2">
                          {s.label}
                          {s.free && <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "#34C75922", color: "#34C759" }}>FREE</span>}
                          {active && <Check size={13} color="var(--accent)" />}
                        </div>
                        <div className="text-[11px] mt-0.5" style={{ color: "var(--grid-text-2)" }}>{s.note}</div>
                      </div>
                      {s.url && (
                        <a href={s.url} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="tap w-8 h-8 rounded-full flex items-center justify-center shrink-0" style={{ background: "rgba(120,120,128,0.14)" }} data-testid={`stat-link-${s.id}`}>
                          <ExternalLink size={12} />
                        </a>
                      )}
                    </button>
                    {active && s.needsKey && (
                      <div className="flex gap-2 mt-2">
                        <input
                          data-testid={`stat-key-input-${s.id}`}
                          type="password"
                          value={statKeyInputs[s.id] || ""}
                          onChange={(e) => setStatKeyInputs((prev) => ({ ...prev, [s.id]: e.target.value }))}
                          placeholder={`${s.label} API key`}
                          className="flex-1 bg-white/70 rounded-full px-3 py-2 text-xs font-mono outline-none"
                          autoComplete="off"
                        />
                        <button
                          onClick={() => { setStatKey(s.id, statKeyInputs[s.id] || ""); toast.success("Key saved"); }}
                          data-testid={`stat-key-save-${s.id}`}
                          className="tap px-3 rounded-full text-xs font-bold"
                          style={{ background: "#34C759", color: "#fff" }}
                        >
                          Save
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="border-t my-4" style={{ borderColor: "var(--grid-border)" }} />

            {/* Anthropic AI key */}
            <div className="flex items-center gap-2 mb-1">
              <Sparkles size={14} color="#FF2D55" />
              <div className="font-display font-bold text-sm">Bring back Gridline AI</div>
            </div>
            <p className="text-xs mb-3" style={{ color: "var(--grid-text-2)" }}>
              Paste your own <b>Anthropic API key</b> (starts with <code>sk-ant-</code>). It&apos;s stored only in this browser and sent straight to Anthropic. Get one at <span style={{ color: "#007AFF" }}>console.anthropic.com</span>. Works forever, independent of Emergent.
            </p>
            <div className="flex gap-2">
              <div className="flex-1 flex items-center gap-2 ios-card px-3">
                <input
                  data-testid="anthropic-key-input"
                  type={showKey ? "text" : "password"}
                  value={keyInput}
                  onChange={(e) => setKeyInput(e.target.value)}
                  placeholder="sk-ant-…"
                  className="flex-1 bg-transparent outline-none text-sm py-2 font-mono"
                  autoComplete="off"
                />
                <button onClick={() => setShowKey((v) => !v)} data-testid="toggle-key-visibility" className="tap">
                  {showKey ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
              <button
                onClick={saveKey}
                data-testid="save-anthropic-key"
                className="tap px-4 rounded-full text-xs font-bold"
                style={{ background: "#FF2D55", color: "#fff" }}
              >
                Save
              </button>
            </div>
            {anthropicKey && (
              <div className="text-[11px] mt-2 flex items-center gap-1" style={{ color: "#34C759" }}>
                <Check size={12} /> AI enabled — a sparkle tab is now in your dock
              </div>
            )}
          </div>
        )}
      </div>

      <div className="h-8" />
    </div>
  );
}

function ThemeChip({ active, onClick, icon, label, testid }) {
  return (
    <button
      onClick={onClick}
      data-testid={testid}
      className="tap py-3 rounded-2xl flex flex-col items-center gap-1 font-semibold text-sm transition"
      style={active ? { background: "var(--accent-soft)", color: "var(--accent)" } : { color: "var(--grid-text-2)" }}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}
