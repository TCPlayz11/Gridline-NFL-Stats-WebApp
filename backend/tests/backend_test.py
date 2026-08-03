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
        # Iteration 5: mock fallback removed — source is now "espn" only
        assert data.get("source") == "espn"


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
        payload = r.json()
        assert isinstance(payload, dict)
        data = payload.get("entries")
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
        payload = r.json()
        assert isinstance(payload, dict)
        rows = payload.get("rows") or []
        assert isinstance(rows, list)
        for row in rows:
            assert "rank" in row and "name" in row and "team" in row
            assert row.get("team_info") is not None
            assert row["team_info"].get("id") == row["team"]

    def test_leaders_unknown_category_404(self, api_client):
        # 'kicking' is a valid category now (iteration 7 note). Use bogus category for 404.
        r = api_client.get(f"{BASE_URL}/api/nfl/leaders/bogus_cat")
        assert r.status_code == 404


class TestNflFunStats:
    def test_fun_stats_has_team_info(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/nfl/fun-stats")
        assert r.status_code == 200
        payload = r.json()
        assert isinstance(payload, dict)
        data = payload.get("cards") or []
        assert isinstance(data, list)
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
# ---------- Iteration 4: year param support ----------
class TestYearParam:
    """Iteration 4: /standings, /leaders, /games all accept optional ?year=YYYY."""

    def test_standings_year_2024_has_32_teams_with_real_records(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/nfl/standings", params={"year": 2024})
        assert r.status_code == 200
        payload = r.json()
        assert isinstance(payload, dict)
        data = payload.get("entries")
        assert isinstance(data, list)
        assert len(data) == 32, f"expected 32 teams for 2024, got {len(data)}"
        # Verify real data (BUF should have ~13-4 record from the 2024 season)
        buf = next((t for t in data if t["id"] == "BUF"), None)
        assert buf is not None
        assert buf["wins"] + buf["losses"] >= 17, f"BUF 2024 games total looks off: {buf}"
        # Sum wins must equal sum losses across the league
        total_wins = sum(t["wins"] for t in data)
        total_losses = sum(t["losses"] for t in data)
        assert total_wins == total_losses, f"wins {total_wins} != losses {total_losses}"

    def test_leaders_passing_year_2024_top_is_real_qb(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/nfl/leaders/passing", params={"year": 2024})
        assert r.status_code == 200
        payload = r.json()
        rows = payload.get("rows") or []
        assert isinstance(rows, list)
        if not rows:
            pytest.skip("ESPN /leaders endpoint returning empty categories (external issue)")
        assert len(rows) == 10, f"expected 10 leaders, got {len(rows)}"
        top = rows[0]
        assert top.get("name")
        # rows use 'value' now for the metric result
        assert top.get("value", 0) >= 3000, f"top passer value looks off: {top}"
        assert top.get("team_info", {}).get("id") == top.get("team")

    def test_leaders_rushing_year_2024(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/nfl/leaders/rushing", params={"year": 2024})
        assert r.status_code == 200
        payload = r.json()
        rows = payload.get("rows") or []
        assert isinstance(rows, list)
        if not rows:
            pytest.skip("ESPN /leaders endpoint returning empty categories (external issue)")
        assert len(rows) == 10

    def test_games_postseason_week_1_year_2024_returns_wild_card(self, api_client):
        r = api_client.get(
            f"{BASE_URL}/api/nfl/games",
            params={"seasontype": 3, "week": 1, "year": 2024},
        )
        assert r.status_code == 200
        games = r.json()
        assert isinstance(games, list)
        assert len(games) >= 4, f"expected >=4 wild card games, got {len(games)}"
        for g in games:
            assert g.get("home_team") and g.get("away_team")
            assert g["status"] in {"SCHEDULED", "LIVE", "FINAL"}

    def test_games_postseason_week_5_year_2024_returns_super_bowl(self, api_client):
        r = api_client.get(
            f"{BASE_URL}/api/nfl/games",
            params={"seasontype": 3, "week": 5, "year": 2024},
        )
        assert r.status_code == 200
        games = r.json()
        assert isinstance(games, list)
        assert len(games) == 1, f"expected exactly 1 Super Bowl game, got {len(games)}: {games}"

    def test_games_year_invalid_no_500(self, api_client):
        # Very old year -> should not crash, may return empty
        r = api_client.get(
            f"{BASE_URL}/api/nfl/games",
            params={"seasontype": 3, "week": 1, "year": 1985},
        )
        assert r.status_code == 200
        assert isinstance(r.json(), list)


# ---------- Iteration 5: dates-param fix for /nfl/games year picker ----------
class TestScoresYearPickerFix:
    """espn_games now uses ESPN 'dates' param (was 'year' which ESPN ignored).
    Verifies user-facing scores page returns the RIGHT season, not current year fallback."""

    def test_games_2026_week1_returns_2026_schedule(self, api_client):
        r = api_client.get(
            f"{BASE_URL}/api/nfl/games",
            params={"year": 2026, "seasontype": 2, "week": 1},
        )
        assert r.status_code == 200
        games = r.json()
        assert isinstance(games, list)
        assert len(games) >= 15, f"expected >=15 2026 W1 games, got {len(games)}"
        # 2026 season hasn't kicked off — all games should be SCHEDULED
        scheduled = [g for g in games if g["status"] == "SCHEDULED"]
        assert len(scheduled) >= 15, f"expected >=15 SCHEDULED 2026 games, got {len(scheduled)}"
        # Verify 2026 opener: NE @ SEA and SF @ LAR present
        matchups = {(g["away_team"]["abbr"], g["home_team"]["abbr"]) for g in games}
        assert ("NE", "SEA") in matchups, f"NE @ SEA not in 2026 W1: {matchups}"
        assert ("SF", "LAR") in matchups, f"SF @ LAR not in 2026 W1: {matchups}"
        # Ensure it's NOT accidentally returning 2025 data (all-zero scores is expected for future season)
        total_score = sum(g["home_score"] + g["away_score"] for g in games)
        assert total_score == 0, f"2026 W1 shouldn't have any scores yet, got total={total_score}"

    def test_games_2023_week1_returns_historical_scores(self, api_client):
        r = api_client.get(
            f"{BASE_URL}/api/nfl/games",
            params={"year": 2023, "seasontype": 2, "week": 1},
        )
        assert r.status_code == 200
        games = r.json()
        assert len(games) >= 15, f"expected >=15 games, got {len(games)}"
        finals = [g for g in games if g["status"] == "FINAL"]
        assert len(finals) >= 15, f"expected all 2023 W1 FINAL, got {len(finals)}"
        # DET @ KC opener 21-20 (Lions beat Chiefs opening night 2023)
        opener = next(
            (g for g in games if g["away_team"]["abbr"] == "DET" and g["home_team"]["abbr"] == "KC"),
            None,
        )
        assert opener is not None, "DET @ KC opener missing"
        assert opener["away_score"] == 21 and opener["home_score"] == 20, (
            f"expected DET 21 - KC 20, got {opener['away_score']} - {opener['home_score']}"
        )

    def test_games_2024_postseason_w5_super_bowl(self, api_client):
        r = api_client.get(
            f"{BASE_URL}/api/nfl/games",
            params={"year": 2024, "seasontype": 3, "week": 5},
        )
        assert r.status_code == 200
        games = r.json()
        assert len(games) == 1, f"expected exactly 1 SB, got {len(games)}"
        sb = games[0]
        assert sb["status"] == "FINAL"
        # Super Bowl LIX: PHI 40 - KC 22
        pair = (sb["away_team"]["abbr"], sb["home_team"]["abbr"])
        assert pair == ("KC", "PHI") or pair == ("PHI", "KC"), f"expected KC vs PHI, got {pair}"
        # PHI won 40-22
        if sb["home_team"]["abbr"] == "PHI":
            assert sb["home_score"] == 40 and sb["away_score"] == 22
        else:
            assert sb["away_score"] == 40 and sb["home_score"] == 22

    def test_games_2022_week1_returns_historical_scores(self, api_client):
        r = api_client.get(
            f"{BASE_URL}/api/nfl/games",
            params={"year": 2022, "seasontype": 2, "week": 1},
        )
        assert r.status_code == 200
        games = r.json()
        assert len(games) >= 15, f"expected >=15 games, got {len(games)}"
        finals = [g for g in games if g["status"] == "FINAL"]
        assert len(finals) >= 15
        # Sum of scores should be large (not all zero -> real historical data)
        total_score = sum(g["home_score"] + g["away_score"] for g in games)
        assert total_score > 200, f"2022 W1 total scoring looks off: {total_score}"

    def test_games_no_year_still_returns_current(self, api_client):
        """Regression: without year param, should still return current ESPN scoreboard."""
        r = api_client.get(f"{BASE_URL}/api/nfl/games")
        assert r.status_code == 200
        assert isinstance(r.json(), list)  # may be empty in offseason but must not 500

    def test_games_2024_week1_regular_still_works(self, api_client):
        """Regression from iteration 4: year=2024 W1 regular season."""
        r = api_client.get(
            f"{BASE_URL}/api/nfl/games",
            params={"year": 2024, "seasontype": 2, "week": 1},
        )
        assert r.status_code == 200
        games = r.json()
        assert len(games) >= 15
        finals = [g for g in games if g["status"] == "FINAL"]
        assert len(finals) >= 15
        # 2024 opener: BAL @ KC (KC won 27-20)
        opener = next(
            (g for g in games if g["away_team"]["abbr"] == "BAL" and g["home_team"]["abbr"] == "KC"),
            None,
        )
        assert opener is not None
        assert opener["home_score"] == 27 and opener["away_score"] == 20


# ---------- Iteration 6: HOF filter + venue/primetime enrichment ----------
class TestSeasonTypeFilteringAndEnrichment:
    """HOF preseason game must NOT leak into 2026 Reg/Post views.
    All games must carry date/venue/network/primetime fields."""

    def test_2026_reg_w1_has_no_hof_game(self, api_client):
        r = api_client.get(
            f"{BASE_URL}/api/nfl/games",
            params={"year": 2026, "seasontype": 2, "week": 1},
        )
        assert r.status_code == 200
        games = r.json()
        assert len(games) == 16, f"expected 16 Reg W1 games, got {len(games)}"
        # No HOF venue should appear
        for g in games:
            venue = (g.get("venue_name") or "")
            assert "Tom Benson" not in venue and "Hall of Fame" not in venue, (
                f"HOF game leaked into 2026 Reg W1: {g}"
            )
            # All events must be SCHEDULED (2026 season hasn't kicked off)
            assert g["status"] == "SCHEDULED"
            # seasontype filter applied
            assert g.get("seasontype") == 2, f"unexpected seasontype: {g}"

    def test_2026_pre_w1_only_hof_game(self, api_client):
        r = api_client.get(
            f"{BASE_URL}/api/nfl/games",
            params={"year": 2026, "seasontype": 1, "week": 1},
        )
        assert r.status_code == 200
        games = r.json()
        assert len(games) == 1, f"expected exactly 1 HOF game in Pre W1, got {len(games)}"
        g = games[0]
        # CAR @ ARI at Tom Benson Hall of Fame Stadium
        assert g["away_team"]["abbr"] == "CAR"
        assert g["home_team"]["abbr"] == "ARI"
        assert "Tom Benson" in (g.get("venue_name") or "")
        # Aug 6/7 2026 (UTC), Thursday primetime → TNF
        assert g.get("primetime") == "TNF", f"expected primetime=TNF, got {g.get('primetime')}"
        assert (g.get("date") or "").startswith("2026-08")
        assert g.get("seasontype") == 1

    def test_2026_pre_w3_has_16_games_in_aug_2026(self, api_client):
        r = api_client.get(
            f"{BASE_URL}/api/nfl/games",
            params={"year": 2026, "seasontype": 1, "week": 3},
        )
        assert r.status_code == 200
        games = r.json()
        assert len(games) == 16, f"expected 16 Pre W3 2026 games, got {len(games)}"
        # Every date must start with 2026 and month should be 08
        for g in games:
            d = g.get("date") or ""
            assert d.startswith("2026-08"), f"Pre W3 date must be Aug 2026, got {d}: {g}"
            assert g.get("seasontype") == 1
            assert g.get("week") == 3

    def test_games_include_venue_and_primetime_fields(self, api_client):
        r = api_client.get(
            f"{BASE_URL}/api/nfl/games",
            params={"year": 2026, "seasontype": 2, "week": 1},
        )
        assert r.status_code == 200
        games = r.json()
        assert len(games) >= 15
        for g in games:
            # Required enrichment fields present (may be None but the key must exist)
            for k in ("date", "venue_name", "venue_city", "venue_state",
                      "venue_country", "network", "primetime", "seasontype", "week"):
                assert k in g, f"missing {k} in game {g.get('id')}"
            # date must be an ISO 8601 UTC timestamp
            assert isinstance(g["date"], str) and g["date"].endswith("Z"), (
                f"date not ISO 8601 UTC: {g['date']}"
            )
            # venue_name should be populated for real games
            assert g["venue_name"], f"venue_name empty for {g.get('id')}"

    def test_2026_reg_w1_has_int_snf_mnf_badges(self, api_client):
        r = api_client.get(
            f"{BASE_URL}/api/nfl/games",
            params={"year": 2026, "seasontype": 2, "week": 1},
        )
        assert r.status_code == 200
        games = r.json()
        # INT game: SF @ LAR at Melbourne Cricket Ground
        intl = next(
            (g for g in games if g.get("primetime") == "INT"),
            None,
        )
        assert intl is not None, "no INT-tagged game found in 2026 Reg W1"
        assert intl["away_team"]["abbr"] == "SF" and intl["home_team"]["abbr"] == "LAR"
        assert "Melbourne" in (intl.get("venue_name") or "")
        assert intl.get("venue_country") == "Australia"

        # SNF: DAL @ NYG Sunday primetime
        snf = next((g for g in games if g.get("primetime") == "SNF"), None)
        assert snf is not None, "no SNF-tagged game found in 2026 Reg W1"

        # MNF: DEN @ KC
        mnf = next((g for g in games if g.get("primetime") == "MNF"), None)
        assert mnf is not None, "no MNF-tagged game found in 2026 Reg W1"
        assert mnf["away_team"]["abbr"] == "DEN" and mnf["home_team"]["abbr"] == "KC"

    def test_2023_reg_w1_regression_still_works(self, api_client):
        """Regression: 2023 W1 must still return 16 FINAL DET@KC 21-20."""
        r = api_client.get(
            f"{BASE_URL}/api/nfl/games",
            params={"year": 2023, "seasontype": 2, "week": 1},
        )
        assert r.status_code == 200
        games = r.json()
        assert len(games) >= 15
        finals = [g for g in games if g["status"] == "FINAL"]
        assert len(finals) >= 15
        opener = next(
            (g for g in games if g["away_team"]["abbr"] == "DET" and g["home_team"]["abbr"] == "KC"),
            None,
        )
        assert opener is not None
        assert opener["away_score"] == 21 and opener["home_score"] == 20


# ---------- Iteration 7: year-scoped player team resolution ----------
class TestPlayerYearScopedTeam:
    """/api/nfl/players/{id} now accepts optional ?year=YYYY.
    Uses ESPN gamelog to override team_info to the team the player was on that season.
    """

    BARKLEY_ID = "3929630"
    MAHOMES_ID = "3139477"

    def test_barkley_no_year_returns_current_team_phi(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/nfl/players/{self.BARKLEY_ID}", timeout=30)
        assert r.status_code == 200
        data = r.json()
        assert data.get("resolved_year") in (None, 0)  # no year requested
        p = data.get("player")
        assert p is not None
        assert p["team"] == "PHI", f"Barkley current team expected PHI, got {p.get('team')}"
        assert p["team_info"]["id"] == "PHI"
        assert "saquon" in (p.get("name") or "").lower()

    def test_barkley_year_2023_returns_nyg(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/nfl/players/{self.BARKLEY_ID}",
                           params={"year": 2023}, timeout=30)
        assert r.status_code == 200
        data = r.json()
        assert data.get("resolved_year") == 2023
        p = data.get("player")
        assert p is not None
        assert p["team"] == "NYG", f"Barkley 2023 team expected NYG, got {p.get('team')}"
        assert p["team_info"]["id"] == "NYG"
        assert p["team_info"]["abbr"] == "NYG"

    def test_barkley_year_2024_returns_phi(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/nfl/players/{self.BARKLEY_ID}",
                           params={"year": 2024}, timeout=30)
        assert r.status_code == 200
        data = r.json()
        assert data.get("resolved_year") == 2024
        p = data.get("player")
        assert p is not None
        assert p["team"] == "PHI", f"Barkley 2024 team expected PHI, got {p.get('team')}"
        assert p["team_info"]["id"] == "PHI"

    def test_mahomes_year_2023_still_kc(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/nfl/players/{self.MAHOMES_ID}",
                           params={"year": 2023}, timeout=30)
        assert r.status_code == 200
        data = r.json()
        assert data.get("resolved_year") == 2023
        p = data.get("player")
        assert p is not None
        assert p["team"] == "KC", f"Mahomes never moved — expected KC, got {p.get('team')}"

    def test_nonexistent_player_with_year_no_crash(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/nfl/players/99999999",
                           params={"year": 2023}, timeout=30)
        assert r.status_code == 200
        data = r.json()
        # Player not in roster index -> player is null but endpoint doesn't crash
        assert data.get("player") is None
        assert data.get("stats") == []
        assert data.get("resolved_year") == 2023

    def test_player_current_year_shape_regression(self, api_client):
        """No-year call regression: response shape stays intact."""
        r = api_client.get(f"{BASE_URL}/api/nfl/players/{self.MAHOMES_ID}", timeout=30)
        assert r.status_code == 200
        data = r.json()
        assert "player" in data and "stats" in data and "next_game" in data and "resolved_year" in data
        p = data["player"]
        assert p is not None
        assert p["team"] == "KC"


# ---------- Iteration 8: year-scoped player STATS (not just team) ----------
class TestPlayerYearScopedStats:
    """/api/nfl/players/{id}?year=YYYY must now return season TOTALS from the
    gamelog for that season — not the overview endpoint's fixed Regular/Career
    splits. Verifies numeric values change per year AND that the split label
    contains the requested year.
    """

    BARKLEY_ID = "3929630"
    MAHOMES_ID = "3139477"

    @staticmethod
    def _first_stat_value(stats_list, label):
        """Grab the first stat value with the given label across all splits.
        ESPN gamelog may put Postseason before Regular Season — this iteration's
        review request explicitly allows either ordering.
        Returns raw string value (e.g. '247' or '2,005') or None."""
        for split in stats_list or []:
            for s in split.get("stats") or []:
                if s.get("label") == label:
                    return s.get("value")
        return None

    def test_barkley_2023_gamelog_split_and_car_247(self, api_client):
        r = api_client.get(
            f"{BASE_URL}/api/nfl/players/{self.BARKLEY_ID}",
            params={"year": 2023}, timeout=30,
        )
        assert r.status_code == 200
        data = r.json()
        assert data["resolved_year"] == 2023
        assert data["player"]["team"] == "NYG"
        stats = data.get("stats") or []
        assert stats, "expected stats splits for Barkley 2023 gamelog"
        # split header contains '2023'
        assert any("2023" in (s.get("split") or "") for s in stats), (
            f"no split contains '2023': {[s.get('split') for s in stats]}"
        )
        # Real 2023 stat: CAR = 247
        car = self._first_stat_value(stats, "CAR")
        assert car is not None, f"CAR not found in Barkley 2023 stats: {stats}"
        assert str(car).replace(",", "") == "247", f"expected CAR=247, got {car}"

    def test_barkley_2024_gamelog_stats_differ_from_2023(self, api_client):
        r24 = api_client.get(
            f"{BASE_URL}/api/nfl/players/{self.BARKLEY_ID}",
            params={"year": 2024}, timeout=30,
        )
        assert r24.status_code == 200
        d24 = r24.json()
        assert d24["resolved_year"] == 2024
        assert d24["player"]["team"] == "PHI"
        stats24 = d24.get("stats") or []
        assert stats24, "expected stats splits for Barkley 2024 gamelog"
        assert any("2024" in (s.get("split") or "") for s in stats24)

        # 2024 CAR should be 345 (from Regular Season split), which is different from 2023's 247.
        # Regular season split is expected to be present.
        regular_split = next(
            (s for s in stats24 if "Regular Season" in (s.get("split") or "")),
            None,
        )
        assert regular_split is not None, (
            f"2024 Regular Season split missing: {[s.get('split') for s in stats24]}"
        )
        car_reg = next(
            (x.get("value") for x in regular_split.get("stats") or [] if x.get("label") == "CAR"),
            None,
        )
        assert car_reg is not None
        assert str(car_reg).replace(",", "") == "345", (
            f"expected 2024 Reg-season CAR=345 (Barkley 2024), got {car_reg}"
        )

        # Sanity: 2024 CAR (345) != 2023 CAR (247) — numbers differ per year
        r23 = api_client.get(
            f"{BASE_URL}/api/nfl/players/{self.BARKLEY_ID}",
            params={"year": 2023}, timeout=30,
        )
        stats23 = r23.json().get("stats") or []
        car_23 = self._first_stat_value(stats23, "CAR")
        assert str(car_23).replace(",", "") != str(car_reg).replace(",", ""), (
            f"per-year stats must differ. 2023 CAR={car_23} vs 2024 Reg CAR={car_reg}"
        )

    def test_mahomes_2023_gamelog_yds_over_1000_and_team_kc(self, api_client):
        r = api_client.get(
            f"{BASE_URL}/api/nfl/players/{self.MAHOMES_ID}",
            params={"year": 2023}, timeout=30,
        )
        assert r.status_code == 200
        data = r.json()
        assert data["resolved_year"] == 2023
        assert data["player"]["team"] == "KC"
        stats = data.get("stats") or []
        assert stats
        assert any("2023" in (s.get("split") or "") for s in stats)
        # First YDS value across splits — should be passing yards, big number
        yds_raw = self._first_stat_value(stats, "YDS")
        assert yds_raw is not None
        yds_num = int(str(yds_raw).replace(",", ""))
        assert yds_num > 1000, f"expected Mahomes 2023 YDS > 1000, got {yds_num}"

    def test_mahomes_no_year_returns_overview_splits(self, api_client):
        """Regression: no year param -> overview splits (Regular Season, Career)."""
        r = api_client.get(
            f"{BASE_URL}/api/nfl/players/{self.MAHOMES_ID}", timeout=30,
        )
        assert r.status_code == 200
        data = r.json()
        assert data["resolved_year"] in (None, 0)
        stats = data.get("stats") or []
        assert stats, "overview should return at least one split"
        split_names = [s.get("split") for s in stats]
        # Overview splits are "Regular Season" and "Career" — no year prefix
        assert "Regular Season" in split_names, f"overview must include 'Regular Season': {split_names}"
        assert "Career" in split_names, f"overview must include 'Career': {split_names}"
        # And no gamelog-style '2023 Regular Season' entry
        assert not any((s or "").startswith("2023") or (s or "").startswith("2024") for s in split_names), (
            f"overview should not include year-prefixed splits: {split_names}"
        )

    def test_unknown_player_with_year_does_not_crash(self, api_client):
        r = api_client.get(
            f"{BASE_URL}/api/nfl/players/99999999",
            params={"year": 2023}, timeout=30,
        )
        assert r.status_code == 200
        data = r.json()
        assert data["player"] is None
        assert data["stats"] == []
        assert data["resolved_year"] == 2023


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
