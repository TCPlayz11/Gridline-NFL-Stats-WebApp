export default function TeamBadge({ team, size = 40, showAbbr = true }) {
  if (!team) return null;
  return (
    <div
      className="rounded-2xl flex items-center justify-center font-display font-bold text-white shrink-0"
      style={{
        width: size,
        height: size,
        background: `linear-gradient(135deg, ${team.primary} 0%, ${team.secondary} 100%)`,
        fontSize: size * 0.35,
        boxShadow: `0 6px 16px ${team.primary}55`,
      }}
      data-testid={`team-badge-${team.id}`}
    >
      {showAbbr && team.abbr}
    </div>
  );
}
