import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { me, patchMe, fetchTeams } from "../lib/api";

const AppContext = createContext(null);

const THEME_KEY = "gridline-theme";
const FAV_KEY = "gridline-favorite";
const AI_KEY = "gridline-anthropic-key";
const FAV_PLAYERS_KEY = "gridline-fav-players";
const TZ_KEY = "gridline-timezone";
const STAT_SOURCE_KEY = "gridline-stat-source";
const STAT_KEY_PREFIX = "gridline-stat-key-";

export const STAT_SOURCES = [
  { id: "espn",         label: "ESPN (default)",  free: true,  needsKey: false, url: null,
    note: "Free, unofficial. Most complete for the money — currently wired up." },
  { id: "sportsdataio", label: "SportsDataIO",    free: false, needsKey: true,
    url: "https://sportsdata.io/developers/api-documentation/nfl",
    note: "Paid; industry standard live feed. Ships in a future update." },
  { id: "apisports",    label: "API-Sports NFL",  free: true,  needsKey: true,
    url: "https://api-sports.io/documentation/nfl/v1",
    note: "Free tier (100 req/day). Ships in a future update." },
  { id: "sportradar",   label: "SportRadar",      free: false, needsKey: true,
    url: "https://developer.sportradar.com/football/reference/nfl-overview",
    note: "Enterprise-grade. Ships in a future update." },
  { id: "mysports",     label: "MySportsFeeds",   free: true,  needsKey: true,
    url: "https://www.mysportsfeeds.com/data-feeds/api-docs/",
    note: "Free tier for non-commercial. Ships in a future update." },
];

export function AppProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loadingUser, setLoadingUser] = useState(true);
  const [favoriteTeam, setFavoriteTeamState] = useState(localStorage.getItem(FAV_KEY) || "NE");
  const [theme, setThemeState] = useState(localStorage.getItem(THEME_KEY) || "light");
  const [teams, setTeams] = useState([]);
  const [anthropicKey, setAnthropicKeyState] = useState(localStorage.getItem(AI_KEY) || "");
  const [favoritePlayers, setFavoritePlayersState] = useState(() => {
    try { return JSON.parse(localStorage.getItem(FAV_PLAYERS_KEY) || "[]"); }
    catch { return []; }
  });
  const [timezone, setTimezoneState] = useState(localStorage.getItem(TZ_KEY) || "America/New_York");
  const [statSource, setStatSourceState] = useState(localStorage.getItem(STAT_SOURCE_KEY) || "espn");
  const [statKeys, setStatKeysState] = useState(() => {
    const out = {};
    STAT_SOURCES.forEach((s) => {
      const v = localStorage.getItem(STAT_KEY_PREFIX + s.id);
      if (v) out[s.id] = v;
    });
    return out;
  });

  useEffect(() => {
    fetchTeams().then(setTeams).catch(() => {});
  }, []);

  useEffect(() => {
    if (window.location.hash?.includes("session_id=")) {
      setLoadingUser(false);
      return;
    }
    me()
      .then((u) => {
        setUser(u);
        if (u?.favorite_team) {
          setFavoriteTeamState(u.favorite_team);
          localStorage.setItem(FAV_KEY, u.favorite_team);
        }
        if (u?.theme) {
          setThemeState(u.theme);
          localStorage.setItem(THEME_KEY, u.theme);
        }
      })
      .catch(() => setUser(null))
      .finally(() => setLoadingUser(false));
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-theme", theme === "dark" ? "dark" : theme === "team" ? "team" : "light");
    if (theme === "team") {
      const t = teams.find((x) => x.id === favoriteTeam);
      if (t) {
        root.style.setProperty("--accent", t.primary);
        root.style.setProperty("--accent-2", t.secondary);
        root.style.setProperty("--accent-soft", hexToRgba(t.primary, 0.14));
        root.style.setProperty("--accent-tint", hexToRgba(t.primary, 0.08));
      }
    } else {
      root.style.setProperty("--accent", "#007AFF");
      root.style.setProperty("--accent-2", "#AF52DE");
      root.style.setProperty("--accent-soft", "rgba(0,122,255,0.12)");
      root.style.setProperty("--accent-tint", "rgba(0,122,255,0.0)");
    }
  }, [theme, favoriteTeam, teams]);

  const setFavoriteTeam = useCallback(async (teamId) => {
    setFavoriteTeamState(teamId);
    localStorage.setItem(FAV_KEY, teamId);
    if (user) {
      try { const updated = await patchMe({ favorite_team: teamId }); setUser(updated); }
      catch (_e) { /* ignore */ }
    }
  }, [user]);

  const setTheme = useCallback(async (t) => {
    setThemeState(t);
    localStorage.setItem(THEME_KEY, t);
    if (user) {
      try { const updated = await patchMe({ theme: t }); setUser(updated); }
      catch (_e) { /* ignore */ }
    }
  }, [user]);

  const setAnthropicKey = useCallback((key) => {
    const trimmed = (key || "").trim();
    if (trimmed) localStorage.setItem(AI_KEY, trimmed);
    else localStorage.removeItem(AI_KEY);
    setAnthropicKeyState(trimmed);
  }, []);

  const togglePlayerFavorite = useCallback((player) => {
    setFavoritePlayersState((prev) => {
      const exists = prev.find((p) => String(p.id) === String(player.id));
      let next;
      if (exists) next = prev.filter((p) => String(p.id) !== String(player.id));
      else next = [...prev, {
        id: player.id, name: player.name, team: player.team,
        team_info: player.team_info, position: player.position, headshot: player.headshot,
      }];
      localStorage.setItem(FAV_PLAYERS_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const isPlayerFavorited = useCallback((id) =>
    favoritePlayers.some((p) => String(p.id) === String(id)),
    [favoritePlayers]
  );

  const setTimezone = useCallback((tz) => {
    setTimezoneState(tz);
    localStorage.setItem(TZ_KEY, tz);
  }, []);

  const setStatSource = useCallback((src) => {
    setStatSourceState(src);
    localStorage.setItem(STAT_SOURCE_KEY, src);
  }, []);

  const setStatKey = useCallback((src, key) => {
    setStatKeysState((prev) => {
      const next = { ...prev };
      const trimmed = (key || "").trim();
      if (trimmed) {
        next[src] = trimmed;
        localStorage.setItem(STAT_KEY_PREFIX + src, trimmed);
      } else {
        delete next[src];
        localStorage.removeItem(STAT_KEY_PREFIX + src);
      }
      return next;
    });
  }, []);

  return (
    <AppContext.Provider
      value={{
        user, setUser, loadingUser,
        favoriteTeam, setFavoriteTeam,
        theme, setTheme,
        teams,
        anthropicKey, setAnthropicKey,
        favoritePlayers, togglePlayerFavorite, isPlayerFavorited,
        timezone, setTimezone,
        statSource, setStatSource,
        statKeys, setStatKey,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export const useApp = () => useContext(AppContext);

function hexToRgba(hex, alpha) {
  const h = hex.replace("#", "");
  const r = parseInt(h.substring(0, 2), 16);
  const g = parseInt(h.substring(2, 4), 16);
  const b = parseInt(h.substring(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}
