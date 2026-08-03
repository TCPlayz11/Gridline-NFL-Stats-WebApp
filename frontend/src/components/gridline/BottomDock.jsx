import { NavLink, useLocation } from "react-router-dom";
import { Home as HomeIcon, Trophy, BarChart3, Radio, Sparkles } from "lucide-react";
import { motion } from "framer-motion";
import { useApp } from "../../context/AppContext";

const BASE_TABS = [
  { to: "/", label: "Home", icon: HomeIcon, color: "#007AFF", testid: "tab-home" },
  { to: "/scores", label: "Scores", icon: Radio, color: "#FF9500", testid: "tab-scores" },
  { to: "/leaders", label: "Leaders", icon: Trophy, color: "#34C759", testid: "tab-leaders" },
  { to: "/compare", label: "Compare", icon: BarChart3, color: "#AF52DE", testid: "tab-compare" },
];

const AI_TAB = { to: "/ai", label: "AI", icon: Sparkles, color: "#FF2D55", testid: "tab-ai" };

export default function BottomDock() {
  const location = useLocation();
  const { theme, teams, favoriteTeam, anthropicKey } = useApp();
  const teamMode = theme === "team";
  const favTeam = teams.find((t) => t.id === favoriteTeam);
  const teamColor = favTeam?.primary || "#007AFF";

  const list = [...BASE_TABS];
  if (anthropicKey) list.push(AI_TAB);
  const tabs = list.map((t) => (teamMode ? { ...t, color: teamColor } : t));

  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 pointer-events-none">
      <div className="mx-auto max-w-[440px] px-4 pb-5">
        <nav
          data-testid="bottom-dock"
          className="grid-dock rounded-full flex items-center justify-between px-2 py-2 pointer-events-auto"
        >
          {tabs.map((t) => {
            const active = location.pathname === t.to;
            const Icon = t.icon;
            return (
              <NavLink
                key={t.to}
                to={t.to}
                data-testid={t.testid}
                className="tap relative flex-1 flex flex-col items-center justify-center py-2"
              >
                {active && (
                  <motion.span
                    layoutId="dock-active"
                    className="absolute inset-0 mx-1 rounded-full"
                    style={{ background: `${t.color}22`, boxShadow: `0 0 24px ${t.color}55` }}
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                  />
                )}
                <Icon
                  className="relative"
                  size={22}
                  strokeWidth={active ? 2.6 : 2}
                  color={active ? t.color : "#8E8E93"}
                />
                <span
                  className="relative text-[10px] mt-0.5 font-semibold"
                  style={{ color: active ? t.color : "#8E8E93" }}
                >
                  {t.label}
                </span>
              </NavLink>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
