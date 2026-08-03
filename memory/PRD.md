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
- **P1** Real NFL data source (SportsDataIO adapter behind `nfl_data.py` interface).
- **P1** Confetti / haptic-style feedback on favorite-team win.
- **P2** AI can render tables of players (not just charts).
- **P2** Weekly picks / matchup previews screen.
- **P2** Push-style notifications for live games (in-app banner while browsing).
- **P2** Team profile deep-dive (roster, schedule, injuries).
