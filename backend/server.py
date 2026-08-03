from fastapi import FastAPI, APIRouter, HTTPException, Request, Response
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import uuid
import logging
import httpx
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import Optional
from datetime import datetime, timezone, timedelta

from nfl_data import TEAMS, team_by_id, LEADERS, fun_stats as mock_fun_stats
from espn_client import espn_games, espn_standings, espn_leaders, espn_fun_stats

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


# ---------- NFL data endpoints (ESPN live + mock fallback) ----------
@api_router.get("/nfl/teams")
async def get_teams():
    return TEAMS


@api_router.get("/nfl/standings")
async def get_standings():
    return await espn_standings()


@api_router.get("/nfl/games")
async def get_games():
    return await espn_games()


@api_router.get("/nfl/leaders/{category}")
async def get_leaders(category: str):
    if category not in LEADERS:
        raise HTTPException(status_code=404, detail="Unknown category")
    live = await espn_leaders(category)
    if live:
        return live
    # Fall back to mock (enrich with team_info)
    enriched = []
    for row in LEADERS[category]:
        t = team_by_id(row["team"])
        enriched.append({**row, "team_info": t})
    return enriched


@api_router.get("/nfl/fun-stats")
async def get_fun_stats():
    live = await espn_fun_stats()
    if live:
        # Include a couple of leader-driven cards from mock (since ESPN leaders is offseason-empty)
        top_passer = LEADERS["passing"][0]
        top_rusher = LEADERS["rushing"][0]
        tp_team = team_by_id(top_passer["team"])
        tr_team = team_by_id(top_rusher["team"])
        live.extend([
            {"label": "Hot QB of the week", "value": f"{top_passer['td']} TDs", "team": top_passer["team"], "team_info": tp_team, "player": top_passer["name"], "accent": "purple"},
            {"label": "Rushing king", "value": f"{top_rusher['yds']} yds", "team": top_rusher["team"], "team_info": tr_team, "player": top_rusher["name"], "accent": "orange"},
        ])
        return live
    enriched = []
    for fs in mock_fun_stats():
        t = team_by_id(fs["team"])
        enriched.append({**fs, "team_info": t})
    return enriched


@api_router.get("/")
async def root():
    return {"app": "Gridline", "status": "ok", "source": "espn+mock-fallback"}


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
