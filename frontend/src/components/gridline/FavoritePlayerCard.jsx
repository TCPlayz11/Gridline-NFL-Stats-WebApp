import { Link } from "react-router-dom";
import TeamBadge from "./TeamBadge";

/**
 * Small card showing a favorited player's snapshot for the Home "Around the league" scroll.
 * Fetches the player's latest primary stat lazily via the parent (data comes in as props).
 */
export default function FavoritePlayerCard({ player, stat }) {
  return (
    <Link
      to={`/player/${player.id}`}
      className="tap ios-card p-4 min-w-[210px] shrink-0 block"
      data-testid={`fav-player-card-${player.id}`}
      style={{ background: `linear-gradient(160deg, ${player.team_info?.primary}18, var(--grid-surface))` }}
    >
      <div className="flex items-center gap-2 mb-2">
        {player.headshot ? (
          <img src={player.headshot} alt="" className="w-9 h-9 rounded-full object-cover bg-neutral-100" onError={(e) => { e.target.style.display = 'none'; }} />
        ) : (
          <div className="w-9 h-9 rounded-full bg-neutral-100 flex items-center justify-center text-xs font-bold">{player.name?.[0]}</div>
        )}
        <TeamBadge team={player.team_info} size={26} />
      </div>
      <div className="font-display font-extrabold text-lg leading-tight truncate">{stat?.value || "—"}</div>
      <div className="text-[11px] mt-0.5" style={{ color: "var(--grid-text-2)" }}>{stat?.label || `${player.position || "PLAYER"}`}</div>
      <div className="text-[12px] mt-1 font-semibold truncate">{player.name}</div>
    </Link>
  );
}
