"""ESPN unofficial NFL feed adapter."""
import httpx
import time
import asyncio
import re
from typing import Optional
from nfl_data import TEAMS, team_by_id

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
    if year: params["dates"] = year  # ESPN scoreboard uses 'dates' for season year
    data = await _get_json(f"{ESPN_BASE}/scoreboard", params=params or None)
    if not data or not data.get("events"):
        return []
    games = []
    for i, ev in enumerate(data["events"]):
        try:
            # Filter out stray events with wrong season type when a specific seasontype was requested
            event_st = (ev.get("season") or {}).get("type")
            if seasontype and event_st and event_st != seasontype:
                continue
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

            # Venue + broadcast enrichment
            venue = comp.get("venue") or {}
            venue_addr = venue.get("address") or {}
            broadcasts = comp.get("broadcasts") or []
            network = None
            if broadcasts:
                names = broadcasts[0].get("names") or []
                network = names[0] if names else None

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
                "date": ev.get("date"),  # ISO 8601 UTC
                "venue_name": venue.get("fullName"),
                "venue_city": venue_addr.get("city"),
                "venue_state": venue_addr.get("state"),
                "venue_country": venue_addr.get("country"),
                "network": network,
                "primetime": _primetime_tag(ev.get("date"), venue_addr.get("country")),
                "seasontype": event_st,
                "week": (ev.get("week") or {}).get("number"),
            })
        except Exception:
            continue
    return games


def _primetime_tag(iso_date: Optional[str], country: Optional[str]) -> Optional[str]:
    """Return TNF/SNF/MNF/INT or None based on date + venue country."""
    if country and country.upper() != "USA":
        return "INT"
    if not iso_date:
        return None
    try:
        from datetime import datetime, timezone
        dt_utc = datetime.fromisoformat(iso_date.replace("Z", "+00:00"))
        # Convert to US Eastern (UTC-5 std / UTC-4 dst) — use fixed -5 for simplicity of classification
        et_hour = (dt_utc.hour - 5) % 24
        dow = dt_utc.strftime("%a")
        # Rough day rollover: if UTC hour < 5 the ET date is the previous day
        if dt_utc.hour < 5:
            from datetime import timedelta
            dow = (dt_utc - timedelta(days=1)).strftime("%a")
        if dow == "Thu" and et_hour >= 18:
            return "TNF"
        if dow == "Sun" and et_hour >= 18:
            return "SNF"
        if dow == "Mon" and et_hour >= 18:
            return "MNF"
    except Exception:
        return None
    return None


# ---------- standings ----------
async def espn_standings(year: Optional[int] = None):
    explicit = year is not None
    params = {}
    if year:
        params["season"] = year
    entries = await _fetch_standings_year(params)
    used_year = year or _current_season_year()
    # Silent fallback to most recent completed season if caller didn't pick a year
    if not explicit:
        played = sum(e["wins"] + e["losses"] for e in entries) if entries else 0
        if played == 0:
            for prev in (used_year - 1, used_year - 2):
                fallback = await _fetch_standings_year({"season": prev})
                if fallback and sum(e["wins"] + e["losses"] for e in fallback) > 0:
                    entries = fallback
                    used_year = prev
                    break
    return {"entries": entries, "source_year": used_year}


async def _fetch_standings_year(params):
    data = await _get_json(f"https://site.api.espn.com/apis/v2/sports/football/nfl/standings", params=params or None, ttl=60)
    if not data or not data.get("children"):
        return []
    entries = []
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
    return entries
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
        return entries
    return entries


# ---------- leaders ----------
ESPN_TEAM_ID_TO_ABBR = {
    "22": "ARI", "1": "ATL", "33": "BAL", "2": "BUF", "29": "CAR", "3": "CHI",
    "4": "CIN", "5": "CLE", "6": "DAL", "7": "DEN", "8": "DET", "9": "GB",
    "34": "HOU", "11": "IND", "30": "JAX", "12": "KC", "13": "LV", "24": "LAC",
    "14": "LAR", "15": "MIA", "16": "MIN", "17": "NE", "18": "NO", "19": "NYG",
    "20": "NYJ", "21": "PHI", "23": "PIT", "25": "SF", "26": "SEA", "27": "TB",
    "10": "TEN", "28": "WSH",
}


