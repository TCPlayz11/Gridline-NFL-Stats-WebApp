"""
Backend integration tests for Gridline NFL PWA.

Iteration 2 updates:
- AI /api/ai/chat endpoint has been REMOVED; verify 404/405 response.
- ESPN unofficial NFL feed is now the primary data source with mock fallback.
- Root should advertise source='espn+mock-fallback'.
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
        assert "NE" in ids and "KC" in ids


class TestNflGames:
    """Games come from real ESPN scoreboard.
    During offseason we expect >= 1 game (preseason schedule, e.g. CAR @ ARI).
    Must NOT return the mock 8-game payload (which had exactly 2 LIVE games).
    """

    def test_games_returns_espn_data(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/nfl/games")
        assert r.status_code == 200
        games = r.json()
        assert isinstance(games, list)
        assert len(games) >= 1
        # Guard against mock signature (8 games, exactly 2 LIVE) — this would mean ESPN is dead.
        live = [g for g in games if g["status"] == "LIVE"]
        if len(games) == 8 and len(live) == 2:
            pytest.fail("Games endpoint appears to be serving mock data — ESPN feed not reaching backend")

        for g in games:
            assert g.get("home_team") is not None
            assert g.get("away_team") is not None
            assert isinstance(g["home_team"].get("abbr"), str) and len(g["home_team"]["abbr"]) > 0
            assert isinstance(g["away_team"].get("abbr"), str) and len(g["away_team"]["abbr"]) > 0
            assert g["status"] in {"SCHEDULED", "LIVE", "FINAL"}
            assert "id" in g and "home" in g and "away" in g


class TestNflStandings:
    def test_standings_returns_32_with_derived_fields(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/nfl/standings")
        assert r.status_code == 200
        data = r.json()
        assert isinstance(data, list)
        # ESPN offseason -> falls back to mock 32
        assert len(data) == 32
        required = {"wins", "losses", "ppg", "papg", "diff", "win_pct", "streak", "pf", "pa"}
        for row in data:
            assert required.issubset(row.keys()), f"missing keys in {row}"
            assert isinstance(row["ppg"], (int, float))
            assert isinstance(row["papg"], (int, float))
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
        # /api/auth/logout should be idempotent and not error even without a session
        r = requests.post(f"{BASE_URL}/api/auth/logout")
        assert r.status_code == 200
        assert r.json().get("ok") is True


# ---------- AI endpoint removal ----------
class TestAiRemoved:
    def test_ai_chat_post_not_found(self):
        r = requests.post(
            f"{BASE_URL}/api/ai/chat",
            json={"message": "hi", "favorite_team": "NE"},
            headers={"Content-Type": "application/json"},
        )
        # AI feature was removed — must be 404 or 405
        assert r.status_code in (404, 405), f"expected 404/405, got {r.status_code}: {r.text[:200]}"

    def test_ai_chat_get_not_found(self):
        r = requests.get(f"{BASE_URL}/api/ai/chat")
        assert r.status_code in (404, 405)
