// Pick a team accent color that reads on the current theme background.
// isDark = true when the app background is dark (dark mode) OR when the surface behind text is dark.
export function readableTeamColor(team, isDark = false) {
  if (!team) return "#007AFF";
  const p = luminance(team.primary);
  const s = luminance(team.secondary);
  if (isDark) {
    // On dark bg, prefer the lighter color
    return p > s ? team.primary : team.secondary;
  }
  // On light bg, prefer the darker color
  return p < s ? team.primary : team.secondary;
}

function luminance(hex) {
  if (!hex) return 0.5;
  const h = hex.replace("#", "");
  const r = parseInt(h.substring(0, 2), 16) / 255;
  const g = parseInt(h.substring(2, 4), 16) / 255;
  const b = parseInt(h.substring(4, 6), 16) / 255;
  // Rec. 709
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
