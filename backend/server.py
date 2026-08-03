from fastapi import FastAPI, APIRouter, HTTPException, Request, Response, Header
from fastapi.responses import StreamingResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import json
import uuid
import logging
import httpx
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import Optional
from datetime import datetime, timezone, timedelta

from nfl_data import TEAMS, team_by_id
from espn_client import (
    espn_games, espn_standings, espn_leaders, espn_fun_stats,
    espn_team_detail, espn_team_roster, espn_team_schedule, espn_team_injuries,
    espn_search_players, espn_player_detail, espn_weekly_stars,
)

# Currently wired: espn. Other sources listed in Settings fall back to espn silently.
SUPPORTED_SOURCES = {"espn"}


def _source_from(request: Request) -> str:
    src = request.headers.get("X-Stat-Source", "espn").lower()
    return src if src in SUPPORTED_SOURCES else "espn"

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

app = FastAPI()
api_router = APIRouter(prefix="/api")

EMERGENT_AUTH_ENDPOINT = "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data"


# ---------- Models ----------
class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    user_id: str
    email: str
    name: str
    picture: Optional[str] = None
    favorite_team: str = "NE"
    theme: str = "light"
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class UserPatch(BaseModel):
    favorite_team: Optional[str] = None
    theme: Optional[str] = None


class ChatIn(BaseModel):
    message: str
    session_id: Optional[str] = None
    favorite_team: Optional[str] = "NE"


# ---------- Auth helpers ----------
async def get_current_user(request: Request):
    token = request.cookies.get("session_token")
    if not token:
        auth = request.headers.get("Authorization", "")
        if auth.startswith("Bearer "):
            token = auth[7:]
    if not token:
        return None
    sess = await db.user_sessions.find_one({"session_token": token}, {"_id": 0})
    if not sess:
        return None
    exp = sess.get("expires_at")
    if isinstance(exp, str):
        exp = datetime.fromisoformat(exp)
    if exp and exp.tzinfo is None:
        exp = exp.replace(tzinfo=timezone.utc)
    if exp and exp < datetime.now(timezone.utc):
        return None
    return await db.users.find_one({"user_id": sess["user_id"]}, {"_id": 0})


# ---------- Auth endpoints ----------
@api_router.post("/auth/session")
async def auth_session(request: Request, response: Response):
    body = await request.json()
    session_id = body.get("session_id")
    if not session_id:
        raise HTTPException(status_code=400, detail="session_id required")
    async with httpx.AsyncClient(timeout=15.0) as hc:
        r = await hc.get(EMERGENT_AUTH_ENDPOINT, headers={"X-Session-ID": session_id})
    if r.status_code != 200:
        raise HTTPException(status_code=401, detail="Invalid session")
    data = r.json()
    email = data.get("email")
    session_token = data.get("session_token")
    if not email or not session_token:
        raise HTTPException(status_code=502, detail="Auth provider returned unexpected data")
    existing = await db.users.find_one({"email": email}, {"_id": 0})
    if existing:
        user_id = existing["user_id"]
        await db.users.update_one(
            {"user_id": user_id},
            {"$set": {"name": data.get("name", existing.get("name")),
                      "picture": data.get("picture", existing.get("picture"))}},
        )
    else:
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        u = User(user_id=user_id, email=email, name=data.get("name", ""), picture=data.get("picture"))
        doc = u.model_dump()
        doc["created_at"] = doc["created_at"].isoformat()
        await db.users.insert_one(doc)
    expires_at = datetime.now(timezone.utc) + timedelta(days=7)
    await db.user_sessions.insert_one({
        "user_id": user_id,
        "session_token": session_token,
        "expires_at": expires_at.isoformat(),
        "created_at": datetime.now(timezone.utc).isoformat(),
    })
    response.set_cookie(
        key="session_token", value=session_token, httponly=True, secure=True,
        samesite="none", path="/", max_age=7 * 24 * 60 * 60,
    )
    user = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    return {"user": user}


@api_router.get("/auth/me")
async def auth_me(request: Request):
    user = await get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return user


@api_router.post("/auth/logout")
async def auth_logout(request: Request, response: Response):
    token = request.cookies.get("session_token")
    if token:
        await db.user_sessions.delete_one({"session_token": token})
    response.delete_cookie("session_token", path="/")
    return {"ok": True}


@api_router.patch("/auth/me")
async def patch_me(patch: UserPatch, request: Request):
    user = await get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    update = {k: v for k, v in patch.model_dump().items() if v is not None}
    if update:
        await db.users.update_one({"user_id": user["user_id"]}, {"$set": update})
    return await db.users.find_one({"user_id": user["user_id"]}, {"_id": 0})


# ---------- NFL data endpoints ----------
@api_router.get("/nfl/teams")
async def get_teams():
    return TEAMS


@api_router.get("/nfl/standings")
async def get_standings(year: Optional[int] = None):
    result = await espn_standings(year=year)
    return result  # {entries, source_year}


@api_router.get("/nfl/games")
async def get_games(week: Optional[int] = None, seasontype: Optional[int] = None, year: Optional[int] = None):
    return await espn_games(week=week, seasontype=seasontype, year=year)


