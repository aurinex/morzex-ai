"""Авторизация: email+пароль, серверные сессии, Telegram Login Widget."""
from __future__ import annotations

import hashlib
import hmac
import os
import re
import secrets
import time
from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, HTTPException, Request, Response
from pymongo import MongoClient, ASCENDING
from pydantic import BaseModel, Field

router = APIRouter(prefix="/api/auth", tags=["auth"])

db = MongoClient(os.getenv("MONGO_URI", "mongodb://192.168.51.254:27017"), serverSelectionTimeoutMS=5000)["vitrina"]
users = db.users
sessions = db.sessions
attempts = db.auth_attempts

users.create_index([("email", ASCENDING)], unique=True)
sessions.create_index([("token_hash", ASCENDING)], unique=True)
sessions.create_index([("expires_at", ASCENDING)], expireAfterSeconds=0)
attempts.create_index([("at", ASCENDING)], expireAfterSeconds=86400)

SESSION_COOKIE = "vsid"
SESSION_DAYS = 30
PBKDF2_ROUNDS = 210_000
EMAIL_RX = re.compile(r"^[^@\s]+@[^@\s]+\.[a-zA-Z]{2,}$")


def now() -> datetime:
    return datetime.now(timezone.utc)


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), PBKDF2_ROUNDS)
    return f"pbkdf2_sha256${PBKDF2_ROUNDS}${salt}${dk.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        algo, rounds, salt, digest = stored.split("$")
        if algo != "pbkdf2_sha256":
            return False
        dk = hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), int(rounds))
        return hmac.compare_digest(dk.hex(), digest)
    except Exception:
        return False


def client_ip(request: Request) -> str:
    if os.getenv("TRUST_PROXY") == "1":
        fwd = request.headers.get("x-forwarded-for", "")
        if fwd:
            return fwd.split(",")[0].strip()
    return request.client.host if request.client else "0.0.0.0"


def rate_limit(request: Request, kind: str, limit: int, window: int) -> None:
    ip = client_ip(request)
    since = time.time() - window
    n = attempts.count_documents({"ip": ip, "kind": kind, "at": {"$gte": since}})
    if n >= limit:
        raise HTTPException(status_code=429, detail="Слишком много попыток — попробуйте позже")
    attempts.insert_one({"ip": ip, "kind": kind, "at": time.time()})


def start_session(response: Response, user_id: str, secure: bool) -> None:
    token = secrets.token_urlsafe(32)
    sessions.insert_one({
        "token_hash": hashlib.sha256(token.encode()).hexdigest(),
        "user_id": user_id,
        "created_at": now(),
        "expires_at": datetime.fromtimestamp(time.time() + SESSION_DAYS * 86400, timezone.utc),
    })
    response.set_cookie(
        SESSION_COOKIE, token, max_age=SESSION_DAYS * 86400, httponly=True,
        samesite="lax", secure=secure, path="/",
    )


def current_user(request: Request) -> dict[str, Any] | None:
    token = request.cookies.get(SESSION_COOKIE)
    if not token:
        return None
    sess = sessions.find_one({"token_hash": hashlib.sha256(token.encode()).hexdigest()})
    if not sess:
        return None
    user = users.find_one({"_id": sess["user_id"]})
    if not user:
        return None
    return {
        "id": str(user["_id"]),
        "email": user.get("email", ""),
        "name": user.get("name", ""),
        "telegram": user.get("telegram", ""),
        "plan": user.get("plan", "free"),
        "created_at": user.get("created_at"),
    }


def is_secure(request: Request) -> bool:
    return request.headers.get("x-forwarded-proto", request.url.scheme) == "https"


class RegisterIn(BaseModel):
    email: str = Field(min_length=5, max_length=120)
    password: str = Field(min_length=8, max_length=128)
    name: str = Field(default="", max_length=60)


class LoginIn(BaseModel):
    email: str = Field(min_length=5, max_length=120)
    password: str = Field(min_length=1, max_length=128)


