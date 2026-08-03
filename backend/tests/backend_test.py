"""
Backend integration tests for Gridline NFL PWA.

Covers:
- NFL data endpoints (teams, standings, games, leaders, fun-stats)
- Auth guard endpoints (/api/auth/me, PATCH /api/auth/me)
- AI streaming endpoint (/api/ai/chat) using SSE
"""

import json
import os
import re

import httpx
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL") or "https://gridline-ai.preview.emergentagent.com"
BASE_URL = BASE_URL.rstrip("/")


# ---------- Fixtures ----------
@pytest.fixture(scope="session")
def api_client():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


# ---------- NFL data endpoints ----------
class TestNflData:
    def test_root_health(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/")
        assert r.status_code == 200
        data = r.json()
        assert data.get("status") == "ok"
        assert data.get("app") == "Gridline"

    def test_teams_returns_32(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/nfl/teams")
        assert r.status_code == 200
        teams = r.json()
        assert isinstance(teams, list)
        assert len(teams) == 32
        # sanity: each team has required keys
        required = {"id", "name", "city", "conference", "division", "primary", "secondary", "abbr"}
        for t in teams:
            assert required.issubset(t.keys()), f"missing keys in {t}"
        # NE and KC must exist
        ids = {t["id"] for t in teams}
        assert "NE" in ids and "KC" in ids

    def test_standings_returns_32_with_derived_fields(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/nfl/standings")
        assert r.status_code == 200
        data = r.json()
        assert isinstance(data, list)
        assert len(data) == 32
        required = {"wins", "losses", "ppg", "papg", "diff", "win_pct", "streak"}
        for row in data:
            assert required.issubset(row.keys()), f"missing keys in {row}"
            assert isinstance(row["ppg"], (int, float))
            assert isinstance(row["papg"], (int, float))
            assert row["diff"] == row["pf"] - row["pa"]
            assert 0 <= row["win_pct"] <= 1

    def test_games_returns_8_with_2_live(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/nfl/games")
        assert r.status_code == 200
        games = r.json()
        assert isinstance(games, list)
        assert len(games) == 8
        live = [g for g in games if g["status"] == "LIVE"]
        assert len(live) == 2
        for g in games:
            assert g.get("home_team") is not None
            assert g.get("away_team") is not None
            assert "id" in g and "home" in g and "away" in g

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
    def test_me_without_auth_401(self, api_client):
        # Use fresh session to guarantee no cookies
        r = requests.get(f"{BASE_URL}/api/auth/me")
        assert r.status_code == 401

    def test_patch_me_without_auth_401(self, api_client):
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


# ---------- AI streaming ----------
def _consume_sse(url: str, payload: dict, timeout: float = 90.0):
    """Consume SSE stream, return (deltas concatenated, done_flag, error_msg)."""
    deltas = []
    done = False
    err = None
    with httpx.stream("POST", url, json=payload, timeout=timeout) as r:
        assert r.status_code == 200, f"HTTP {r.status_code}: {r.text[:400]}"
        # Content-type header should indicate event-stream
        ctype = r.headers.get("content-type", "")
        assert "text/event-stream" in ctype, f"unexpected content-type {ctype}"
        buffer = ""
        for chunk in r.iter_text():
            if not chunk:
                continue
            buffer += chunk
            while "\n\n" in buffer:
                part, buffer = buffer.split("\n\n", 1)
                for line in part.splitlines():
                    if not line.startswith("data:"):
                        continue
                    data = line[5:].strip()
                    if not data:
                        continue
                    try:
                        j = json.loads(data)
                    except json.JSONDecodeError:
                        continue
                    if "delta" in j:
                        deltas.append(j["delta"])
                    if j.get("done"):
                        done = True
                    if "error" in j:
                        err = j["error"]
                if done or err:
                    break
            if done or err:
                break
    return "".join(deltas), done, err


class TestAIChat:
    def test_ai_chat_chart_question_streams_and_has_chart(self):
        """Question that should produce a [CHART] tag."""
        text, done, err = _consume_sse(
            f"{BASE_URL}/api/ai/chat",
            {"message": "Rank the top 5 QBs by touchdowns", "favorite_team": "NE"},
            timeout=120.0,
        )
        assert err is None, f"stream error: {err}"
        assert done is True, "stream did not signal done"
        assert len(text) > 20, f"reply too short: {text!r}"
        # Must contain a [CHART]...[/CHART] block with valid JSON
        m = re.search(r"\[CHART\](.+?)\[/CHART\]", text, re.DOTALL)
        assert m, f"no [CHART] block in reply: {text!r}"
        chart = json.loads(m.group(1))
        assert chart.get("type") in ("bar", "line")
        assert isinstance(chart.get("data"), list) and len(chart["data"]) > 0
        for pt in chart["data"]:
            assert "name" in pt and "value" in pt

    def test_ai_chat_out_of_scope_acknowledges(self):
        """Unrelated question — the AI should acknowledge it cannot answer."""
        text, done, err = _consume_sse(
            f"{BASE_URL}/api/ai/chat",
            {"message": "What's the weather in Paris?", "favorite_team": "NE"},
            timeout=90.0,
        )
        assert err is None, f"stream error: {err}"
        assert done is True
        assert len(text) > 5
        low = text.lower()
        # Should indicate it can't answer (limited to dataset / NFL only)
        keywords = ["can't", "cannot", "can only", "only", "nfl", "stat", "dataset", "not", "don't", "no idea", "sorry"]
        assert any(k in low for k in keywords), f"unexpected reply: {text!r}"
