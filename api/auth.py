"""Авторизация: email+пароль, серверные сессии, Telegram Login Widget."""
from __future__ import annotations

import hashlib
import hmac
import os
import re
import secrets
import smtplib
import ssl
import time
from email.message import EmailMessage
from email.utils import formataddr
from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, HTTPException, Request, Response
from pymongo import MongoClient, ASCENDING
from pydantic import BaseModel, Field

router = APIRouter(prefix="/api/auth", tags=["auth"])

# Имя БД и адрес Mongo — как в main.py, чтобы тестовый/стейджинг-инстанс
# (VITRINA_DB=vitrina_test) не писал пользователей и сессии в прод-коллекции.
db = MongoClient(
    os.getenv("VITRINA_MONGO_URI", os.getenv("MONGO_URI", "mongodb://192.168.51.254:27017")),
    serverSelectionTimeoutMS=5000,
)[os.getenv("VITRINA_DB", "vitrina")]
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
APP_BASE_URL = os.getenv("APP_BASE_URL", "https://morzex.online").rstrip("/")
VERIFY_TTL = 24 * 3600


def _log_private(path: str, line: str) -> None:
    """Логи с письмами/ссылками — только владельцу процесса (0600)."""
    try:
        fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_APPEND, 0o600)
        with os.fdopen(fd, "a") as fh:
            fh.write(line)
        os.chmod(path, 0o600)
    except OSError:
        pass


def send_email(to: str, subject: str, text: str) -> bool:
    """SMTP из env (Яндекс 360 / любой). Без настроек — пишем письмо в лог."""
    host = os.getenv("SMTP_HOST", "")
    user = os.getenv("SMTP_USER", "")
    password = os.getenv("SMTP_PASS", "")
    sender = os.getenv("SMTP_FROM", user or "no-reply@morzex.online")
    if not host or not user or not password:
        _log_private("/tmp/vitrina-email.log", f"{now().isoformat()} TO={to} SUBJECT={subject}\n{text}\n---\n")
        return False
    msg = EmailMessage()
    msg["From"] = formataddr(("morzex", sender))
    msg["To"] = to
    msg["Subject"] = subject
    msg.set_content(text)
    port = int(os.getenv("SMTP_PORT", "465"))
    try:
        if port == 465:
            with smtplib.SMTP_SSL(host, port, context=ssl.create_default_context(), timeout=20) as smtp:
                smtp.login(user, password)
                smtp.send_message(msg)
        else:
            with smtplib.SMTP(host, port, timeout=20) as smtp:
                smtp.starttls(context=ssl.create_default_context())
                smtp.login(user, password)
                smtp.send_message(msg)
        return True
    except Exception as exc:  # noqa: BLE001
        _log_private("/tmp/vitrina-email.log", f"{now().isoformat()} SEND_FAIL {type(exc).__name__}: {exc} TO={to}\n")
        return False


def issue_verify_token(user_id: str, email: str) -> str:
    token = secrets.token_urlsafe(32)
    users.update_one({"_id": user_id}, {"$set": {
        "verify_hash": hashlib.sha256(token.encode()).hexdigest(),
        "verify_expires": datetime.fromtimestamp(time.time() + VERIFY_TTL, timezone.utc),
    }})
    link = f"{APP_BASE_URL}/verify?token={token}"
    send_email(email, "Подтвердите почту — morzex", (
        "Здравствуйте!\n\nПодтвердите адрес почты, чтобы пользоваться кабинетом и оплатой:\n"
        f"{link}\n\nСсылка действует 24 часа. Если вы не регистрировались — просто проигнорируйте письмо."
    ))
    return link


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
            # последний хоп дописал наш прокси; первый клиент может подделать
            return fwd.split(",")[-1].strip()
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
        "email_verified": bool(user.get("email_verified")),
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
        "created_at": now(), "demo_used": 0, "email_verified": False,
    })
    issue_verify_token(uid, email)
    start_session(response, uid, is_secure(request))
    return {"ok": True, "user": {"id": uid, "email": email, "name": data.name.strip(), "plan": "free"}}


@router.post("/login")
def login(data: LoginIn, request: Request, response: Response) -> dict[str, Any]:
    rate_limit(request, "login", 12, 900)
    email = data.email.strip().lower()
    # перебор по конкретному аккаунту с разных IP тоже режем
    rate_limit(request, f"login:{hashlib.sha256(email.encode()).hexdigest()[:16]}", 10, 900)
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
    rate_limit(request, "telegram", 20, 3600)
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


@router.get("/verify")
def verify_email(token: str) -> dict[str, Any]:
    h = hashlib.sha256(token.encode()).hexdigest()
    user = users.find_one({"verify_hash": h})
    if not user:
        raise HTTPException(status_code=400, detail="Ссылка недействительна или уже использована")
    exp = user.get("verify_expires")
    if exp and exp.replace(tzinfo=timezone.utc) < now():
        raise HTTPException(status_code=400, detail="Срок действия ссылки истёк — запросите новую")
    users.update_one({"_id": user["_id"]}, {
        "$set": {"email_verified": True},
        "$unset": {"verify_hash": "", "verify_expires": ""},
    })
    return {"ok": True, "email": user.get("email", "")}


@router.post("/resend")
def resend_verification(request: Request) -> dict[str, Any]:
    user = current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Не авторизован")
    if user.get("email_verified"):
        return {"ok": True, "already": True}
    rate_limit(request, "resend", 5, 3600)
    doc = users.find_one({"_id": user["id"]}) or {}
    if not doc.get("email"):
        raise HTTPException(status_code=400, detail="У аккаунта нет email")
    issue_verify_token(user["id"], doc["email"])
    return {"ok": True}


@router.get("/config")
def auth_config() -> dict[str, Any]:
    email_ready = bool(os.getenv("SMTP_HOST") and os.getenv("SMTP_USER") and os.getenv("SMTP_PASS"))
    return {
        "telegram": bool(os.getenv("TELEGRAM_LOGIN_BOT_TOKEN", "")),
        "telegram_bot": os.getenv("TELEGRAM_LOGIN_BOT_USERNAME", ""),
        "email": email_ready,
    }
