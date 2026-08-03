"""Mock NFL dataset — realistic sample data for Gridline.
Structured so it can be swapped for a real NFL API later without UI changes."""

TEAMS = [
    # AFC East
    {"id": "NE", "name": "Patriots", "city": "New England", "conference": "AFC", "division": "East", "primary": "#002244", "secondary": "#C60C30", "abbr": "NE"},
    {"id": "BUF", "name": "Bills", "city": "Buffalo", "conference": "AFC", "division": "East", "primary": "#00338D", "secondary": "#C60C30", "abbr": "BUF"},
    {"id": "MIA", "name": "Dolphins", "city": "Miami", "conference": "AFC", "division": "East", "primary": "#008E97", "secondary": "#FC4C02", "abbr": "MIA"},
    {"id": "NYJ", "name": "Jets", "city": "New York", "conference": "AFC", "division": "East", "primary": "#125740", "secondary": "#FFFFFF", "abbr": "NYJ"},
    # AFC North
    {"id": "BAL", "name": "Ravens", "city": "Baltimore", "conference": "AFC", "division": "North", "primary": "#241773", "secondary": "#9E7C0C", "abbr": "BAL"},
    {"id": "CIN", "name": "Bengals", "city": "Cincinnati", "conference": "AFC", "division": "North", "primary": "#FB4F14", "secondary": "#000000", "abbr": "CIN"},
    {"id": "CLE", "name": "Browns", "city": "Cleveland", "conference": "AFC", "division": "North", "primary": "#311D00", "secondary": "#FF3C00", "abbr": "CLE"},
    {"id": "PIT", "name": "Steelers", "city": "Pittsburgh", "conference": "AFC", "division": "North", "primary": "#FFB612", "secondary": "#101820", "abbr": "PIT"},
    # AFC South
    {"id": "HOU", "name": "Texans", "city": "Houston", "conference": "AFC", "division": "South", "primary": "#03202F", "secondary": "#A71930", "abbr": "HOU"},
    {"id": "IND", "name": "Colts", "city": "Indianapolis", "conference": "AFC", "division": "South", "primary": "#002C5F", "secondary": "#A2AAAD", "abbr": "IND"},
    {"id": "JAX", "name": "Jaguars", "city": "Jacksonville", "conference": "AFC", "division": "South", "primary": "#101820", "secondary": "#D7A22A", "abbr": "JAX"},
    {"id": "TEN", "name": "Titans", "city": "Tennessee", "conference": "AFC", "division": "South", "primary": "#0C2340", "secondary": "#4B92DB", "abbr": "TEN"},
    # AFC West
    {"id": "DEN", "name": "Broncos", "city": "Denver", "conference": "AFC", "division": "West", "primary": "#FB4F14", "secondary": "#002244", "abbr": "DEN"},
    {"id": "KC", "name": "Chiefs", "city": "Kansas City", "conference": "AFC", "division": "West", "primary": "#E31837", "secondary": "#FFB81C", "abbr": "KC"},
    {"id": "LV", "name": "Raiders", "city": "Las Vegas", "conference": "AFC", "division": "West", "primary": "#000000", "secondary": "#A5ACAF", "abbr": "LV"},
    {"id": "LAC", "name": "Chargers", "city": "Los Angeles", "conference": "AFC", "division": "West", "primary": "#0080C6", "secondary": "#FFC20E", "abbr": "LAC"},
    # NFC East
    {"id": "DAL", "name": "Cowboys", "city": "Dallas", "conference": "NFC", "division": "East", "primary": "#003594", "secondary": "#869397", "abbr": "DAL"},
    {"id": "NYG", "name": "Giants", "city": "New York", "conference": "NFC", "division": "East", "primary": "#0B2265", "secondary": "#A71930", "abbr": "NYG"},
    {"id": "PHI", "name": "Eagles", "city": "Philadelphia", "conference": "NFC", "division": "East", "primary": "#004C54", "secondary": "#A5ACAF", "abbr": "PHI"},
    {"id": "WAS", "name": "Commanders", "city": "Washington", "conference": "NFC", "division": "East", "primary": "#5A1414", "secondary": "#FFB612", "abbr": "WAS"},
    # NFC North
    {"id": "CHI", "name": "Bears", "city": "Chicago", "conference": "NFC", "division": "North", "primary": "#0B162A", "secondary": "#C83803", "abbr": "CHI"},
    {"id": "DET", "name": "Lions", "city": "Detroit", "conference": "NFC", "division": "North", "primary": "#0076B6", "secondary": "#B0B7BC", "abbr": "DET"},
    {"id": "GB", "name": "Packers", "city": "Green Bay", "conference": "NFC", "division": "North", "primary": "#203731", "secondary": "#FFB612", "abbr": "GB"},
    {"id": "MIN", "name": "Vikings", "city": "Minnesota", "conference": "NFC", "division": "North", "primary": "#4F2683", "secondary": "#FFC62F", "abbr": "MIN"},
    # NFC South
    {"id": "ATL", "name": "Falcons", "city": "Atlanta", "conference": "NFC", "division": "South", "primary": "#A71930", "secondary": "#000000", "abbr": "ATL"},
    {"id": "CAR", "name": "Panthers", "city": "Carolina", "conference": "NFC", "division": "South", "primary": "#0085CA", "secondary": "#101820", "abbr": "CAR"},
    {"id": "NO", "name": "Saints", "city": "New Orleans", "conference": "NFC", "division": "South", "primary": "#D3BC8D", "secondary": "#101820", "abbr": "NO"},
    {"id": "TB", "name": "Buccaneers", "city": "Tampa Bay", "conference": "NFC", "division": "South", "primary": "#D50A0A", "secondary": "#34302B", "abbr": "TB"},
    # NFC West
    {"id": "ARI", "name": "Cardinals", "city": "Arizona", "conference": "NFC", "division": "West", "primary": "#97233F", "secondary": "#000000", "abbr": "ARI"},
    {"id": "LAR", "name": "Rams", "city": "Los Angeles", "conference": "NFC", "division": "West", "primary": "#003594", "secondary": "#FFA300", "abbr": "LAR"},
    {"id": "SF", "name": "49ers", "city": "San Francisco", "conference": "NFC", "division": "West", "primary": "#AA0000", "secondary": "#B3995D", "abbr": "SF"},
    {"id": "SEA", "name": "Seahawks", "city": "Seattle", "conference": "NFC", "division": "West", "primary": "#002244", "secondary": "#69BE28", "abbr": "SEA"},
]