@router.post("/register")
def register(data: RegisterIn, request: Request, response: Response) -> dict[str, Any]:
    rate_limit(request, "register", 8, 3600)
    email = data.email.strip().lower()
    if not EMAIL_RX.match(email):
        raise HTTPException(status_code=400, detail="Похоже, в email опечатка")
    if users.find_one({"email": email}):
        raise HTTPException(status_code=409, detail="Этот email уже зарегистрирован — войдите")
    uid = f"u_{secrets.token_hex(8)}"
    users.insert_one({
        "_id": uid, "email": email, "name": data.name.strip(),
        "password": hash_password(data.password), "plan": "free",
        "created_at": now(), "demo_used": 0,
    })
    start_session(response, uid, is_secure(request))
    return {"ok": True, "user": {"id": uid, "email": email, "name": data.name.strip(), "plan": "free"}}


@router.post("/login")
def login(data: LoginIn, request: Request, response: Response) -> dict[str, Any]:
    rate_limit(request, "login", 12, 900)
    email = data.email.strip().lower()
    user = users.find_one({"email": email})
    if not user or not verify_password(data.password, user.get("password", "")):
        raise HTTPException(status_code=401, detail="Неверный email или пароль")
    start_session(response, user["_id"], is_secure(request))
    return {"ok": True, "user": {"id": user["_id"], "email": user["email"], "name": user.get("name", ""), "plan": user.get("plan", "free")}}


@router.post("/logout")
def logout(request: Request, response: Response) -> dict[str, Any]:
    token = request.cookies.get(SESSION_COOKIE)
    if token:
        sessions.delete_one({"token_hash": hashlib.sha256(token.encode()).hexdigest()})
    response.delete_cookie(SESSION_COOKIE, path="/")
    return {"ok": True}


@router.get("/me")
def me(request: Request) -> dict[str, Any]:
    user = current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Не авторизован")
    return {"user": user}


class TelegramIn(BaseModel):
    id: int
    first_name: str = ""
    last_name: str = ""
    username: str = ""
    photo_url: str = ""
    auth_date: int
    hash: str


@router.post("/telegram")
def telegram_login(data: TelegramIn, request: Request, response: Response) -> dict[str, Any]:
    bot_token = os.getenv("TELEGRAM_LOGIN_BOT_TOKEN", "")
    if not bot_token:
        raise HTTPException(status_code=503, detail="Вход через Telegram пока не настроен")
    check = "\n".join(f"{k}={v}" for k, v in sorted(data.model_dump().items()) if k != "hash" and v not in ("", None))
    secret = hashlib.sha256(bot_token.encode()).digest()
    good = hmac.new(secret, check.encode(), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(good, data.hash):
        raise HTTPException(status_code=401, detail="Подпись Telegram не совпала")
    if time.time() - data.auth_date > 86400:
        raise HTTPException(status_code=401, detail="Данные входа устарели — попробуйте снова")
    tg_id = str(data.id)
    user = users.find_one({"telegram_id": tg_id})
    if not user:
        uid = f"u_{secrets.token_hex(8)}"
        users.insert_one({
            "_id": uid, "email": "", "name": data.first_name, "telegram_id": tg_id,
            "telegram": data.username, "password": "", "plan": "free",
            "created_at": now(), "demo_used": 0,
        })
        user = users.find_one({"_id": uid})
    start_session(response, user["_id"], is_secure(request))
    return {"ok": True, "user": {"id": user["_id"], "name": user.get("name", ""), "telegram": data.username, "plan": user.get("plan", "free")}}


@router.get("/config")
def auth_config() -> dict[str, Any]:
    return {"telegram": bool(os.getenv("TELEGRAM_LOGIN_BOT_TOKEN", "")), "telegram_bot": os.getenv("TELEGRAM_LOGIN_BOT_USERNAME", "")}
