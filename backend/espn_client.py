"""ESPN unofficial NFL feed adapter."""
import httpx
import time
import asyncio
from typing import Optional
from nfl_data import (
    TEAMS,
    team_by_id,
    standings_full as mock_standings,
    games_enriched as mock_games,
    LEADERS as MOCK_LEADERS,
    fun_stats as mock_fun_stats,
)

ESPN_BASE = "https://site.api.espn.com/apis/site/v2/sports/football/nfl"
ESPN_WEB = "https://site.web.api.espn.com/apis"

ABBR_MAP = {"WSH": "WAS", "LA": "LAR"}

_cache: dict = {}
_CACHE_TTL = 15
_ROSTER_INDEX: list = []
_ROSTER_INDEX_LOADED_AT: float = 0


async def _get_json(url: str, params: Optional[dict] = None, ttl: int = _CACHE_TTL):
    key = f"{url}?{params}"
    now = time.time()
    if key in _cache and now - _cache[key][0] < ttl:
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


# ---------- games ----------
async def espn_games(week: Optional[int] = None, seasontype: Optional[int] = None, year: Optional[int] = None):
    params = {}
    if week: params["week"] = week
    if seasontype: params["seasontype"] = seasontype
    if year: params["year"] = year
    data = await _get_json(f"{ESPN_BASE}/scoreboard", params=params or None)
    if not data or not data.get("events"):
        return mock_games() if not params else []
    games = []
    for i, ev in enumerate(data["events"]):
        try:
            comp = ev["competitions"][0]
            competitors = comp["competitors"]
            home = next(c for c in competitors if c["homeAway"] == "home")
            away = next(c for c in competitors if c["homeAway"] == "away")
            st = ev["status"]["type"]
            state = st.get("state", "pre")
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
    if not games and not params:
        return mock_games()
    return games


# ---------- standings ----------
async def espn_standings(year: Optional[int] = None):
    params = {}
    if year:
        params["season"] = year
    data = await _get_json(f"https://site.api.espn.com/apis/v2/sports/football/nfl/standings", params=params or None, ttl=60)
    if not data or not data.get("children"):
        return mock_standings() if not year else []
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
    if total_games == 0:
        return mock_standings() if not year else entries
    return entries if entries else (mock_standings() if not year else [])


# ---------- leaders ----------
async def espn_leaders(category: str, year: Optional[int] = None):
    cat_map = {"passing": "passingYards", "rushing": "rushingYards", "receiving": "receivingYards"}
    params = {"season": year} if year else None
    data = await _get_json(f"{ESPN_BASE}/leaders", params=params, ttl=60)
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
    return None


# ---------- fun stats ----------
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
    return [
        {"label": "Best point differential", "value": f"+{by_diff[0]['diff']}", "team": by_diff[0]["abbr"], "team_info": by_diff[0], "accent": "blue"},
        {"label": "Longest win streak", "value": by_streak[0]["streak"] if streak_num(by_streak[0]["streak"]) else "—", "team": by_streak[0]["abbr"], "team_info": by_streak[0], "accent": "orange"},
        {"label": "Top scoring offense", "value": f"{by_offense[0]['ppg']} PPG", "team": by_offense[0]["abbr"], "team_info": by_offense[0], "accent": "pink"},
        {"label": "Stingiest defense", "value": f"{by_defense[0]['papg']} PA/G", "team": by_defense[0]["abbr"], "team_info": by_defense[0], "accent": "green"},
    ]


# ---------- team detail ----------
async def espn_team_detail(team_id: str):
    t = _team(team_id)
    if not t:
        return None
    data = await _get_json(f"{ESPN_BASE}/teams/{team_id}", ttl=60)
    record = None
    next_event = None
    if data:
        team = data.get("team", {})
        recs = team.get("record", {}).get("items", [])
        if recs:
            record = recs[0].get("summary")
        ne = team.get("nextEvent", [])
        if ne:
            e = ne[0]
            comp = (e.get("competitions") or [{}])[0]
            competitors = comp.get("competitors", [])
            next_event = {
                "name": e.get("name"),
                "short": e.get("shortName"),
                "date": e.get("date"),
                "status": comp.get("status", {}).get("type", {}).get("description"),
                "competitors": [
                    {"abbr": c.get("team", {}).get("abbreviation"), "homeAway": c.get("homeAway")}
                    for c in competitors
                ],
            }
    return {"team": t, "record": record, "next_event": next_event}


async def espn_team_roster(team_id: str):
    data = await _get_json(f"{ESPN_BASE}/teams/{team_id}/roster", ttl=300)
    if not data:
        return []
    out = []
    for group in data.get("athletes", []):
        pos_group = group.get("position", "")
        for a in group.get("items", []):
            out.append({
                "id": a.get("id"),
                "name": a.get("displayName"),
                "jersey": a.get("jersey"),
                "position": a.get("position", {}).get("abbreviation") if a.get("position") else "",
                "position_group": pos_group,
                "age": a.get("age"),
                "height": a.get("displayHeight"),
                "weight": a.get("displayWeight"),
                "headshot": (a.get("headshot") or {}).get("href"),
            })
    return out