STANDINGS = {
    "KC": {"w": 13, "l": 3, "pf": 428, "pa": 301, "streak": "W6"},
    "BUF": {"w": 12, "l": 4, "pf": 445, "pa": 312, "streak": "W3"},
    "BAL": {"w": 11, "l": 5, "pf": 476, "pa": 335, "streak": "W2"},
    "HOU": {"w": 10, "l": 6, "pf": 372, "pa": 348, "streak": "L1"},
    "PIT": {"w": 10, "l": 6, "pf": 345, "pa": 320, "streak": "W1"},
    "LAC": {"w": 9, "l": 7, "pf": 358, "pa": 342, "streak": "W2"},
    "DEN": {"w": 9, "l": 7, "pf": 351, "pa": 329, "streak": "L1"},
    "IND": {"w": 8, "l": 8, "pf": 380, "pa": 391, "streak": "L2"},
    "MIA": {"w": 8, "l": 8, "pf": 336, "pa": 358, "streak": "W1"},
    "CIN": {"w": 8, "l": 8, "pf": 397, "pa": 402, "streak": "W3"},
    "CLE": {"w": 7, "l": 9, "pf": 275, "pa": 342, "streak": "L2"},
    "NYJ": {"w": 6, "l": 10, "pf": 305, "pa": 356, "streak": "L3"},
    "TEN": {"w": 4, "l": 12, "pf": 285, "pa": 421, "streak": "L4"},
    "LV": {"w": 5, "l": 11, "pf": 267, "pa": 401, "streak": "L2"},
    "JAX": {"w": 5, "l": 11, "pf": 302, "pa": 388, "streak": "L1"},
    "NE": {"w": 6, "l": 10, "pf": 275, "pa": 356, "streak": "W2"},
    "DET": {"w": 14, "l": 2, "pf": 512, "pa": 344, "streak": "W7"},
    "PHI": {"w": 13, "l": 3, "pf": 431, "pa": 292, "streak": "W5"},
    "MIN": {"w": 12, "l": 4, "pf": 415, "pa": 328, "streak": "W3"},
    "GB": {"w": 11, "l": 5, "pf": 411, "pa": 340, "streak": "W2"},
    "TB": {"w": 10, "l": 6, "pf": 405, "pa": 355, "streak": "W1"},
    "WAS": {"w": 11, "l": 5, "pf": 421, "pa": 358, "streak": "W1"},
    "LAR": {"w": 9, "l": 7, "pf": 385, "pa": 373, "streak": "W2"},
    "SEA": {"w": 9, "l": 7, "pf": 360, "pa": 355, "streak": "L1"},
    "ATL": {"w": 8, "l": 8, "pf": 372, "pa": 380, "streak": "L1"},
    "SF": {"w": 8, "l": 8, "pf": 355, "pa": 348, "streak": "L2"},
    "ARI": {"w": 7, "l": 9, "pf": 335, "pa": 372, "streak": "L1"},
    "NO": {"w": 5, "l": 11, "pf": 305, "pa": 402, "streak": "L3"},
    "DAL": {"w": 7, "l": 9, "pf": 325, "pa": 371, "streak": "L2"},
    "CHI": {"w": 5, "l": 11, "pf": 302, "pa": 391, "streak": "L4"},
    "NYG": {"w": 3, "l": 13, "pf": 245, "pa": 425, "streak": "L5"},
    "CAR": {"w": 4, "l": 12, "pf": 288, "pa": 435, "streak": "L2"},
}

