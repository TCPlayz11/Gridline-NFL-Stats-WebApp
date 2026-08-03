"""ESPN unofficial NFL feed adapter.
Falls back to mock data when ESPN returns empty (offseason)."""
import httpx
import asyncio
import time
from typing import Optional
from nfl_data import (
    TEAMS,
    team_by_id,
    standings_full as mock_standings,
    games_enriched as mock_games,
    LEADERS as MOCK_LEADERS,
    fun_stats as mock_fun_stats,
)

ESPN_SCOREBOARD = "https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard"
ESPN_STANDINGS = "https://site.api.espn.com/apis/v2/sports/football/nfl/standings"
ESPN_LEADERS = "https://site.api.espn.com/apis/site/v2/sports/football/nfl/leaders"

# ESPN uses some slightly different abbreviations
ABBR_MAP = {"WSH": "WAS", "LA": "LAR"}

_cache: dict = {}
_CACHE_TTL = 15  # seconds


async def _get_json(url: str, params: Optional[dict] = None):
    key = f"{url}?{params}"
    now = time.time()
    if key in _cache and now - _cache[key][0] < _CACHE_TTL:
        return _cache[key][1]
    try:
        async with httpx.AsyncClient(timeout=10.0) as hc:
            r = await hc.get(url, params=params)
            if r.status_code == 200:
                data = r.json()
                _cache[key] = (now, data)
                return data
    except Exception:
        pass
    return None


def _team(abbr: str):
    abbr = ABBR_MAP.get(abbr, abbr)
    return team_by_id(abbr)


async def espn_games():
    data = await _get_json(ESPN_SCOREBOARD)
    if not data or not data.get("events"):
        return mock_games()
    games = []
    for i, ev in enumerate(data["events"]):
        try:
            comp = ev["competitions"][0]
            competitors = comp["competitors"]
            home = next(c for c in competitors if c["homeAway"] == "home")
            away = next(c for c in competitors if c["homeAway"] == "away")
            st = ev["status"]["type"]
            state = st.get("state", "pre")  # pre | in | post
            status = {"pre": "SCHEDULED", "in": "LIVE", "post": "FINAL"}.get(state, "SCHEDULED")
            quarter = ""
            clock = ""
            if state == "in":
                period = ev["status"].get("period", 0)
                quarter = f"Q{period}" if period else ""
                clock = ev["status"].get("displayClock", "")
            elif state == "pre":
                clock = st.get("shortDetail", "")
            elif state == "post":
                quarter = "F"
            home_team = _team(home["team"]["abbreviation"])
            away_team = _team(away["team"]["abbreviation"])
            if not home_team or not away_team:
                continue
            games.append({
                "id": ev.get("id", f"e{i}"),
                "home": home_team["id"],
                "away": away_team["id"],
                "home_score": int(home.get("score") or 0),
                "away_score": int(away.get("score") or 0),
                "status": status,
                "quarter": quarter,
                "clock": clock,
                "home_team": home_team,
                "away_team": away_team,
            })
        except Exception:
            continue
    return games if games else mock_games()


async def espn_standings():
    data = await _get_json(ESPN_STANDINGS)
    if not data or not data.get("children"):
        return mock_standings()
    entries = []
    total_games = 0
    for conf in data["children"]:
        for e in conf.get("standings", {}).get("entries", []):
            abbr = e["team"].get("abbreviation")
            t = _team(abbr)
            if not t:
                continue
            stats = {s["name"]: s for s in e["stats"]}
            wins = int(float(stats.get("wins", {}).get("value", 0)))
            losses = int(float(stats.get("losses", {}).get("value", 0)))
            pf = int(float(stats.get("pointsFor", {}).get("value", 0)))
            pa = int(float(stats.get("pointsAgainst", {}).get("value", 0)))
            streak = stats.get("streak", {}).get("displayValue", "-")
            games = wins + losses
            total_games += games
            entries.append({
                **t,
                "wins": wins,
                "losses": losses,
                "pf": pf,
                "pa": pa,
                "diff": pf - pa,
                "streak": streak if streak and streak != "-" else "—",
                "win_pct": round(wins / games, 3) if games else 0,
                "ppg": round(pf / games, 1) if games else 0,
                "papg": round(pa / games, 1) if games else 0,
            })
    # If everyone is 0-0 (offseason), fall back to mock so the UI feels alive
    if total_games == 0:
        return mock_standings()
    return entries if entries else mock_standings()


async def espn_leaders(category: str):
    """ESPN leaders endpoint is empty in offseason; fall back to mock."""
    cat_map = {"passing": "passingYards", "rushing": "rushingYards", "receiving": "receivingYards"}
    data = await _get_json(ESPN_LEADERS)
    if data and data.get("leaders", {}).get("categories"):
        target = cat_map.get(category)
        for c in data["leaders"]["categories"]:
            if c.get("name") == target:
                rows = []
                for i, l in enumerate(c.get("leaders", [])[:10]):
                    ath = l.get("athlete", {})
                    tm = l.get("team", {})
                    t = _team(tm.get("abbreviation", ""))
                    if not t:
                        continue
                    rows.append({
                        "rank": i + 1,
                        "name": ath.get("displayName", ""),
                        "team": t["id"],
                        "yds": int(float(l.get("value", 0))),
                        "team_info": t,
                    })
                if rows:
                    return rows
    # Fall back to mock (already enriched with team_info by caller)
    return None


async def espn_fun_stats():
    st = await espn_standings()
    if not st:
        return None
    by_diff = sorted(st, key=lambda x: -x["diff"])
    by_offense = sorted(st, key=lambda x: -x["ppg"])
    by_defense = sorted(st, key=lambda x: x["papg"])

    def streak_num(s):
        try:
            return int(s[1:]) if s and s[0] == "W" else 0
        except Exception:
            return 0

    by_streak = sorted(st, key=lambda x: -streak_num(x["streak"]))
    out = [
        {"label": "Best point differential", "value": f"+{by_diff[0]['diff']}", "team": by_diff[0]["abbr"], "team_info": by_diff[0], "accent": "blue"},
        {"label": "Longest win streak", "value": by_streak[0]["streak"] if streak_num(by_streak[0]["streak"]) else "—", "team": by_streak[0]["abbr"], "team_info": by_streak[0], "accent": "orange"},
        {"label": "Top scoring offense", "value": f"{by_offense[0]['ppg']} PPG", "team": by_offense[0]["abbr"], "team_info": by_offense[0], "accent": "pink"},
        {"label": "Stingiest defense", "value": f"{by_defense[0]['papg']} PA/G", "team": by_defense[0]["abbr"], "team_info": by_defense[0], "accent": "green"},
    ]
    return out