async def espn_team_schedule(team_id: str):
    data = await _get_json(f"{ESPN_BASE}/teams/{team_id}/schedule", ttl=120)
    if not data:
        return []
    out = []
    for e in data.get("events", []):
        try:
            comp = e.get("competitions", [{}])[0]
            competitors = comp.get("competitors", [])
            home = next((c for c in competitors if c.get("homeAway") == "home"), {})
            away = next((c for c in competitors if c.get("homeAway") == "away"), {})
            st = comp.get("status", {}).get("type", {})
            out.append({
                "id": e.get("id"),
                "week": e.get("week", {}).get("number"),
                "seasontype": e.get("seasonType", {}).get("id"),
                "name": e.get("shortName"),
                "date": e.get("date"),
                "status": st.get("description"),
                "home": _team(home.get("team", {}).get("abbreviation", "")),
                "away": _team(away.get("team", {}).get("abbreviation", "")),
                "home_score": int(home.get("score", {}).get("value") or 0) if isinstance(home.get("score"), dict) else int(home.get("score") or 0),
                "away_score": int(away.get("score", {}).get("value") or 0) if isinstance(away.get("score"), dict) else int(away.get("score") or 0),
                "winner": home.get("winner") and "home" or (away.get("winner") and "away") or None,
            })
        except Exception:
            continue
    return out


async def espn_team_injuries(team_id: str):
    data = await _get_json(f"{ESPN_WEB}/site/v2/sports/football/nfl/teams/{team_id}/injuries", ttl=300)
    if not data:
        return []
    out = []
    for i in data.get("injuries", []):
        a = i.get("athlete", {}) or {}
        out.append({
            "player_id": a.get("id"),
            "name": a.get("displayName"),
            "position": (a.get("position") or {}).get("abbreviation"),
            "status": i.get("status"),
            "type": i.get("type"),
            "detail": i.get("details", {}).get("detail") if isinstance(i.get("details"), dict) else i.get("longComment"),
        })
    return out


# ---------- player search + detail ----------
async def _build_roster_index():
    global _ROSTER_INDEX, _ROSTER_INDEX_LOADED_AT
    if _ROSTER_INDEX and time.time() - _ROSTER_INDEX_LOADED_AT < 3600:
        return _ROSTER_INDEX
    idx = []

    async def fetch(t):
        data = await _get_json(f"{ESPN_BASE}/teams/{t['id']}/roster", ttl=3600)
        if not data:
            return
        for group in data.get("athletes", []):
            for a in group.get("items", []):
                idx.append({
                    "id": a.get("id"),
                    "name": a.get("displayName"),
                    "name_lower": (a.get("displayName") or "").lower(),
                    "jersey": a.get("jersey"),
                    "position": (a.get("position") or {}).get("abbreviation"),
                    "team": t["id"],
                    "team_info": t,
                    "headshot": (a.get("headshot") or {}).get("href"),
                })

    await asyncio.gather(*[fetch(t) for t in TEAMS])
    _ROSTER_INDEX = idx
    _ROSTER_INDEX_LOADED_AT = time.time()
    return idx


async def espn_search_players(q: str, limit: int = 20):
    idx = await _build_roster_index()
    q = (q or "").lower().strip()
    if not q:
        return []
    starts = [p for p in idx if p["name_lower"].startswith(q)]
    contains = [p for p in idx if q in p["name_lower"] and not p["name_lower"].startswith(q)]
    return (starts + contains)[:limit]


async def espn_player_detail(player_id: str):
    idx = await _build_roster_index()
    base = next((p for p in idx if str(p["id"]) == str(player_id)), None)
    data = await _get_json(f"{ESPN_WEB}/common/v3/sports/football/nfl/athletes/{player_id}/overview", ttl=300)
    stats_out = []
    next_game = None
    if data:
        st = data.get("statistics", {}) or {}
        labels = st.get("labels", []) or []
        names = st.get("names", []) or []
        display_names = st.get("displayNames", []) or []
        for split in st.get("splits", []) or []:
            vals = split.get("stats", []) or []
            row = []
            for i, v in enumerate(vals):
                row.append({
                    "label": labels[i] if i < len(labels) else "",
                    "name": names[i] if i < len(names) else "",
                    "displayName": display_names[i] if i < len(display_names) else "",
                    "value": v,
                })
            stats_out.append({"split": split.get("displayName"), "stats": row})
        ng = data.get("nextGame") or {}
        if ng:
            next_game = {
                "name": ng.get("shortName") or ng.get("name"),
                "date": ng.get("date"),
            }
    return {"player": base, "stats": stats_out, "next_game": next_game}
