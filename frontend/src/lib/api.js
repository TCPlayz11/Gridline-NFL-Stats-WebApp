import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

export const api = axios.create({
  baseURL: API,
  withCredentials: true,
});

// Attach the user's preferred stat source + key on every NFL data call.
api.interceptors.request.use((config) => {
  try {
    const src = localStorage.getItem("gridline-stat-source") || "espn";
    config.headers = config.headers || {};
    config.headers["X-Stat-Source"] = src;
    if (src !== "espn") {
      const key = localStorage.getItem("gridline-stat-key-" + src);
      if (key) config.headers["X-Stat-Key"] = key;
    }
  } catch (_e) { /* ignore */ }
  return config;
});

export const fetchTeams = () => api.get("/nfl/teams").then((r) => r.data);
export const fetchStandings = () => api.get("/nfl/standings").then((r) => r.data);
export const fetchGames = (params) => api.get("/nfl/games", { params }).then((r) => r.data);
export const fetchLeaders = (cat, year, metric = "yds") =>
  api.get(`/nfl/leaders/${cat}`, { params: { ...(year ? { year } : {}), metric } }).then((r) => r.data);
export const fetchFunStats = () => api.get("/nfl/fun-stats").then((r) => r.data);
export const fetchWeeklyStars = () => api.get("/nfl/weekly-stars").then((r) => r.data);
export const fetchTeamDetail = (id) => api.get(`/nfl/team/${id}`).then((r) => r.data);
export const searchPlayers = (q) => api.get(`/nfl/players/search`, { params: { q } }).then((r) => r.data);
export const fetchPlayer = (id, year) => api.get(`/nfl/players/${id}`, { params: year ? { year } : {} }).then((r) => r.data);
export const fetchStandingsYear = (year) => api.get("/nfl/standings", { params: year ? { year } : {} }).then((r) => r.data);

export const me = () => api.get("/auth/me").then((r) => r.data);
export const exchangeSession = (session_id) =>
  api.post("/auth/session", { session_id }).then((r) => r.data);
export const logout = () => api.post("/auth/logout").then((r) => r.data);
export const patchMe = (patch) => api.patch("/auth/me", patch).then((r) => r.data);
