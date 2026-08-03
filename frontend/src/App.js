import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { AppProvider } from "./context/AppContext";
import Home from "./pages/Home";
import Scores from "./pages/Scores";
import Leaders from "./pages/Leaders";
import Compare from "./pages/Compare";
import Settings from "./pages/Settings";
import Login from "./pages/Login";
import AuthCallback from "./pages/AuthCallback";
import PlayerSearch from "./pages/PlayerSearch";
import PlayerDetail from "./pages/PlayerDetail";
import TeamDetail from "./pages/TeamDetail";
import Assistant from "./pages/Assistant";
import Standings from "./pages/Standings";
import AppShell from "./components/gridline/AppShell";
import { Toaster } from "sonner";
import "./index.css";

function AppRouter() {
  const location = useLocation();
  // REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
  if (location.hash?.includes("session_id=")) {
    return <AuthCallback />;
  }
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route path="/" element={<Home />} />
        <Route path="/scores" element={<Scores />} />
        <Route path="/leaders" element={<Leaders />} />
        <Route path="/compare" element={<Compare />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/search" element={<PlayerSearch />} />
        <Route path="/player/:id" element={<PlayerDetail />} />
        <Route path="/team/:id" element={<TeamDetail />} />
        <Route path="/standings" element={<Standings />} />
        <Route path="/ai" element={<Assistant />} />
      </Route>
      <Route path="/login" element={<Login />} />
    </Routes>
  );
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <AppRouter />
        <Toaster position="top-center" richColors closeButton />
      </BrowserRouter>
    </AppProvider>
  );
}