@api_router.get("/nfl/leaders/{category}")
async def get_leaders(category: str, year: Optional[int] = None, metric: str = "yds"):
    if category not in {"passing", "rushing", "receiving", "kicking", "defense", "punting"}:
        raise HTTPException(status_code=404, detail="Unknown category")
    if metric not in {"yds", "td", "rating", "rec", "totalPoints", "sacks", "tackles", "int", "pd", "puntYds"}:
        raise HTTPException(status_code=400, detail="unsupported metric")
    result = await espn_leaders(category, year=year, metric=metric)
    return result or {"rows": [], "source_year": None, "metric": metric}


@api_router.get("/nfl/fun-stats")
async def get_fun_stats():
    result = await espn_fun_stats()
    if not result:
        return {"cards": [], "source_year": None}
    return result


@api_router.get("/nfl/weekly-stars")
async def get_weekly_stars():
    result = await espn_weekly_stars()
    if not result:
        return {"stars": [], "season_year": None, "season_type": None, "week": None}
    return result


# Team deep dive
@api_router.get("/nfl/team/{team_id}")
async def get_team(team_id: str):
    detail = await espn_team_detail(team_id)
    if not detail:
        raise HTTPException(status_code=404, detail="Unknown team")
    roster = await espn_team_roster(team_id)
    schedule = await espn_team_schedule(team_id)
    injuries = await espn_team_injuries(team_id)
    return {**detail, "roster": roster, "schedule": schedule, "injuries": injuries}


# Player search + detail
@api_router.get("/nfl/players/search")
async def player_search(q: str):
    return await espn_search_players(q)


@api_router.get("/nfl/players/{player_id}")
async def player_detail(player_id: str, year: Optional[int] = None):
    return await espn_player_detail(player_id, year=year)


# ---------- Optional AI (user-provided Anthropic key) ----------
AI_SYSTEM = """You are Gridline's built-in NFL sidekick — friendly, quick, a little fun. Talk like a knowledgeable buddy, not a formal analyst. Keep replies short and punchy (2-4 sentences max unless the user asks for depth).

You know the current NFL landscape from your general knowledge; if the user asks about live scores or exact numbers you don't know, be honest and suggest checking the app's Scores / Leaders tab.

When a question calls for a visual — comparisons, rankings, trends — include a chart. To attach a chart, append this EXACT tag at the very end of your reply on its own line:

[CHART]{"type":"bar","title":"...","data":[{"name":"KC","value":24}],"unit":"pts"}[/CHART]

Rules for charts:
- Only include the [CHART] block when a visual actually helps.
- "type" is "bar" or "line".
- Use team abbreviations or short player names for "name".
- Keep data to at most 6 points.
- No other JSON, no code fences, no markdown around the tag.
"""


@api_router.post("/ai/chat")
async def ai_chat(payload: ChatIn, x_anthropic_key: Optional[str] = Header(None)):
    """AI chat powered by user-supplied Anthropic API key. Own-key mode only."""
    if not x_anthropic_key:
        raise HTTPException(status_code=402, detail="AI is disabled. Add your Anthropic API key in Settings → Advanced.")
    session_id = payload.session_id or f"anon_{uuid.uuid4().hex[:8]}"
    fav = payload.favorite_team or "NE"
    fav_team = team_by_id(fav)
    fav_line = (
        f"\nThe user's favorite team is the {fav_team['city']} {fav_team['name']} ({fav}). Give them a little extra love."
        if fav_team else ""
    )
    system_message = AI_SYSTEM + fav_line

    async def event_gen():
        try:
            async with httpx.AsyncClient(timeout=60.0) as hc:
                async with hc.stream(
                    "POST",
                    "https://api.anthropic.com/v1/messages",
                    headers={
                        "x-api-key": x_anthropic_key,
                        "anthropic-version": "2023-06-01",
                        "content-type": "application/json",
                    },
                    json={
                        "model": "claude-sonnet-4-5-20250929",
                        "max_tokens": 1024,
                        "system": system_message,
                        "stream": True,
                        "messages": [{"role": "user", "content": payload.message}],
                    },
                ) as r:
                    if r.status_code != 200:
                        err_text = await r.aread()
                        yield f"data: {json.dumps({'error': f'Anthropic API error ({r.status_code}): {err_text.decode()[:200]}'})}\n\n"
                        return
                    async for line in r.aiter_lines():
                        if not line or not line.startswith("data: "):
                            continue
                        raw = line[6:]
                        if raw == "[DONE]":
                            yield f"data: {json.dumps({'done': True})}\n\n"
                            return
                        try:
                            ev = json.loads(raw)
                        except Exception:
                            continue
                        if ev.get("type") == "content_block_delta":
                            delta = ev.get("delta", {})
                            if delta.get("type") == "text_delta":
                                yield f"data: {json.dumps({'delta': delta.get('text', '')})}\n\n"
                        elif ev.get("type") == "message_stop":
                            yield f"data: {json.dumps({'done': True})}\n\n"
                            return
        except Exception as e:
            yield f"data: {json.dumps({'error': str(e)})}\n\n"

    return StreamingResponse(
        event_gen(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@api_router.get("/")
async def root():
    return {"app": "Gridline", "status": "ok", "source": "espn"}


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger(__name__)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