async def _resolve_ref(ref: str):
    """Fetch an ESPN $ref URL and return JSON."""
    if not ref:
        return None
    # Normalize
    url = ref if ref.startswith("http") else "https:" + ref if ref.startswith("//") else "https://sports.core.api.espn.com" + ref
    return await _get_json(url, ttl=3600)


async def espn_leaders(category: str, year: Optional[int] = None, metric: str = "yds"):
    # metric selects the ESPN stat category to fetch based on category
    CATS = {
        ("passing", "yds"):    "passingYards",
        ("passing", "td"):     "passingTouchdowns",
        ("passing", "rating"): "quarterbackRating",
        ("rushing", "yds"):    "rushingYards",
        ("rushing", "td"):     "rushingTouchdowns",
        ("receiving", "yds"):  "receivingYards",
        ("receiving", "td"):   "receivingTouchdowns",
        ("receiving", "rec"):  "receptions",
        ("kicking", "totalPoints"): "totalPoints",
        ("defense", "sacks"):   "sacks",
        ("defense", "tackles"): "totalTackles",
        ("defense", "int"):     "interceptions",
        ("defense", "pd"):      "passesDefended",
        ("punting", "puntYds"): "puntYards",
    }
    target = CATS.get((category, metric))
    if not target:
        return None
    explicit = year is not None
    y = year or _current_season_year()
    rows = await _fetch_leaders(target, y, metric)
    used_year = y
    if not rows and not explicit:
        for prev in (y - 1, y - 2):
            rows = await _fetch_leaders(target, prev, metric)
            if rows:
                used_year = prev
                break
    if not rows:
        return None
    return {"rows": rows, "source_year": used_year, "metric": metric}


async def _fetch_leaders(target: str, year: int, metric: str = "yds"):
    url = f"http://sports.core.api.espn.com/v2/sports/football/leagues/nfl/seasons/{year}/types/2/leaders?limit=10"
    data = await _get_json(url, ttl=3600)
    if not data:
        return None
    cat = next((c for c in data.get("categories", []) if c.get("name") == target), None)
    if not cat or not cat.get("leaders"):
        return None

    leaders = cat["leaders"][:10]

    async def fetch_row(i, l):
        ath_ref = (l.get("athlete") or {}).get("$ref")
        team_ref = (l.get("team") or {}).get("$ref")
        team_id_num = None
        if team_ref:
            m = re.search(r"/teams/(\d+)", team_ref)
            if m:
                team_id_num = m.group(1)
        abbr = ESPN_TEAM_ID_TO_ABBR.get(team_id_num) if team_id_num else None
        t = _team(abbr) if abbr else None
        ath = await _resolve_ref(ath_ref) if ath_ref else None
        name = (ath or {}).get("displayName") or (ath or {}).get("fullName") or ""
        player_id = (ath or {}).get("id")
        raw_value = l.get("value", 0)
        try:
            value = int(float(raw_value)) if metric != "rating" else round(float(raw_value), 1)
        except Exception:
            value = raw_value
        return {
            "rank": i + 1,
            "name": name,
            "team": t["id"] if t else None,
            "value": value,
            "team_info": t,
            "player_id": str(player_id) if player_id else None,
        }

    rows = await asyncio.gather(*[fetch_row(i, l) for i, l in enumerate(leaders)])
    rows = [r for r in rows if r["team"] and r["name"]]
    return rows if rows else None


def _current_season_year() -> int:
    """NFL season year — season year rolls over in August."""
    from datetime import datetime
    now = datetime.now()
    return now.year if now.month >= 8 else now.year - 1


