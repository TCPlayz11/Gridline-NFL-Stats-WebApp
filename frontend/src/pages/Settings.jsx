import { Link } from "react-router-dom";
import { ChevronLeft, LogOut, Sun, Moon, Palette, Check } from "lucide-react";
import PageHeader from "../components/gridline/PageHeader";
import TeamBadge from "../components/gridline/TeamBadge";
import { useApp } from "../context/AppContext";
import { logout } from "../lib/api";
import { toast } from "sonner";

const DIVISIONS = ["AFC East", "AFC North", "AFC South", "AFC West", "NFC East", "NFC North", "NFC South", "NFC West"];

export default function Settings() {
  const { user, setUser, favoriteTeam, setFavoriteTeam, theme, setTheme, teams } = useApp();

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

  return (
    <div>
      <PageHeader eyebrow="Preferences" title="Settings" accent="#8E8E93" />

      {/* Account */}
      <div className="px-5">
        <div className="ios-card p-4 flex items-center gap-4" data-testid="account-card">
          {user ? (
            <>
              {user.picture ? (
                <img src={user.picture} alt="" className="w-14 h-14 rounded-full object-cover" />
              ) : (
                <div className="w-14 h-14 rounded-full bg-neutral-200 flex items-center justify-center font-display font-bold">
                  {user.name?.[0]}
                </div>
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
        <div className="text-[11px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--grid-text-2)" }}>Theme</div>
        <div className="ios-card p-2 grid grid-cols-3 gap-2" data-testid="theme-picker">
          <ThemeChip active={theme === "light"} onClick={() => setTheme("light")} icon={<Sun size={16} />} label="Light" testid="theme-light" />
          <ThemeChip active={theme === "dark"} onClick={() => setTheme("dark")} icon={<Moon size={16} />} label="Dark" testid="theme-dark" />
          <ThemeChip active={theme === "team"} onClick={() => setTheme("team")} icon={<Palette size={16} />} label="Team" testid="theme-team" />
        </div>
      </div>

      {/* Favorite team */}
      <div className="px-5 mt-6">
        <div className="text-[11px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--grid-text-2)" }}>Favorite team</div>
        <div className="space-y-4" data-testid="favorite-picker">
          {grouped.map((g) => (
            <div key={g.d}>
              <div className="text-[11px] font-semibold px-1 mb-1.5" style={{ color: "var(--grid-text-2)" }}>{g.d}</div>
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
      style={
        active
          ? { background: "var(--accent-soft)", color: "var(--accent)" }
          : { color: "var(--grid-text-2)" }
      }
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}