GAMES = [
    {"id": "g1", "home": "KC", "away": "BUF", "home_score": 24, "away_score": 21, "status": "LIVE", "quarter": "Q4", "clock": "2:14"},
    {"id": "g2", "home": "DET", "away": "GB", "home_score": 14, "away_score": 10, "status": "LIVE", "quarter": "Q2", "clock": "5:32"},
    {"id": "g3", "home": "PHI", "away": "DAL", "home_score": 31, "away_score": 17, "status": "FINAL", "quarter": "F", "clock": ""},
    {"id": "g4", "home": "BAL", "away": "PIT", "home_score": 27, "away_score": 20, "status": "FINAL", "quarter": "F", "clock": ""},
    {"id": "g5", "home": "SF", "away": "SEA", "home_score": 0, "away_score": 0, "status": "SCHEDULED", "quarter": "", "clock": "Sun 4:25 PM"},
    {"id": "g6", "home": "NE", "away": "MIA", "home_score": 0, "away_score": 0, "status": "SCHEDULED", "quarter": "", "clock": "Sun 1:00 PM"},
    {"id": "g7", "home": "MIN", "away": "CHI", "home_score": 34, "away_score": 14, "status": "FINAL", "quarter": "F", "clock": ""},
    {"id": "g8", "home": "LAR", "away": "ARI", "home_score": 0, "away_score": 0, "status": "SCHEDULED", "quarter": "", "clock": "Mon 8:15 PM"},
]