# ---------- fun stats ----------
async def espn_fun_stats():
    result = await espn_standings()
    st = result.get("entries", []) if isinstance(result, dict) else result
    if not st:
        return None
    games_played = sum(x["wins"] + x["losses"] for x in st)
    if games_played == 0:
        return []
    source_year = result.get("source_year") if isinstance(result, dict) else None
    by_diff = sorted(st, key=lambda x: -x["diff"])
    by_offense = sorted(st, key=lambda x: -x["ppg"])
    by_defense = sorted(st, key=lambda x: x["papg"])

    def streak_num(s):
        try:
            return int(s[1:]) if s and s[0] == "W" else 0
        except Exception:
            return 0

    by_streak = sorted(st, key=lambda x: -streak_num(x["streak"]))
    return {
        "source_year": source_year,
        "cards": [
            {"label": "Best point differential", "value": f"+{by_diff[0]['diff']}", "team": by_diff[0]["abbr"], "team_info": by_diff[0], "accent": "blue"},
            {"label": "Longest win streak", "value": by_streak[0]["streak"] if streak_num(by_streak[0]["streak"]) else "—", "team": by_streak[0]["abbr"], "team_info": by_streak[0], "accent": "orange"},
            {"label": "Top scoring offense", "value": f"{by_offense[0]['ppg']} PPG", "team": by_offense[0]["abbr"], "team_info": by_offense[0], "accent": "pink"},
            {"label": "Stingiest defense", "value": f"{by_defense[0]['papg']} PA/G", "team": by_defense[0]["abbr"], "team_info": by_defense[0], "accent": "green"},
        ]
    }


# ---------- weekly stars ----------
_STAR_CATS = {
    "passingYards":  {"label": "PASS YDS", "unit": "YDS", "accent": "blue"},
    "rushingYards":  {"label": "RUSH YDS", "unit": "YDS", "accent": "orange"},
    "receivingYards":{"label": "REC YDS",  "unit": "YDS", "accent": "purple"},
}


def _stars_from_scoreboard(data: dict):
    """Pull top individual performers from the leaders list on each completed game."""
    if not data or not data.get("events"):
        return None
    completed = [e for e in data["events"] if (e.get("status") or {}).get("type", {}).get("state") == "post"]
    if not completed:
        return None
    by_cat: dict = {k: [] for k in _STAR_CATS}
    for ev in completed:
        comp = (ev.get("competitions") or [{}])[0]
        for cat in comp.get("leaders") or []:
            name = cat.get("name")
            if name not in _STAR_CATS:
                continue
            for l in cat.get("leaders") or []:
                try:
                    val = float(l.get("value") or 0)
                except Exception:
                    val = 0
                ath = l.get("athlete") or {}
                pos = ((ath.get("position") or {}).get("abbreviation")) or None
                hs = ath.get("headshot")
                head = hs if isinstance(hs, str) else (hs.get("href") if isinstance(hs, dict) else None)
                # Team id can be on the leader or on the athlete
                team_id = None
                lt = l.get("team") or {}
                if lt.get("id"):
                    team_id = str(lt["id"])
                elif (ath.get("team") or {}).get("id"):
                    team_id = str(ath["team"]["id"])
                team_abbr = ESPN_TEAM_ID_TO_ABBR.get(team_id) if team_id else (lt.get("abbreviation"))
                by_cat[name].append({
                    "value": val,
                    "display": l.get("displayValue") or "",
                    "player": ath.get("displayName") or ath.get("fullName") or "",
                    "player_id": str(ath.get("id")) if ath.get("id") is not None else None,
                    "position": pos,
                    "headshot": head,
                    "team_abbr": team_abbr,
                })
    stars = []
    for name, meta in _STAR_CATS.items():
        rows = by_cat.get(name) or []
        if not rows:
            continue
        top = max(rows, key=lambda r: r["value"])
        if top["value"] <= 0 or not top["player"]:
            continue
        team_info = _team(top["team_abbr"]) if top["team_abbr"] else None
        stars.append({
            "category": meta["label"],
            "accent": meta["accent"],
            "value": int(top["value"]),
            "unit": meta["unit"],
            "line": top["display"],  # e.g. "27/43, 295 YDS, 2 TD, 2 INT"
            "player": top["player"],
            "player_id": top["player_id"],
            "position": top["position"],
            "headshot": top["headshot"],
            "team_info": team_info,
        })
    if not stars:
        return None
    season = data.get("season") or {}
    week = data.get("week") or {}
    return {
        "stars": stars,
        "season_year": season.get("year"),
        "season_type": season.get("type"),
        "week": week.get("number"),
    }


