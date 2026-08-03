import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

export const api = axios.create({
  baseURL: API,
  withCredentials: true,
});

export const fetchTeams = () => api.get("/nfl/teams").then((r) => r.data);
export const fetchStandings = () => api.get("/nfl/standings").then((r) => r.data);
export const fetchGames = () => api.get("/nfl/games").then((r) => r.data);
export const fetchLeaders = (cat) => api.get(`/nfl/leaders/${cat}`).then((r) => r.data);
export const fetchFunStats = () => api.get("/nfl/fun-stats").then((r) => r.data);

export const me = () => api.get("/auth/me").then((r) => r.data);
export const exchangeSession = (session_id) =>
  api.post("/auth/session", { session_id }).then((r) => r.data);
export const logout = () => api.post("/auth/logout").then((r) => r.data);
export const patchMe = (patch) => api.patch("/auth/me", patch).then((r) => r.data);
