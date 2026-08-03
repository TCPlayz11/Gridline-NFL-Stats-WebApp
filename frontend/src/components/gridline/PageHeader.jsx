import { Link, useLocation, useNavigate } from "react-router-dom";
import { Settings as SettingsIcon, Search, X } from "lucide-react";

export default function PageHeader({ eyebrow, title, accent = "#007AFF", right, showSearch = false }) {
  const location = useLocation();
  const navigate = useNavigate();
  const onSettings = location.pathname === "/settings";

  const settingsClick = (e) => {
    if (onSettings) {
      e.preventDefault();
      // If there's history, go back; else go home
      if (window.history.length > 1) navigate(-1);
      else navigate("/");
    }
  };

  return (
    <div className="flex items-start justify-between px-5 pt-6 pb-3">
      <div>
        {eyebrow && (
          <div className="team-hero-eyebrow text-[11px] font-semibold uppercase tracking-[0.14em] mb-1" style={{ color: accent }}>
            {eyebrow}
          </div>
        )}
        <h1 className="team-hero-title font-display text-[32px] leading-none font-bold" style={{ color: "var(--grid-text)" }} data-testid="page-title">
          {title}
        </h1>
      </div>
      <div className="flex items-center gap-2">
        {right}
        {showSearch && !onSettings && (
          <Link
            to="/search"
            data-testid="search-link"
            className="team-hero-icon tap w-10 h-10 rounded-full flex items-center justify-center"
            style={{ background: "var(--grid-surface)", boxShadow: "0 4px 14px rgba(0,0,0,0.06)" }}
          >
            <Search size={18} color="var(--grid-text)" />
          </Link>
        )}
        <Link
          to="/settings"
          onClick={settingsClick}
          data-testid={onSettings ? "settings-close" : "settings-link"}
          aria-label={onSettings ? "Close settings" : "Open settings"}
          className="team-hero-icon tap w-10 h-10 rounded-full flex items-center justify-center"
          style={{ background: "var(--grid-surface)", boxShadow: "0 4px 14px rgba(0,0,0,0.06)" }}
        >
          {onSettings ? <X size={18} color="var(--grid-text)" /> : <SettingsIcon size={18} color="var(--grid-text)" />}
        </Link>
      </div>
    </div>
  );
}