async def espn_weekly_stars():
    """Top passing / rushing / receiving performances from the most recent completed slate."""
    # 1) Current scoreboard — works during in-season
    live = await _get_json(f"{ESPN_BASE}/scoreboard", ttl=60)
    result = _stars_from_scoreboard(live) if live else None
    if result:
        return result

    # 2) Offseason fallback: walk back through recent playoffs then regular season
    y = _current_season_year()
    for target in (y, y - 1):
        # Postseason: Super Bowl=5, ConfChamp=3, Divisional=2, WildCard=1 (ESPN uses 1..5 skipping bye)
        for wk in (5, 4, 3, 2, 1):
            data = await _get_json(f"{ESPN_BASE}/scoreboard", params={"dates": target, "seasontype": 3, "week": wk}, ttl=3600)
            result = _stars_from_scoreboard(data) if data else None
            if result:
                return result
        # Regular season weeks
        for wk in range(18, 0, -1):
            data = await _get_json(f"{ESPN_BASE}/scoreboard", params={"dates": target, "seasontype": 2, "week": wk}, ttl=3600)
            result = _stars_from_scoreboard(data) if data else None
            if result:
                return result
    return None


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


async def espn_player_detail(player_id: str, year: Optional[int] = None):
    idx = await _build_roster_index()
    base = next((p for p in idx if str(p["id"]) == str(player_id)), None)
    base = dict(base) if base else None
    stats_out = []
    next_game = None

    if year:
        # Use gamelog for that season — gives correct team AND season totals
        gl = await _get_json(
            f"{ESPN_WEB}/common/v3/sports/football/nfl/athletes/{player_id}/gamelog",
            params={"season": year}, ttl=3600,
        )
        try:
            if gl:
                # Team for that season (from first event)
                events = gl.get("events") or {}
                if isinstance(events, dict) and events and base:
                    first_event = next(iter(events.values()))
                    hist_abbr = (first_event.get("team") or {}).get("abbreviation")
                    hist_team = _team(hist_abbr) if hist_abbr else None
                    if hist_team:
                        base["team"] = hist_team["id"]
                        base["team_info"] = hist_team
                # Season totals
                labels = gl.get("labels", []) or []
                names = gl.get("names", []) or []
                display_names = gl.get("displayNames", []) or []
                for st in gl.get("seasonTypes", []) or []:
                    summary = (st.get("summary") or {}).get("stats") or []
                    if not summary:
                        continue
                    totals = summary[0].get("stats") or []
                    row = []
                    for i, v in enumerate(totals):
                        row.append({
                            "label": labels[i] if i < len(labels) else "",
                            "name": names[i] if i < len(names) else "",
                            "displayName": display_names[i] if i < len(display_names) else "",
                            "value": v,
                        })
                    stats_out.append({"split": st.get("displayName") or f"{year} Season", "stats": row})
        except Exception:
            pass
    else:
        # Current: use overview endpoint for its regular-season + career splits
        data = await _get_json(f"{ESPN_WEB}/common/v3/sports/football/nfl/athletes/{player_id}/overview", ttl=300)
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
                next_game = {"name": ng.get("shortName") or ng.get("name"), "date": ng.get("date")}

    return {"player": base, "stats": stats_out, "next_game": next_game, "resolved_year": year}
