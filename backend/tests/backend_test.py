"""
Backend integration tests for Gridline NFL PWA — Iteration 3.

New capabilities under test:
  - GET /api/nfl/players/search?q=...
  - GET /api/nfl/players/{id}
  - GET /api/nfl/team/{id}
  - GET /api/nfl/games with seasontype + week
  - POST /api/ai/chat requires X-Anthropic-Key header (402 without)

Existing (regression):
  - Root health / source
  - Teams, Standings, Leaders, Fun stats
  - Auth guards (401 / 400)
"""

import os
import pytest
import requests

BASE_URL = os.environ["REACT_APP_BACKEND_URL"].rstrip("/")


# ---------- Fixtures ----------
@pytest.fixture(scope="session")
def api_client():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


# ---------- Root / health ----------
class TestRoot:
    def test_root_health_and_source(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/")
        assert r.status_code == 200
        data = r.json()
        assert data.get("status") == "ok"
        assert data.get("app") == "Gridline"
        assert data.get("source") == "espn+mock-fallback"


# ---------- NFL data endpoints ----------
class TestNflTeams:
    def test_teams_returns_32(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/nfl/teams")
        assert r.status_code == 200
        teams = r.json()
        assert isinstance(teams, list)
        assert len(teams) == 32
        required = {"id", "name", "city", "conference", "division", "primary", "secondary", "abbr"}
        for t in teams:
            assert required.issubset(t.keys()), f"missing keys in {t}"
        ids = {t["id"] for t in teams}
        assert "NE" in ids and "KC" in ids and "BAL" in ids


class TestNflGames:
    """Games come from real ESPN scoreboard.
    Must NOT return the mock 8-game 2-LIVE payload (that signals ESPN unreachable)."""

    def test_games_returns_espn_data(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/nfl/games")
        assert r.status_code == 200
        games = r.json()
        assert isinstance(games, list)
        assert len(games) >= 1
        live = [g for g in games if g["status"] == "LIVE"]
        if len(games) == 8 and len(live) == 2:
            pytest.fail("Games endpoint appears to be serving mock data — ESPN feed not reaching backend")
        for g in games:
            assert g.get("home_team") and g.get("away_team")
            assert isinstance(g["home_team"].get("abbr"), str)
            assert g["status"] in {"SCHEDULED", "LIVE", "FINAL"}
            assert "id" in g and "home" in g and "away" in g

    def test_games_with_seasontype_and_week(self, api_client):
        # Preseason week 1 — should return SOMETHING (past preseason) or empty list — must not 500
        r = api_client.get(f"{BASE_URL}/api/nfl/games", params={"seasontype": 1, "week": 1})
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_games_regular_season_week_1(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/nfl/games", params={"seasontype": 2, "week": 1})
        assert r.status_code == 200
        games = r.json()
        assert isinstance(games, list)
        # Regular season week 1 should have real ESPN games (historic or current)
        # If ESPN unreachable it returns [] for parametrized calls (not mock), which is acceptable.


class TestNflStandings:
    def test_standings_returns_32_with_derived_fields(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/nfl/standings")
        assert r.status_code == 200
        data = r.json()
        assert isinstance(data, list)
        assert len(data) == 32
        required = {"wins", "losses", "ppg", "papg", "diff", "win_pct", "streak", "pf", "pa"}
        for row in data:
            assert required.issubset(row.keys())
            assert row["diff"] == row["pf"] - row["pa"]
            assert 0 <= row["win_pct"] <= 1


class TestNflLeaders:
    @pytest.mark.parametrize("cat", ["passing", "rushing", "receiving"])
    def test_leaders_returns_10_with_team_info(self, api_client, cat):
        r = api_client.get(f"{BASE_URL}/api/nfl/leaders/{cat}")
        assert r.status_code == 200
        rows = r.json()
        assert isinstance(rows, list)
        assert len(rows) == 10
        for row in rows:
            assert "rank" in row and "name" in row and "team" in row
            assert row.get("team_info") is not None
            assert row["team_info"].get("id") == row["team"]

    def test_leaders_unknown_category_404(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/nfl/leaders/kicking")
        assert r.status_code == 404


class TestNflFunStats:
    def test_fun_stats_has_team_info(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/nfl/fun-stats")
        assert r.status_code == 200
        data = r.json()
        assert isinstance(data, list)
        assert len(data) > 0
        for fs in data:
            assert "label" in fs and "value" in fs and "team" in fs
            assert fs.get("team_info") is not None
            assert fs["team_info"].get("id") == fs["team"]


# ---------- NEW: Team deep dive ----------
class TestNflTeamDetail:
    def test_team_detail_ne(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/nfl/team/NE")
        assert r.status_code == 200
        data = r.json()
        # Structure checks
        assert "team" in data and data["team"]["id"] == "NE"
        assert "roster" in data
        assert "schedule" in data
        assert "injuries" in data
        assert isinstance(data["roster"], list)
        assert isinstance(data["schedule"], list)
        assert isinstance(data["injuries"], list)
        # ESPN roster should return ~53+ players (allow >=40 for offseason variability)
        assert len(data["roster"]) >= 40, f"expected >=40 roster entries, got {len(data['roster'])}"
        # Schedule ~17 regular season + preseason + postseason
        assert len(data["schedule"]) >= 10, f"expected >=10 schedule entries, got {len(data['schedule'])}"
        # Sample roster player shape
        sample = data["roster"][0]
        for k in ("id", "name", "position"):
            assert k in sample

    def test_team_detail_unknown_returns_404(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/nfl/team/ZZZ")
        assert r.status_code == 404


# ---------- NEW: Player search ----------
class TestPlayerSearch:
    def test_search_mahomes_finds_patrick(self, api_client):
        # First call warms the roster index across all 32 teams — allow generous time
        r = api_client.get(f"{BASE_URL}/api/nfl/players/search", params={"q": "mahomes"}, timeout=30)
        assert r.status_code == 200
        results = r.json()
        assert isinstance(results, list)
        assert len(results) >= 1, "expected at least one Mahomes result"
        # Find Patrick Mahomes specifically
        pm = next((p for p in results if "patrick" in (p.get("name") or "").lower()), None)
        assert pm is not None, f"Patrick Mahomes not found in results: {[p.get('name') for p in results]}"
        assert pm.get("position") == "QB"
        assert pm.get("team") == "KC"
        assert pm.get("team_info", {}).get("id") == "KC"
        assert pm.get("id") is not None
        # Save id for player detail test
        pytest._patrick_mahomes_id = str(pm["id"])
        pytest._patrick_mahomes_headshot = pm.get("headshot")

    def test_search_empty_query_returns_empty_list(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/nfl/players/search", params={"q": ""})
        assert r.status_code == 200
        assert r.json() == []

    def test_search_gibberish_returns_empty_list(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/nfl/players/search", params={"q": "xyzzz123qqq"})
        assert r.status_code == 200
        results = r.json()
        assert isinstance(results, list)
        assert len(results) == 0

    def test_search_missing_q_param(self, api_client):
        # FastAPI should return 422 for missing required q
        r = api_client.get(f"{BASE_URL}/api/nfl/players/search")
        assert r.status_code == 422


# ---------- NEW: Player detail ----------
class TestPlayerDetail:
    def test_player_detail_patrick_mahomes(self, api_client):
        pid = getattr(pytest, "_patrick_mahomes_id", None)
        if not pid:
            # Warm the index and grab id if the search test was skipped
            r0 = api_client.get(f"{BASE_URL}/api/nfl/players/search", params={"q": "mahomes"}, timeout=30)
            assert r0.status_code == 200
            pm = next((p for p in r0.json() if "patrick" in (p.get("name") or "").lower()), None)
            assert pm is not None
            pid = str(pm["id"])

        r = api_client.get(f"{BASE_URL}/api/nfl/players/{pid}", timeout=30)
        assert r.status_code == 200
        data = r.json()
        assert "player" in data and "stats" in data and "next_game" in data
        # Player object comes from roster index
        p = data["player"]
        assert p is not None
        assert "patrick" in (p.get("name") or "").lower()
        assert p.get("team_info") is not None
        # stats is a list; may be empty in offseason but shape must be right when present
        assert isinstance(data["stats"], list)
        for split in data["stats"]:
            assert "split" in split
            assert isinstance(split.get("stats"), list)


# ---------- NEW: AI chat requires user Anthropic key ----------
class TestAiChatOwnKey:
    def test_ai_chat_without_key_returns_402(self):
        r = requests.post(
            f"{BASE_URL}/api/ai/chat",
            json={"message": "hi", "favorite_team": "NE"},
            headers={"Content-Type": "application/json"},
        )
        assert r.status_code == 402, f"expected 402, got {r.status_code}: {r.text[:200]}"
        # Message should point user to Settings > Advanced
        body_text = r.text.lower()
        assert "settings" in body_text and "advanced" in body_text, (
            f"402 body should mention Settings/Advanced. Got: {r.text[:300]}"
        )

    def test_ai_chat_get_not_allowed(self):
        # GET on POST endpoint -> 405
        r = requests.get(f"{BASE_URL}/api/ai/chat")
        assert r.status_code in (404, 405)


# ---------- Auth endpoints (guards) ----------
class TestAuthGuards:
    def test_me_without_auth_401(self):
        r = requests.get(f"{BASE_URL}/api/auth/me")
        assert r.status_code == 401

    def test_patch_me_without_auth_401(self):
        r = requests.patch(
            f"{BASE_URL}/api/auth/me",
            json={"favorite_team": "KC"},
            headers={"Content-Type": "application/json"},
        )
        assert r.status_code == 401

    def test_me_with_bad_token_401(self):
        r = requests.get(
            f"{BASE_URL}/api/auth/me",
            headers={"Authorization": "Bearer not-a-real-token"},
        )
        assert r.status_code == 401

    def test_auth_session_missing_id_400(self):
        r = requests.post(
            f"{BASE_URL}/api/auth/session",
            json={},
            headers={"Content-Type": "application/json"},
        )
        assert r.status_code == 400

    def test_auth_logout_without_session_ok(self):
        r = requests.post(f"{BASE_URL}/api/auth/logout")
        assert r.status_code == 200
        assert r.json().get("ok") is True