LEADERS = {
    "passing": [
        {"rank": 1, "name": "Josh Allen", "team": "BUF", "yds": 4306, "td": 34, "int": 8, "rating": 105.4},
        {"rank": 2, "name": "Patrick Mahomes", "team": "KC", "yds": 4183, "td": 31, "int": 11, "rating": 102.1},
        {"rank": 3, "name": "Lamar Jackson", "team": "BAL", "yds": 4172, "td": 40, "int": 4, "rating": 118.9},
        {"rank": 4, "name": "Jared Goff", "team": "DET", "yds": 4629, "td": 37, "int": 12, "rating": 111.8},
        {"rank": 5, "name": "Jalen Hurts", "team": "PHI", "yds": 3858, "td": 26, "int": 6, "rating": 103.5},
        {"rank": 6, "name": "Joe Burrow", "team": "CIN", "yds": 4918, "td": 43, "int": 9, "rating": 108.5},
        {"rank": 7, "name": "Sam Darnold", "team": "MIN", "yds": 4319, "td": 35, "int": 12, "rating": 102.5},
        {"rank": 8, "name": "Baker Mayfield", "team": "TB", "yds": 4500, "td": 41, "int": 16, "rating": 106.8},
        {"rank": 9, "name": "Jayden Daniels", "team": "WAS", "yds": 3568, "td": 25, "int": 9, "rating": 100.1},
        {"rank": 10, "name": "Drake Maye", "team": "NE", "yds": 2276, "td": 15, "int": 10, "rating": 88.1},
    ],
    "rushing": [
        {"rank": 1, "name": "Saquon Barkley", "team": "PHI", "yds": 2005, "td": 13, "avg": 5.8, "long": 78},
        {"rank": 2, "name": "Derrick Henry", "team": "BAL", "yds": 1921, "td": 16, "avg": 5.9, "long": 87},
        {"rank": 3, "name": "Jahmyr Gibbs", "team": "DET", "yds": 1412, "td": 16, "avg": 5.6, "long": 70},
        {"rank": 4, "name": "Josh Jacobs", "team": "GB", "yds": 1329, "td": 15, "avg": 4.4, "long": 32},
        {"rank": 5, "name": "Kyren Williams", "team": "LAR", "yds": 1299, "td": 14, "avg": 4.1, "long": 44},
        {"rank": 6, "name": "Bijan Robinson", "team": "ATL", "yds": 1456, "td": 14, "avg": 4.6, "long": 39},
        {"rank": 7, "name": "James Cook", "team": "BUF", "yds": 1009, "td": 16, "avg": 4.9, "long": 65},
        {"rank": 8, "name": "Aaron Jones", "team": "MIN", "yds": 1138, "td": 5, "avg": 4.5, "long": 33},
        {"rank": 9, "name": "Chuba Hubbard", "team": "CAR", "yds": 1195, "td": 10, "avg": 4.6, "long": 42},
        {"rank": 10, "name": "Rhamondre Stevenson", "team": "NE", "yds": 801, "td": 7, "avg": 3.9, "long": 34},
    ],
    "receiving": [
        {"rank": 1, "name": "Ja'Marr Chase", "team": "CIN", "rec": 127, "yds": 1708, "td": 17, "avg": 13.4},
        {"rank": 2, "name": "Justin Jefferson", "team": "MIN", "rec": 103, "yds": 1533, "td": 10, "avg": 14.9},
        {"rank": 3, "name": "Amon-Ra St. Brown", "team": "DET", "rec": 115, "yds": 1263, "td": 12, "avg": 11.0},
        {"rank": 4, "name": "Puka Nacua", "team": "LAR", "rec": 79, "yds": 990, "td": 3, "avg": 12.5},
        {"rank": 5, "name": "A.J. Brown", "team": "PHI", "rec": 67, "yds": 1079, "td": 7, "avg": 16.1},
        {"rank": 6, "name": "CeeDee Lamb", "team": "DAL", "rec": 101, "yds": 1194, "td": 6, "avg": 11.8},
        {"rank": 7, "name": "Mike Evans", "team": "TB", "rec": 74, "yds": 1004, "td": 11, "avg": 13.6},
        {"rank": 8, "name": "Terry McLaurin", "team": "WAS", "rec": 82, "yds": 1096, "td": 13, "avg": 13.4},
        {"rank": 9, "name": "Nico Collins", "team": "HOU", "rec": 68, "yds": 1006, "td": 7, "avg": 14.8},
        {"rank": 10, "name": "DK Metcalf", "team": "SEA", "rec": 66, "yds": 992, "td": 5, "avg": 15.0},
    ],
}


