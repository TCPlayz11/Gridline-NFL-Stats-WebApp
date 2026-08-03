from fastapi import FastAPI, APIRouter, HTTPException, Request, Response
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

from emergentintegrations.llm.chat import LlmChat, UserMessage, TextDelta, StreamDone

from nfl_data import (
    TEAMS,
    team_by_id,
    standings_full,
    games_enriched,
    fun_stats,
    LEADERS,
    ai_context_snapshot,
)

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

app = FastAPI()
api_router = APIRouter(prefix="/api")

EMERGENT_LLM_KEY = os.environ.get("EMERGENT_LLM_KEY", "")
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
    email = data["email"]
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
    session_token = data["session_token"]
    expires_at = datetime.now(timezone.utc) + timedelta(days=7)
    await db.user_sessions.insert_one({
        "user_id": user_id,
        "session_token": session_token,
        "expires_at": expires_at.isoformat(),
        "created_at": datetime.now(timezone.utc).isoformat(),
    })
    response.set_cookie(
        key="session_token",
        value=session_token,
        httponly=True,
        secure=True,
        samesite="none",
        path="/",
        max_age=7 * 24 * 60 * 60,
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
async def get_standings():
    return standings_full()


@api_router.get("/nfl/games")
async def get_games():
    return games_enriched()


@api_router.get("/nfl/leaders/{category}")
async def get_leaders(category: str):
    if category not in LEADERS:
        raise HTTPException(status_code=404, detail="Unknown category")
    enriched = []
    for row in LEADERS[category]:
        t = team_by_id(row["team"])
        enriched.append({**row, "team_info": t})
    return enriched


@api_router.get("/nfl/fun-stats")
async def get_fun_stats():
    enriched = []
    for fs in fun_stats():
        t = team_by_id(fs["team"])
        enriched.append({**fs, "team_info": t})
    return enriched


# ---------- AI assistant ----------
AI_SYSTEM = """You are Gridline's built-in NFL sidekick — friendly, quick, a little fun. Talk like a knowledgeable buddy, not a formal analyst. Keep replies short and punchy (2-4 sentences max unless the user asks for depth).

You ONLY know the stats in the DATASET block below. Never invent numbers, players, or games not in the dataset. If a question can't be answered from this data, say so briefly.

When a question calls for a visual — comparisons, rankings, trends — include a chart. To attach a chart, append this EXACT tag at the very end of your reply on its own line:

[CHART]{"type":"bar","title":"...","data":[{"name":"KC","value":24}],"unit":"pts"}[/CHART]

Rules for charts:
- Only include the [CHART] block when a visual actually helps.
- "type" is "bar" or "line".
- Use team abbreviations (KC, BUF, ...) or short player names for "name".
- Keep data to at most 6 points.
- Choose "bar" for comparisons/rankings, "line" for trends.
- No other JSON, no code fences, no markdown around the tag.

DATASET (current season snapshot):
"""


@api_router.post("/ai/chat")
async def ai_chat(payload: ChatIn):
    if not EMERGENT_LLM_KEY:
        raise HTTPException(status_code=500, detail="LLM key missing")
    session_id = payload.session_id or f"anon_{uuid.uuid4().hex[:8]}"
    fav = payload.favorite_team or "NE"
    fav_team = team_by_id(fav)
    fav_line = (
        f"\nThe user's favorite team is the {fav_team['city']} {fav_team['name']} ({fav}). Give them a little extra love."
        if fav_team
        else ""
    )
    system_message = AI_SYSTEM + ai_context_snapshot() + fav_line

    chat = LlmChat(
        api_key=EMERGENT_LLM_KEY,
        session_id=session_id,
        system_message=system_message,
    ).with_model("anthropic", "claude-sonnet-4-6")

    async def event_gen():
        try:
            async for ev in chat.stream_message(UserMessage(text=payload.message)):
                if isinstance(ev, TextDelta):
                    yield f"data: {json.dumps({'delta': ev.content})}\n\n"
                elif isinstance(ev, StreamDone):
                    yield f"data: {json.dumps({'done': True})}\n\n"
                    break
        except Exception as e:
            yield f"data: {json.dumps({'error': str(e)})}\n\n"

    return StreamingResponse(
        event_gen(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@api_router.get("/")
async def root():
    return {"app": "Gridline", "status": "ok"}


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
