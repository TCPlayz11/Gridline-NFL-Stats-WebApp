# Gridline — PRD

## Problem statement
Mobile-first NFL stats web app with an iOS-native look, floating frosted-glass tab bar, colorful playful UI, and a built-in AI assistant that can render inline charts. Intended for "Add to Home Screen" on iOS as a PWA.

## User personas
- **NFL fan (guest)** — browses scores, standings, leaders, comparisons without account.
- **Signed-in fan** — same, plus persistent favorite team + theme preference + AI history.

## Core requirements (static)
- 5-tab floating dock: Home, Scores, Leaders, Compare, AI.
- iOS visual language: #F2F2F7 background, white rounded cards, soft shadows, Poppins/Inter, iOS system colors.
- 32 NFL teams; default favorite = Patriots (NE); switchable.
- AI assistant (Claude Sonnet 4.6) answers only from the dataset, renders inline Recharts via `[CHART]{...}[/CHART]` tag.
- Emergent-managed Google Auth. Guest-friendly (login optional).
- Data adapter layer (`nfl_data.py`) so a real NFL API can replace mocks without UI change.
- PWA manifest + apple-touch icons + `apple-mobile-web-app-capable`.

## What's been implemented (2026-02-03)
- Backend: FastAPI + Mongo. Endpoints: `/api/nfl/{teams,standings,games,leaders/{cat},fun-stats}`, `/api/auth/{session,me,logout}` + `PATCH /auth/me`, `/api/ai/chat` (SSE stream, Claude Sonnet 4.6).
- Realistic mock dataset (32 teams, current standings, 8 games incl. 2 live, top 10 in 3 stat categories, fun stat computation).
- Frontend: React 19 + react-router-dom v7, Poppins/Inter, Tailwind + shadcn tokens.
  - Home (greeting, favorite team hero, live game card, fun stat scroll, quick links)
  - Scores (segmented filter, live pulsing indicator, mock live score updates every 6s)
  - Leaders (Passing/Rushing/Receiving, medal top-3)
  - Compare (any 2 teams, bar chart, stat cards)
  - Assistant (streaming chat, iMessage bubbles, inline charts, starter prompts)
  - Settings (Google sign-in/out, theme = light/dark/team-colors, favorite team grid)
  - Login page + AuthCallback handling `#session_id=` fragment
- PWA manifest, apple-touch meta, floating dock with animated glow.
- data-testid on all major interactive elements.

## Backlog / next
- **P1** Standings page (division-by-division table view).
- **P1** Playoff Picture grid (who's in / who's out) once regular season starts.
- **P1** Player Watch / Fav Player Alerts (milestone toasts).
- **P1** Real SportsDataIO adapter behind existing X-Stat-Source header interface.
- **P2** Compare Historical (year picker on Player Compare).
- **P2** Career Stats toggle on Player profile.
- **P2** Recent Searches pre-fill.
- **P2** Deploy Guide In Settings.
- **P2** iOS Splash Screen.
- **P2** Team History Ribbon on player profiles.
- **P2** Confetti / haptic feedback on favorite-team win.
- **P2** Refactor: remove dead `/app/backend/nfl_data.py` mock data, split `server.py` into a dedicated NFL router.

## Changelog (append newest)
- **2026-02-04** — Added **Standings** page (`/standings`, `Standings.jsx`). Division-by-division tables per conference (AFC/NFC toggle), year picker (Auto + last 5 seasons), favorite-team row highlighted with team gradient, green/red point differential, fallback note when offseason forces previous-season data. Reachable from Home via a "Standings ›" link on the "Around the league" section header.
- **2026-02-04** — Added **This Week's Stars** on Home. New endpoint `GET /api/nfl/weekly-stars` pulls top passing / rushing / receiving performances from the latest completed slate (walks back through postseason → regular season during offseason). Card links to player profile, shows headshot + team + full stat line (e.g. "27/43, 295 YDS, 2 TD, 2 INT"). Removed the "Live scores" and "Stat leaders" QuickLink buttons from Home (bottom dock already covers those). Label formats postseason rounds by name (Wild Card / Divisional / Conference Championship / Pro Bowl / Super Bowl) instead of "Playoffs Week N".