def team_by_id(tid):
    for t in TEAMS:
        if t["id"] == tid:
            return t
    return None


def standings_full():
    out = []
    for tid, s in STANDINGS.items():
        t = team_by_id(tid)
        if not t:
            continue
        games = s["w"] + s["l"]
        out.append({
            **t,
            "wins": s["w"],
            "losses": s["l"],
            "pf": s["pf"],
            "pa": s["pa"],
            "diff": s["pf"] - s["pa"],
            "streak": s["streak"],
            "win_pct": round(s["w"] / games, 3) if games else 0,
            "ppg": round(s["pf"] / games, 1) if games else 0,
            "papg": round(s["pa"] / games, 1) if games else 0,
        })
    return out


def games_enriched():
    out = []
    for g in GAMES:
        home = team_by_id(g["home"])
        away = team_by_id(g["away"])
        out.append({**g, "home_team": home, "away_team": away})
    return out


def fun_stats():
    st = standings_full()
    by_diff = sorted(st, key=lambda x: -x["diff"])
    by_streak = sorted(st, key=lambda x: -int(x["streak"][1:]) if x["streak"].startswith("W") else 0)
    by_offense = sorted(st, key=lambda x: -x["ppg"])
    by_defense = sorted(st, key=lambda x: x["papg"])
    top_passer = LEADERS["passing"][0]
    top_rusher = LEADERS["rushing"][0]
    top_receiver = LEADERS["receiving"][0]
    return [
        {"label": "Best point differential", "value": f"+{by_diff[0]['diff']}", "team": by_diff[0]["abbr"], "accent": "blue"},
        {"label": "Longest win streak", "value": by_streak[0]["streak"], "team": by_streak[0]["abbr"], "accent": "orange"},
        {"label": "Top scoring offense", "value": f"{by_offense[0]['ppg']} PPG", "team": by_offense[0]["abbr"], "accent": "pink"},
        {"label": "Stingiest defense", "value": f"{by_defense[0]['papg']} PA/G", "team": by_defense[0]["abbr"], "accent": "green"},
        {"label": "Hot QB of the week", "value": f"{top_passer['td']} TDs", "team": top_passer["team"], "player": top_passer["name"], "accent": "purple"},
        {"label": "Rushing king", "value": f"{top_rusher['yds']} yds", "team": top_rusher["team"], "player": top_rusher["name"], "accent": "orange"},
        {"label": "WR1 right now", "value": f"{top_receiver['yds']} yds", "team": top_receiver["team"], "player": top_receiver["name"], "accent": "pink"},
    ]


def ai_context_snapshot():
    """Compact JSON string of the dataset for the AI's system prompt."""
    import json
    return json.dumps({
        "standings": [{"team": s["abbr"], "name": s["name"], "conf": s["conference"], "div": s["division"],
                       "w": s["wins"], "l": s["losses"], "pf": s["pf"], "pa": s["pa"],
                       "ppg": s["ppg"], "papg": s["papg"], "streak": s["streak"]}
                      for s in standings_full()],
        "leaders": LEADERS,
        "live_games": [{"home": g["home"], "away": g["away"], "hs": g["home_score"], "as": g["away_score"],
                        "status": g["status"], "q": g.get("quarter", ""), "clock": g.get("clock", "")}
                       for g in GAMES],
    })
