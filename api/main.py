"""
VITRINA — API
FastAPI + MongoDB (192.168.51.254:27017, db=vitrina)

Эндпоинты:
  GET  /api/health          — состояние сервиса и Mongo
  GET  /api/version         — версия из package.json и uptime процесса
  GET  /api/showcase        — карточки товаров для бегущих строк
  GET  /api/plans           — тарифы
  GET  /api/stats           — цифры для KPI-блока
  GET  /api/faq             — вопросы/ответы
  POST /api/lead            — заявка с лендинга
  POST /api/demo            — создать демо-задание генерации
  GET  /api/demo/{job_id}   — прогресс демо-задания
"""
from __future__ import annotations

import base64
import json
import os
import re
import subprocess
import threading
import time
import urllib.error
import urllib.request
import uuid
from datetime import datetime, timedelta, timezone
from typing import Annotated, Any, Literal

from pathlib import Path

from fastapi import FastAPI, Header, HTTPException, Query, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from pydantic import BaseModel, Field
from pymongo import ASCENDING, MongoClient

MONGO_URI = os.getenv("VITRINA_MONGO_URI", "mongodb://192.168.51.254:27017")
DB_NAME = os.getenv("VITRINA_DB", "vitrina")

client = MongoClient(MONGO_URI, serverSelectionTimeoutMS=4000, tz_aware=True)
db = client[DB_NAME]

app = FastAPI(title="VITRINA API", version="0.1.0", docs_url="/api/docs", openapi_url="/api/openapi.json")

ALLOWED_ORIGINS = [
    "https://morzex.online",
    "https://www.morzex.online",
    "http://morzex.online",
    "http://www.morzex.online",
    "http://192.168.51.189:8000",
    "http://192.168.51.189:5173",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:8000",
    "http://127.0.0.1:8000",
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)
import auth as auth_mod  # noqa: E402

app.include_router(auth_mod.router)

app.add_middleware(
    TrustedHostMiddleware,
    allowed_hosts=[
        "morzex.online", "www.morzex.online",
        "192.168.51.189", "10.10.10.5", "localhost", "127.0.0.1", "testserver",
    ],
)
# API отдаёт JSON (стили/промпты — десятки КБ), сжимаем на лету
app.add_middleware(GZipMiddleware, minimum_size=1024)

MAX_BODY_BYTES = 16 * 1024 * 1024  # демо принимает фото до 14 МБ base64


@app.middleware("http")
async def hardening_headers(request: Request, call_next):
    """Лимит тела запроса, кэш статики и базовые security-заголовки."""
    length = request.headers.get("content-length")
    if length and length.isdigit() and int(length) > MAX_BODY_BYTES:
        return JSONResponse(status_code=413, content={"detail": "Слишком большой запрос"})
    response = await call_next(request)
    path = request.url.path
    if path.startswith("/assets/"):
        response.headers.setdefault("cache-control", "public, max-age=31536000, immutable")
    elif path.startswith("/img/"):
        response.headers.setdefault("cache-control", "public, max-age=3600")
    elif path.startswith("/api/"):
        response.headers.setdefault("cache-control", "no-store")
    response.headers.setdefault("x-content-type-options", "nosniff")
    response.headers.setdefault("referrer-policy", "strict-origin-when-cross-origin")
    response.headers.setdefault("x-frame-options", "SAMEORIGIN")
    response.headers.setdefault("permissions-policy", "camera=(), microphone=(), geolocation=()")
    if "server" in response.headers:
        del response.headers["server"]
    return response


def now() -> datetime:
    return datetime.now(timezone.utc)


START_MONOTONIC = time.monotonic()
PACKAGE_JSON = Path(__file__).resolve().parent.parent / "package.json"


@app.on_event("startup")
def on_startup() -> None:
    """Индексы создаём терпимо: конфликт имени/опций не должен ронять сервис."""
    indexes = [
        ("showcase", [("order", ASCENDING)]),
        ("leads", [("created_at", ASCENDING)]),
        ("jobs", [("created_at", ASCENDING)]),
        ("jobs", [("job_id", ASCENDING)]),
        ("jobs", [("user_id", ASCENDING), ("status", ASCENDING), ("created_at", ASCENDING)]),
        ("jobs", [("status", ASCENDING), ("created_at", ASCENDING)]),
        ("demo_events", [("kind", ASCENDING), ("created_at", ASCENDING)]),
        ("demo_events", [("cookie_id", ASCENDING), ("kind", ASCENDING), ("created_at", ASCENDING)]),
        ("demo_events", [("ip", ASCENDING), ("kind", ASCENDING), ("created_at", ASCENDING)]),
        ("demo_events", [("fp", ASCENDING), ("kind", ASCENDING), ("created_at", ASCENDING)]),
        ("demo_events", [("user_id", ASCENDING), ("kind", ASCENDING), ("created_at", ASCENDING)]),
        ("prompts_library", [("name", ASCENDING)]),
        ("prompts_library", [("category_name", ASCENDING), ("subcategory", ASCENDING)]),
        ("analysis", [("created_at", ASCENDING)]),
        ("plans", [("order", ASCENDING)]),
        ("faq", [("order", ASCENDING)]),
        ("categories", [("order", ASCENDING)]),
        ("styles", [("order", ASCENDING)]),
        ("prompts", [("code", ASCENDING)]),
    ]
    for coll, keys in indexes:
        try:
            db[coll].create_index(keys)
        except Exception as exc:  # noqa: BLE001
            with open("/tmp/vitrina-index.log", "a") as fh:
                fh.write(f"{now().isoformat()} {coll} {keys}: {type(exc).__name__}\n")

    # «зависшие» задания иначе навсегда занимают очередь DEMO_MAX_RUNNING
    db.jobs.update_many(
        {"status": "running", "created_at": {"$lt": now() - timedelta(minutes=10)}},
        {"$set": {"status": "failed", "error": "stale", "finished_at": now()}},
    )
    # хвосты временных файлов от упавших воркеров
    for p in Path("/tmp").glob("vitrina_ref_*"):
        try:
            if p.is_file() and time.time() - p.stat().st_mtime > 3600:
                p.unlink()
        except OSError:
            pass


@app.get("/api/health")
def health() -> dict[str, Any]:
    try:
        version = client.server_info().get("version")
        mongo_ok = True
    except Exception:  # noqa: BLE001
        # наружу не отдаём текст ошибки — в нём бывают адреса и детали инфраструктуры
        version, mongo_ok = "unavailable", False
    return {
        "status": "ok" if mongo_ok else "degraded",
        "mongo": {"ok": mongo_ok, "version": version, "db": DB_NAME},
        "time": now().isoformat(),
    }


@app.get("/api/version")
def version() -> dict[str, Any]:
    try:
        app_version = json.loads(PACKAGE_JSON.read_text(encoding="utf-8")).get("version", "unknown")
    except Exception:  # noqa: BLE001
        app_version = "unknown"
    return {
        "version": app_version,
        "uptime_seconds": round(time.monotonic() - START_MONOTONIC, 3),
    }


@app.get("/api/showcase")
def showcase(limit: int = 24) -> dict[str, Any]:
    limit = max(1, min(limit, 100))
    items = list(db.showcase.find({}, {"_id": 0}).sort("order", ASCENDING).limit(limit))
    return {"items": items, "count": len(items)}


@app.get("/api/plans")
def plans() -> dict[str, Any]:
    items = list(db.plans.find({}, {"_id": 0}).sort("order", ASCENDING))
    return {"items": items}


@app.get("/api/stats")
def stats() -> dict[str, Any]:
    doc = db.stats.find_one({}, {"_id": 0}) or {}
    return doc


@app.get("/api/faq")
def faq() -> dict[str, Any]:
    items = list(db.faq.find({}, {"_id": 0}).sort("order", ASCENDING))
    return {"items": items}


class Lead(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    contact: str = Field(min_length=3, max_length=160)
    shop: str | None = Field(default=None, max_length=200)
    plan: str | None = Field(default=None, max_length=60)
    message: str | None = Field(default=None, max_length=1000)
    source: str = Field(default="landing", max_length=60)


@app.post("/api/lead")
def create_lead(lead: Lead, request: Request) -> dict[str, Any]:
    """Заявка с лендинга. Без авторизации — поэтому режем флуд по IP и глобально."""
    ip = client_ip(request)
    hour_ago = now() - timedelta(hours=1)
    if not is_privileged(request):
        if db.leads.count_documents({"ip": ip, "created_at": {"$gte": hour_ago}}) >= 10:
            raise HTTPException(status_code=429, detail="Слишком много заявок — попробуйте позже")
        if db.leads.count_documents({"created_at": {"$gte": hour_ago}}) >= 120:
            raise HTTPException(status_code=429, detail="Слишком много заявок — попробуйте позже")
    doc = lead.model_dump()
    doc["created_at"] = now()
    doc["status"] = "new"
    doc["ip"] = ip
    res = db.leads.insert_one(doc)
    return {"ok": True, "id": str(res.inserted_id)}


class DemoRequest(BaseModel):
    product: str = Field(min_length=1, max_length=800)
    category: str = Field(default="other", max_length=60)
    style: str = Field(default="", max_length=40)
    description: str = Field(default="", max_length=1200)
    attributes: list[Annotated[str, Field(max_length=120)]] = Field(default_factory=list, max_length=20)
    image_b64: str | None = Field(default=None, max_length=14_000_000)


DEMO_IMG = Path(__file__).resolve().parent.parent / "public" / "img"
DEMO_KEY_FILE = Path.home() / ".local/state/wg/marketllm.key"
DEMO_LIMIT_PER_HOUR = 60
DEMO_MAX_RUNNING = 3
MAX_UPLOAD_BYTES = 10 * 1024 * 1024


def _log_private(path: str, line: str) -> None:
    """Логи с пользовательскими данными пишем только владельцу (0600)."""
    try:
        fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_APPEND, 0o600)
        with os.fdopen(fd, "a") as fh:
            fh.write(line)
        os.chmod(path, 0o600)  # файл мог достаться с 0644 от прошлых версий
    except OSError:
        pass


def decode_image_b64(raw_b64: str) -> bytes:
    """Декодирует data-URL/base64, проверяет размер и сигнатуру картинки."""
    raw = raw_b64.split(",", 1)[-1]
    if len(raw) * 3 // 4 > MAX_UPLOAD_BYTES:
        raise ValueError("image_too_large")
    try:
        data = base64.b64decode(raw, validate=False)
    except Exception as exc:  # noqa: BLE001
        raise ValueError("bad_base64") from exc
    if not data or len(data) > MAX_UPLOAD_BYTES:
        raise ValueError("image_too_large")
    if data.startswith(b"\x89PNG\r\n\x1a\n") or data.startswith(b"\xff\xd8\xff"):
        return data
    if data.startswith(b"RIFF") and data[8:12] == b"WEBP":
        return data
    raise ValueError("unsupported_image")


def demo_prompt(req: DemoRequest) -> str:
    cat_doc = db.categories.find_one({"code": req.category}) if req.category else None
    attrs = "; ".join([a for a in req.attributes if a.strip()])[:400]
    if cat_doc:
        head = (
            f"Создай профессиональную продающую карточку товара для Wildberries/Ozon.\n"
            f"Товар: {req.product}. Категория: {cat_doc['name']} ({cat_doc['desc']}).\n"
            f"Описание товара: {req.description or 'определи по названию и фото'}.\n"
            f"Подтверждённые характеристики: {attrs or 'определи по фото, без выдуманных цифр'}.\n"
            "Обязательно покажи 3-5 характеристик на плашках с иконками (материал, цвет, размер, особенность). "
            "Товар — главный объект, форма и цвет без изменений. Текст только на русском. "
            "НЕ выдумывай размеры, вес, объёмы, гарантии и любые цифры — только то, что есть в характеристиках. "
            "Вертикальный кадр 3:4.5, безопасные поля 40 px."
        )
        style_doc = db.styles.find_one({"code": req.style}) if req.style else None
        tail = f"\nСтиль съёмки: {style_doc['name']} — {style_doc['desc']}." if style_doc else ""
        return (head + tail)[:3900]

    style_doc = db.styles.find_one({"code": req.style}) if req.style else None
    if style_doc:
        base = (style_doc.get("prompt") or "").strip()
        head = (
            f"Товар: {req.product} (категория: {req.category}). "
            "Сохрани форму, цвет и фактуру товара без изменений. "
        )
        if base:
            # полный авторский промпт стиля + подстановка товара, держимся в лимите провайдера
            merged = f"{head}\n{base}"
            return merged[:3900]
        return (
            f"{head}\nСтиль: {style_doc['name']} — {style_doc['desc']}. "
            "Вертикальный кадр 3:4.5, не более трёх подписей на русском, без выдуманных характеристик."
        )
    doc = db.prompts.find_one({"code": "card_main"})
    template = doc["template"] if doc else (
        "Создай продающую карточку товара «[НАЗВАНИЕ ТОВАРА]» ([ОПИСАНИЕ ТОВАРА]) для маркетплейса. "
        "Товар — главный объект, вертикальный кадр 3:4.5, русские подписи, без выдуманных характеристик."
    )
    values = {
        "[НАЗВАНИЕ ТОВАРА]": req.product,
        "[ОПИСАНИЕ ТОВАРА]": f"категория {req.category}; определи материал, цвет и форму самостоятельно",
        "[ПРЕИМУЩЕСТВА]": "определи 3 очевидных преимущества по товару, без выдуманных цифр",
        "[АУДИТОРИЯ]": "определи самостоятельно",
        "[ПЛОЩАДКА]": "Wildberries / Ozon",
    }
    for k, v in values.items():
        template = template.replace(k, v)
    return template


def demo_worker(job_id: str, req: DemoRequest) -> None:
    prompt = demo_prompt(req)
    key = DEMO_KEY_FILE.read_text().strip() if DEMO_KEY_FILE.exists() else os.getenv("MARKETLLM_KEY", "")
    image_url = ""
    error = ""

    ref_path: Path | None = None
    if req.image_b64:
        try:
            ref_path = Path(f"/tmp/vitrina_ref_{job_id}.png")
            ref_path.write_bytes(decode_image_b64(req.image_b64))
            prompt += (
                "\nФОТО ТОВАРА загружено: используй именно его, сохрани форму, цвет и детали без изменений, "
                "меняй только окружение и добавляй графику вокруг."
            )
        except ValueError:
            # битый/слишком большой файл — генерируем без фото, но не молчим
            ref_path = None
            error = "bad_image"
        except Exception:  # noqa: BLE001
            ref_path = None
            error = "ref_write_failed"

    # ключ провайдера — через stdin-конфиг curl, чтобы он не светился в ps/proc
    auth_conf = ("header = \"Authorization: Bearer " + key + "\"\n").encode()
    attempts = 3 if ref_path else 2
    try:
        for attempt in range(attempts):
            current = db.jobs.find_one({"job_id": job_id}, {"status": 1}) or {}
            if current.get("status") not in (None, "running"):
                break  # задание уже закрыто (таймаут/кэш) — не жжём провайдера
            if ref_path and ref_path.exists():
                model = "gpt-image-2.6-flare" if attempt < 2 else "gpt-image-2.6-sunburst"
                cmd = ["curl", "-sS", "-m", "90", "--connect-timeout", "10", "--config", "-",
                       "-F", f"model={model}", "-F", f"image=@{ref_path}",
                       "-F", f"prompt={prompt}", "-F", "size=1024x1536",
                       "https://api.marketllmapi.ru/v1/images/edits"]
            else:
                model = "gpt-image-2.6-flare" if attempt < 2 else "gpt-image-2.6-sunburst"
                payload = json.dumps({"model": model, "prompt": prompt, "n": 1, "size": "1024x1536"})
                cmd = ["curl", "-sS", "-m", "90", "--connect-timeout", "10", "--config", "-",
                       "-H", "Content-Type: application/json", "-d", payload,
                       "https://api.marketllmapi.ru/v1/images/generations"]
            proc = subprocess.run(cmd, capture_output=True, input=auth_conf, timeout=120)
            raw = proc.stdout.decode(errors="replace")
            try:
                b64 = (json.loads(raw).get("data") or [{}])[0]["b64_json"]
            except Exception:
                _log_private("/tmp/vitrina-provider.log",
                             f"{now().isoformat()} attempt={attempt} model={model} rc={proc.returncode} "
                             f"photo={bool(ref_path)} len={len(prompt)} resp={raw[:220]!r}\n")
                time.sleep(2 + attempt * 3)
                continue
            DEMO_IMG.mkdir(parents=True, exist_ok=True)
            png = DEMO_IMG / f"demo_{job_id}.png"
            png.write_bytes(base64.b64decode(b64))
            from PIL import Image
            Image.open(png).convert("RGB").save(DEMO_IMG / f"demo_{job_id}.webp", "WEBP", quality=86, method=6)
            png.unlink(missing_ok=True)
            image_url = f"/img/demo_{job_id}.webp"
            break
    except Exception as exc:  # noqa: BLE001
        error = f"worker_error: {type(exc).__name__}"
    finally:
        if ref_path and ref_path.exists():
            ref_path.unlink(missing_ok=True)

    cached_flag = False
    if not image_url:
        # провайдер не ответил: показываем похожий пример из кэша и НЕ тратим лимит демо
        cached = db.jobs.find_one(
            {"status": "done", "image": {"$ne": ""}, "category": req.category}, sort=[("created_at", -1)]
        ) or db.jobs.find_one({"status": "done", "image": {"$ne": ""}}, sort=[("created_at", -1)])
        if cached and cached.get("image"):
            image_url = cached["image"]
        else:
            fallbacks = ["/img/s01.webp", "/img/s02.webp", "/img/s05.webp", "/img/s08.webp"]
            image_url = fallbacks[int(time.time()) % len(fallbacks)]
        cached_flag = True
        error = "provider_failed"
        db.demo_events.delete_one({"job_id": job_id})
        _log_private("/tmp/vitrina-provider.log",
                     f"{now().isoformat()} FALLBACK job={job_id} attempts={attempts}\n")

    if image_url:
        # генерация удалась: пометки bad_image/ref_write_failed/worker_error не должны
        # висеть в успешном задании (фронт показывает error как статус ошибки)
        error = ""

    doc = db.jobs.find_one({"job_id": job_id}) or {}
    started = doc.get("created_at") or now()
    db.jobs.update_one(
        {"job_id": job_id},
        {"$set": {
            "status": "done" if image_url else "failed",
            "image": image_url,
            "cached": cached_flag,
            "error": error,
            "finished_at": now(),
            "elapsed": round((now() - started).total_seconds(), 1),
            "cost_rub": 0.38,
        }},
    )


def _safe_errors(errors: Any) -> list[dict[str, Any]]:
    """Ошибки валидации без пользовательских значений: в input лежит тело целиком (до 14 МБ)."""
    out: list[dict[str, Any]] = []
    for err in errors[:8]:
        item: dict[str, Any] = {
            "type": str(err.get("type", ""))[:60],
            "loc": [str(x)[:40] for x in err.get("loc", [])][:4],
            "msg": str(err.get("msg", ""))[:200],
        }
        ctx = err.get("ctx")
        if isinstance(ctx, dict):
            item["ctx"] = {str(k): v for k, v in ctx.items() if isinstance(v, (int, float))}
        out.append(item)
    return out


@app.exception_handler(RequestValidationError)
async def validation_log(request: Request, exc: RequestValidationError) -> JSONResponse:
    """Пишем причину 422 в приватный лог, чтобы не гадать по «[object Object]»."""
    errors = _safe_errors(exc.errors())
    _log_private("/tmp/vitrina-422.log", f"{now().isoformat()} {request.url.path} {errors}\n")
    return JSONResponse(status_code=422, content={"detail": errors})



# ------------------------- ЛИМИТЫ ДЕМО (IP + cookie) -------------------------
import hashlib
import hmac
import secrets as _secrets

DEMO_SECRET_FILE = Path.home() / ".local/state/wg/demo.secret"
ADMIN_TOKEN_FILE = Path.home() / ".local/state/wg/admin.token"


def _demo_secret() -> bytes:
    if not DEMO_SECRET_FILE.exists():
        DEMO_SECRET_FILE.parent.mkdir(parents=True, exist_ok=True)
        DEMO_SECRET_FILE.write_text(_secrets.token_hex(32))
        DEMO_SECRET_FILE.chmod(0o600)
    return DEMO_SECRET_FILE.read_text().strip().encode()


def _sign(uid: str) -> str:
    sig = hmac.new(_demo_secret(), uid.encode(), hashlib.sha256).hexdigest()[:32]
    return f"{uid}.{sig}"


def _verify(raw: str | None) -> str | None:
    if not raw or "." not in raw:
        return None
    uid, sig = raw.rsplit(".", 1)
    good = hmac.new(_demo_secret(), uid.encode(), hashlib.sha256).hexdigest()[:32]
    return uid if hmac.compare_digest(sig, good) else None


def client_ip(request: Request) -> str:
    if os.getenv("TRUST_PROXY") == "1":
        fwd = request.headers.get("x-forwarded-for", "")
        if fwd:
            # берём ПОСЛЕДНИЙ хоп: его дописал наш прокси. Первый клиент подделывает,
            # иначе лимиты обходятся заголовком X-Forwarded-For.
            return fwd.split(",")[-1].strip()
    return request.client.host if request.client else "0.0.0.0"


def _admin_token() -> str:
    token = os.getenv("VITRINA_ADMIN_TOKEN", "")
    if not token and ADMIN_TOKEN_FILE.exists():
        token = ADMIN_TOKEN_FILE.read_text().strip()
    return token


def peer_ip(request: Request) -> str:
    """Адрес непосредственного пира. X-Forwarded-For здесь принципиально не читаем."""
    return request.client.host if request.client else ""


def is_privileged(request: Request) -> bool:
    """Админ-токен и — по явному разрешению — локальная сеть.

    Привилегия НЕ выводится из X-Forwarded-For: заголовок присылает сам клиент,
    и `X-Forwarded-For: 10.0.0.1` раньше давал анониму доступ к demo_reset,
    снимал лимиты и IDOR-гейт. Поэтому LAN-обход:
      * только при DEMO_BYPASS_LAN=1 (по умолчанию выключен);
      * только по адресу пира, а не по заголовку;
      * не применяется, если в запросе вообще есть forwarded-заголовки —
        за прокси реальный адрес клиента неизвестен, а поддельный нам не нужен.
    """
    token = request.headers.get("x-admin-token", "")
    expected = _admin_token()
    if token and expected and hmac.compare_digest(token, expected):
        return True
    if os.getenv("DEMO_BYPASS_LAN", "0") != "1":
        return False
    if request.headers.get("x-forwarded-for") or request.headers.get("forwarded"):
        return False
    ip = peer_ip(request)
    return ip in ("127.0.0.1", "::1") or ip.startswith("192.168.") or ip.startswith("10.")


def _demo_cookie_header(uid: str, secure: bool) -> str:
    parts = [f"vdid={_sign(uid)}", "Path=/", "Max-Age=63072000", "HttpOnly", "SameSite=Lax"]
    if secure:
        parts.append("Secure")
    return "; ".join(parts)


def demo_subject(request: Request, response: Response) -> dict[str, str]:
    """Единая точка привязки. Позже сюда добавится type=user/user_id."""
    uid = _verify(request.cookies.get("vdid"))
    if not uid:
        uid = _secrets.token_hex(12)
    response.set_cookie(
        "vdid", _sign(uid), max_age=63072000, httponly=True, samesite="lax",
        secure=auth_mod.is_secure(request), path="/",
    )
    ua = request.headers.get("user-agent", "")
    lang = request.headers.get("accept-language", "")
    platform = request.headers.get("sec-ch-ua-platform", "")
    fp = hashlib.sha1(f"{ua}|{lang}|{platform}".encode()).hexdigest()[:16]
    return {"type": "anon", "cookie_id": uid, "ip": client_ip(request), "fp": fp}


LIMITS = {
    # kind: (day, month, global_hour) — одинаково для cookie, IP и отпечатка
    "generate": (1, 3, 60),
    "analyze": (10, 40, 80),
}


def _count(kind: str, field: str, value: str, since: datetime) -> int:
    return db.demo_events.count_documents({field: value, "kind": kind, "created_at": {"$gte": since}})


def check_demo_limit(request: Request, response: Response, kind: str) -> dict[str, str]:
    subject = demo_subject(request, response)
    user = auth_mod.current_user(request)
    if user:
        subject["type"] = "user"
        subject["user_id"] = user["id"]

    if is_privileged(request):
        return subject

    if user:
        subject["type"] = "user"
        subject["user_id"] = user["id"]
        day_limit, month_limit, g_hour = (3, 60, 120) if kind == "generate" else (30, 300, 200)
        now_ts = now()
        day_ago = datetime.fromtimestamp(now_ts.timestamp() - 86400, timezone.utc)
        month_ago = datetime.fromtimestamp(now_ts.timestamp() - 30 * 86400, timezone.utc)
        if _count(kind, "user_id", user["id"], month_ago) >= month_limit:
            raise HTTPException(status_code=429, detail="Месячный лимит аккаунта исчерпан — оформите подписку")
        if _count(kind, "user_id", user["id"], day_ago) >= day_limit:
            raise HTTPException(status_code=429, detail="Дневной лимит аккаунта исчерпан — попробуйте завтра")
        return subject
    day_limit, month_limit, g_hour = LIMITS[kind]
    now_ts = now()
    day_ago = datetime.fromtimestamp(now_ts.timestamp() - 86400, timezone.utc)
    month_ago = datetime.fromtimestamp(now_ts.timestamp() - 30 * 86400, timezone.utc)
    hour_ago = datetime.fromtimestamp(now_ts.timestamp() - 3600, timezone.utc)

    cookie_value = _demo_cookie_header(subject["cookie_id"], auth_mod.is_secure(request))

    def blocked(message: str) -> None:
        raise HTTPException(status_code=429, detail=message, headers={"set-cookie": cookie_value})

    if _count(kind, "cookie_id", subject["cookie_id"], month_ago) >= month_limit:
        blocked("Лимит демо на этот браузер исчерпан (3 в месяц). Оформите подписку — или напишите нам.")
    if _count(kind, "cookie_id", subject["cookie_id"], day_ago) >= day_limit:
        blocked("Демо уже использовано. Повторить можно через 24 часа — или оформите подписку.")
    if _count(kind, "ip", subject["ip"], month_ago) >= month_limit:
        blocked("С вашего адреса лимит демо исчерпан на этот месяц. Напишите нам — поможем.")
    if _count(kind, "ip", subject["ip"], day_ago) >= day_limit:
        blocked("С вашего адреса сегодня лимит демо исчерпан. Попробуйте завтра.")
    # fp (sha1 от UA|Accept-Language|sec-ch-ua-platform) одинаковый у ВСЕХ посетителей
    # с тем же браузером/локалью/ОС, поэтому как лимит он не годится: один посетитель
    # закрывал демо всем остальным («Демо на этом устройстве уже использовано»).
    # Значение fp продолжаем писать в demo_events для аналитики, но не блокируем по нему.
    if db.demo_events.count_documents({"kind": kind, "created_at": {"$gte": hour_ago}}) >= g_hour:
        blocked("Демо перегружено — попробуйте через час.")
    return subject


def record_demo_event(subject: dict[str, str], kind: str, cost: float = 0.0, job_id: str = "") -> None:
    db.demo_events.insert_one({
        "type": subject.get("type", "anon"),
        "cookie_id": subject.get("cookie_id", ""),
        "ip": subject.get("ip", ""),
        "fp": subject.get("fp", ""),
        "user_id": subject.get("user_id", ""),
        "kind": kind,
        "cost_rub": cost,
        "job_id": job_id,
        "created_at": now(),
    })


@app.post("/api/demo")
def create_demo(req: DemoRequest, request: Request, response: Response) -> dict[str, Any]:
    subject = check_demo_limit(request, response, "generate")
    hour_ago = now().timestamp() - 3600
    recent = db.jobs.count_documents({"created_at": {"$gte": datetime.fromtimestamp(hour_ago, timezone.utc)}})
    if recent >= DEMO_LIMIT_PER_HOUR:
        raise HTTPException(status_code=429, detail="Слишком много демо за час — попробуйте позже")
    running = db.jobs.count_documents({"status": "running"})
    if running >= DEMO_MAX_RUNNING:
        raise HTTPException(status_code=429, detail="Очередь занята, попробуйте через минуту")

    job_id = uuid.uuid4().hex[:12]
    db.jobs.insert_one({
        "job_id": job_id,
        "user_id": subject.get("user_id", ""),
        # привязка к браузеру: /api/demo/{job_id} не должен отдавать чужую задачу
        "cookie_id": subject.get("cookie_id", ""),
        "fp": subject.get("fp", ""),
        **{k: v for k, v in req.model_dump().items() if k != "image_b64"},
        "with_photo": bool(req.image_b64),
        "created_at": now(),
        "status": "running",
        "image": "",
    })
    record_demo_event(subject, "generate", cost=0.38, job_id=job_id)
    threading.Thread(target=demo_worker, args=(job_id, req), daemon=True).start()
    return {"job_id": job_id, "seconds": 40}


DEMO_STAGES = [
    ("Разбираем товар и категорию", 0.0, 0.18),
    ("Готовим сцену и свет", 0.18, 0.45),
    ("Собираем обложку", 0.45, 0.88),
    ("Проверяем текст и формат", 0.88, 1.0),
]



# ---------------------- БИБЛИОТЕКА ПРОМПТОВ (импорт) ------------------------
@app.get("/api/prompts/library")
def prompts_library(
    q: str = Query(default="", max_length=200),
    category: str = Query(default="", max_length=80),
    subcategory: str = Query(default="", max_length=80),
    limit: int = 20,
    skip: int = 0,
) -> dict[str, Any]:
    flt: dict[str, Any] = {}
    if category:
        flt["category_name"] = category
    if subcategory:
        flt["subcategory"] = subcategory
    if q:
        # re.escape обязателен: иначе пользовательский regex/оператор Mongo уходит в запрос
        flt["$or"] = [
            {"name": {"$regex": re.escape(q), "$options": "i"}},
            {"prompt": {"$regex": re.escape(q), "$options": "i"}},
            {"subcategory": {"$regex": re.escape(q), "$options": "i"}},
        ]
    limit = max(1, min(limit, 100))
    skip = max(0, skip)
    total = db.prompts_library.count_documents(flt)
    cur = db.prompts_library.find(flt, {"_id": 0, "old_preview": 0, "text_hash": 0}).sort("name", 1).skip(skip).limit(limit)
    return {"total": total, "items": list(cur)}


@app.get("/api/account/generations")
def account_generations(request: Request, limit: int = 20) -> dict[str, Any]:
    user = auth_mod.current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Не авторизован")
    cur = db.jobs.find(
        {"user_id": user["id"], "status": "done"},
        {"_id": 0, "job_id": 1, "product": 1, "image": 1, "created_at": 1, "cached": 1},
    ).sort("created_at", -1).limit(max(1, min(limit, 100)))
    return {"items": list(cur)}


@app.get("/api/prompts/library/stats")
def prompts_library_stats() -> dict[str, Any]:
    total = db.prompts_library.count_documents({})
    by_cat = list(db.prompts_library.aggregate([
        {"$group": {"_id": "$category_name", "n": {"$sum": 1}}},
        {"$sort": {"n": -1}},
    ]))
    return {"total": total, "categories": [{"name": c["_id"] or "—", "count": c["n"]} for c in by_cat]}

class QuestionsIn(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: str = Field(default="", max_length=1000)
    category: str = Field(default="", max_length=60)


@app.post("/api/demo/questions")
def demo_questions(data: QuestionsIn) -> dict[str, Any]:
    """Вопросы по товару без фото — текстовой моделью."""
    cat = db.categories.find_one({"code": data.category}) if data.category else None
    doc = db.prompts.find_one({"code": "questions_prompt"}) or {}
    template = doc.get("template") or (
        "Ты товаровед маркетплейса. По товару придумай 2-3 уточняющих вопроса с вариантами ответов, "
        "чтобы точнее описать карточку. Верни JSON: {\"questions\": [{\"q\": \"Какой материал?\", "
        "\"options\": [\"Металл\", \"Кожа\"]}]}. Не спрашивай очевидное."
    )
    prompt = (template
              .replace("{title}", data.title)
              .replace("{description}", data.description or "—")
              .replace("{category}", cat["name"] if cat else "—"))
    key = DEMO_KEY_FILE.read_text().strip() if DEMO_KEY_FILE.exists() else os.getenv("MARKETLLM_KEY", "")
    body = {"model": "deepseek-v4.1-flash", "messages": [{"role": "user", "content": prompt}],
            "max_tokens": 600, "temperature": 0.4}
    req = urllib.request.Request("https://api.marketllmapi.ru/v1/chat/completions",
        data=json.dumps(body).encode(),
        headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            raw = json.loads(resp.read().decode())
        content = (raw.get("choices") or [{}])[0].get("message", {}).get("content", "")
        text = content.strip()
        if "```" in text:
            text = text.split("```")[1].lstrip("json")
        start, end = text.find("{"), text.rfind("}")
        parsed = json.loads(text[start:end + 1]) if start != -1 and end > start else {}
        return {"questions": _as_questions(parsed.get("questions"))}
    except Exception as exc:  # noqa: BLE001
        return {"questions": [], "error": type(exc).__name__}


@app.get("/api/demo/available")
def demo_available(request: Request, response: Response) -> dict[str, Any]:
    """Можно ли запустить демо — без списания лимита."""
    subject = demo_subject(request, response)
    user = auth_mod.current_user(request)
    if user:
        subject["type"] = "user"; subject["user_id"] = user["id"]
    if is_privileged(request):
        return {"available": True, "reason": "privileged", "authed": bool(user)}
    day_ago = datetime.fromtimestamp(now().timestamp() - 86400, timezone.utc)
    month_ago = datetime.fromtimestamp(now().timestamp() - 30 * 86400, timezone.utc)
    if user:
        used_day = _count("generate", "user_id", user["id"], day_ago)
        return {"available": used_day < 3, "reason": "user_day", "authed": True}
    checks = (
        ("cookie_id", subject["cookie_id"]),
        ("ip", subject["ip"]),
        # fp не проверяем: он общий для всех с тем же браузером/локалью (см. check_demo_limit)
    )
    for field, value in checks:
        if not value:
            continue
        if _count("generate", field, value, month_ago) >= 3:
            return {"available": False, "reason": f"{field}_month", "authed": False}
        if _count("generate", field, value, day_ago) >= 1:
            return {"available": False, "reason": f"{field}_day", "authed": False}
    return {"available": True, "reason": "ok", "authed": False}


@app.post("/api/demo/reset")
def demo_reset(request: Request, response: Response) -> dict[str, Any]:
    """Сброс лимитов демо — только админ/локальная сеть (dev-кнопка в демо).

    Раньше эндпоинт был открыт всем и обнулял лимиты любому желающему.
    """
    if not is_privileged(request):
        raise HTTPException(status_code=403, detail="Сброс лимитов доступен только администратору")
    subject = demo_subject(request, response)
    removed = db.demo_events.delete_many({
        "$or": [{"cookie_id": subject["cookie_id"]}, {"ip": subject["ip"]}],
    }).deleted_count
    return {"ok": True, "removed": removed}


@app.get("/api/demo/{job_id}")
def demo_status(job_id: str, request: Request) -> dict[str, Any]:
    if not re.fullmatch(r"[A-Za-z0-9_-]{6,64}", job_id):
        raise HTTPException(status_code=404, detail="job not found")
    job = db.jobs.find_one({"job_id": job_id}, {"_id": 0})
    if not job:
        raise HTTPException(status_code=404, detail="job not found")
    # IDOR: задача доступна только своему браузеру/аккаунту (или админу).
    # Отпечаток (fp) владельцем НЕ считается: UA/Accept-Language одинаковы у всех
    # с тем же браузером, и запрос без куки проходил гейт. Только cookie или user_id.
    # Старые задания без cookie_id/user_id пропускаем — иначе сломается поллинг уже
    # запущенных демо.
    if not is_privileged(request):
        user = auth_mod.current_user(request)
        owner_user = job.get("user_id") or ""
        owner_cookie = job.get("cookie_id") or ""
        same_user = bool(user and owner_user and owner_user == user["id"])
        if owner_user:
            # задача аккаунта — только сам аккаунт (или админ)
            if not same_user:
                raise HTTPException(status_code=404, detail="job not found")
        elif owner_cookie:
            uid = _verify(request.cookies.get("vdid"))
            if not (uid and uid == owner_cookie):
                raise HTTPException(status_code=404, detail="job not found")

    elapsed = (now() - job["created_at"]).total_seconds()
    done = job.get("status") in ("done", "failed")
    if not done and elapsed > 180:
        cached = db.jobs.find_one({"status": "done", "image": {"$ne": ""}}, sort=[("created_at", -1)])
        image = cached["image"] if cached else "/img/s01.webp"
        db.jobs.update_one({"job_id": job_id}, {"$set": {
            "status": "done", "image": image, "cached": True, "error": "",
            "finished_at": now(), "elapsed": round(elapsed, 1)}})
        job = db.jobs.find_one({"job_id": job_id}, {"_id": 0}) or job
        done = True
    progress = 1.0 if done else min(0.97, elapsed / 40.0)
    label = "Готово" if done else next((t for t, a, b in DEMO_STAGES if a <= progress < b), DEMO_STAGES[-1][0])

    return {
        "job_id": job_id,
        "status": job.get("status", "running"),
        "progress": round(progress, 3),
        "stage": label,
        "elapsed": round(elapsed, 1),
        "image": job.get("image", ""),
        "cached": bool(job.get("cached")),
        "error": job.get("error", ""),
        "product": job.get("product", ""),
    }


# ------------------------------- ПРОМПТЫ -----------------------------------
class RenderRequest(BaseModel):
    code: str = Field(default="card_main", max_length=60)
    product: str = Field(min_length=1, max_length=200)
    description: str = Field(default="", max_length=2000)
    benefits: list[Annotated[str, Field(max_length=200)]] = Field(default_factory=list, max_length=20)
    audience: str = Field(default="", max_length=400)
    marketplace: str = Field(default="Wildberries / Ozon", max_length=80)


def render_template(template: str, req: RenderRequest) -> str:
    benefits = "; ".join(b.strip() for b in req.benefits if b.strip()) or "определи самостоятельно по описанию товара"
    values = {
        "[НАЗВАНИЕ ТОВАРА]": req.product,
        "[ОПИСАНИЕ ТОВАРА]": req.description.strip() or "не указано, определи по названию и категории",
        "[ПРЕИМУЩЕСТВА]": benefits,
        "[АУДИТОРИЯ]": req.audience.strip() or "определи самостоятельно по товару и цене",
        "[ПЛОЩАДКА]": req.marketplace,
        "[ОПИСАНИЕ, МАТЕРИАЛ, ЦВЕТ, РАЗМЕР, ОСОБЕННОСТИ]": req.description.strip() or "не указано",
        "[3–5 КЛЮЧЕВЫХ ПРЕИМУЩЕСТВ]": benefits,
        "[КТО ПОКУПАЕТ — если неизвестно, определи самостоятельно]": req.audience.strip() or "определи самостоятельно",
    }
    out = template
    for k, v in values.items():
        out = out.replace(k, v)
    return out


@app.get("/api/prompts")
def prompts_list(full: int = 1, x_admin_token: str | None = Header(default=None)) -> dict[str, Any]:
    """Шаблоны промптов — внутренний контент (IP проекта), отдаём только админу."""
    admin_guard(x_admin_token)
    projection = {"_id": 0} if full else {"_id": 0, "code": 1, "order": 1, "kind": 1, "title": 1}
    items = list(db.prompts.find({}, projection).sort("order", ASCENDING))
    return {"items": items, "count": len(items)}


@app.get("/api/prompts/{code}")
def prompt_one(code: str, x_admin_token: str | None = Header(default=None)) -> dict[str, Any]:
    admin_guard(x_admin_token)
    doc = db.prompts.find_one({"code": code}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="prompt not found")
    return doc


@app.put("/api/prompts/{code}")
def prompt_update(code: str, payload: dict[str, Any], x_admin_token: str | None = Header(default=None)) -> dict[str, Any]:
    admin_guard(x_admin_token)
    allowed: dict[str, Any] = {}
    for key in ("title", "template"):
        value = payload.get(key)
        if isinstance(value, str):
            allowed[key] = value[:20000]
    if isinstance(payload.get("enabled"), bool):
        allowed["enabled"] = payload["enabled"]
    if not allowed:
        raise HTTPException(status_code=400, detail="nothing to update")
    res = db.prompts.update_one({"code": code}, {"$set": allowed})
    if not res.matched_count:
        raise HTTPException(status_code=404, detail="prompt not found")
    return {"ok": True, "updated": list(allowed)}


@app.post("/api/prompts/render")
def prompt_render(req: RenderRequest, x_admin_token: str | None = Header(default=None)) -> dict[str, Any]:
    """Рендер шаблона с подстановкой. Только админ: ответ содержит текст шаблона,
    а GET /api/prompts закрыт тем же гейтом — публично светить IP проекта нельзя.
    Фронтенд эндпоинт не использует."""
    admin_guard(x_admin_token)
    doc = db.prompts.find_one({"code": req.code}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="prompt not found")
    text = render_template(doc["template"], req)
    return {"code": req.code, "title": doc["title"], "prompt": text, "length": len(text)}


@app.get("/api/leads")
def leads(x_admin_token: str | None = Header(default=None), limit: int = 20) -> dict[str, Any]:
    """Заявки содержат контакты — только для админа (дубль /api/admin/leads)."""
    admin_guard(x_admin_token)
    limit = max(1, min(limit, 100))
    items = list(db.leads.find({}, {"_id": 0}).sort("created_at", -1).limit(limit))
    return {"items": items, "count": db.leads.count_documents({})}



# -------------------------------- СТИЛИ ------------------------------------
@app.get("/api/styles")
def styles(response: Response, full: int = 0) -> dict[str, Any]:
    """Каталог стилей. По умолчанию без длинных prompt (48 стилей × ~1 КБ) — фронту они не нужны.
    Полный набор для админки: /api/styles?full=1."""
    projection = {"_id": 0} if full else {"_id": 0, "prompt": 0}
    docs = list(db.styles.find({}, projection).sort("order", ASCENDING))
    groups: list[dict[str, Any]] = []
    index: dict[str, dict[str, Any]] = {}
    for d in docs:
        g = index.get(d["group"])
        if not g:
            g = {"code": d["group"], "name": d["group_name"], "styles": []}
            index[d["group"]] = g
            groups.append(g)
        item = {
            "code": d["code"], "name": d["name"], "group": d["group"],
            "preview": d.get("preview", ""),
        }
        if full:
            item["prompt"] = d.get("prompt", "")
        g["styles"].append(item)
    response.headers["cache-control"] = "public, max-age=300"
    return {"items": groups, "count": len(docs)}


# -------------------------------- АДМИНКА ----------------------------------

def admin_guard(token: str | None) -> None:
    """Токен из env (start.sh читает ~/.local/state/wg/admin.token) или из файла.
    Дефолтного «vitrina-admin» больше нет — при отсутствии токена админка закрыта."""
    expected = _admin_token()
    if not expected or not token or not hmac.compare_digest(token, expected):
        raise HTTPException(status_code=401, detail="bad admin token")


@app.get("/api/admin/session")
def admin_session(x_admin_token: str | None = Header(default=None)) -> dict[str, Any]:
    admin_guard(x_admin_token)
    return {"ok": True}


@app.get("/api/admin/leads")
def admin_leads(x_admin_token: str | None = Header(default=None), limit: int = 100) -> dict[str, Any]:
    admin_guard(x_admin_token)
    limit = max(1, min(limit, 500))
    items = list(db.leads.find({}, {"_id": 0}).sort("created_at", -1).limit(limit))
    return {"items": items, "count": db.leads.count_documents({})}


@app.get("/api/admin/jobs")
def admin_jobs(x_admin_token: str | None = Header(default=None), limit: int = 100) -> dict[str, Any]:
    admin_guard(x_admin_token)
    limit = max(1, min(limit, 500))
    # cookie_id/fp — служебные идентификаторы браузера, админке не нужны
    items = list(db.jobs.find({}, {"_id": 0, "cookie_id": 0, "fp": 0}).sort("created_at", -1).limit(limit))
    return {"items": items, "count": db.jobs.count_documents({})}


@app.get("/api/admin/styles")
def admin_styles(x_admin_token: str | None = Header(default=None)) -> dict[str, Any]:
    admin_guard(x_admin_token)
    items = list(db.styles.find({}, {"_id": 0}).sort("order", ASCENDING))
    return {"items": items, "count": len(items)}


@app.put("/api/admin/styles/{code}")
def admin_style_update(code: str, payload: dict[str, Any], x_admin_token: str | None = Header(default=None)) -> dict[str, Any]:
    admin_guard(x_admin_token)
    allowed: dict[str, Any] = {}
    for key in ("name", "group_name", "desc", "prompt", "preview"):
        value = payload.get(key)
        if isinstance(value, str):
            allowed[key] = value[:20000]
    order = payload.get("order")
    if isinstance(order, int) and not isinstance(order, bool):
        allowed["order"] = order
    if not allowed:
        raise HTTPException(status_code=400, detail="nothing to update")
    res = db.styles.update_one({"code": code}, {"$set": allowed})
    if not res.matched_count:
        raise HTTPException(status_code=404, detail="style not found")
    return {"ok": True, "updated": list(allowed)}


CONTENT_COLLECTIONS = {"showcase": "showcase", "plans": "plans", "faq": "faq"}


@app.get("/api/admin/content/{key}")
def admin_content_get(key: str, x_admin_token: str | None = Header(default=None)) -> dict[str, Any]:
    admin_guard(x_admin_token)
    col = CONTENT_COLLECTIONS.get(key)
    if not col:
        raise HTTPException(status_code=404, detail="unknown content")
    items = list(db[col].find({}, {"_id": 0}).sort("order", ASCENDING))
    return {"items": items}


@app.put("/api/admin/content/{key}")
def admin_content_put(key: str, payload: dict[str, Any], x_admin_token: str | None = Header(default=None)) -> dict[str, Any]:
    admin_guard(x_admin_token)
    col = CONTENT_COLLECTIONS.get(key)
    if not col:
        raise HTTPException(status_code=404, detail="unknown content")
    items = payload.get("items")
    if not isinstance(items, list) or not items:
        raise HTTPException(status_code=400, detail="items must be a non-empty list")
    if len(items) > 500 or not all(isinstance(it, dict) for it in items):
        raise HTTPException(status_code=400, detail="items must be a list of objects (max 500)")
    db[col].delete_many({})
    db[col].insert_many([{k: v for k, v in it.items() if k != "_id"} for it in items])
    return {"ok": True, "count": len(items)}


@app.post("/api/admin/prompt-preview/{code}")
def admin_prompt_preview(code: str, x_admin_token: str | None = Header(default=None)) -> dict[str, Any]:
    """Запускает генерацию превью стиля в фоне (без блокировки запроса)."""
    admin_guard(x_admin_token)
    doc = db.styles.find_one({"code": code}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="style not found")
    import threading, subprocess as sp
    def run() -> None:
        sp.run(["/home/andrey/sites/vitrina/api/.venv/bin/python",
                "/home/andrey/sites/vitrina/api/gen_one_style.py", code],
               capture_output=True)
    threading.Thread(target=run, daemon=True).start()
    return {"ok": True, "started": code}



# ------------------------------ КАТЕГОРИИ ----------------------------------
@app.get("/api/categories")
def categories_list() -> dict[str, Any]:
    docs = list(db.categories.find({}, {"_id": 0}).sort("order", ASCENDING))
    groups: list[dict[str, Any]] = []
    index: dict[str, dict[str, Any]] = {}
    for d in docs:
        g = index.get(d["group"])
        if not g:
            g = {"code": d["group"], "name": d["group_name"], "items": []}
            index[d["group"]] = g
            groups.append(g)
        g["items"].append({
            "code": d["code"], "name": d["name"], "desc": d["desc"],
            "attributes": d.get("attributes", []), "questions": d.get("questions", []),
        })
    return {"items": groups, "count": len(docs)}


# --------------------------- АНАЛИЗ ФОТО -----------------------------------
class AnalyzeRequest(BaseModel):
    image_b64: str = Field(min_length=100, max_length=14_000_000)


def _as_questions(value: Any) -> list[dict[str, Any]]:
    """Нормализует вопросы модели: [{q, options[]}]."""
    out: list[dict[str, Any]] = []
    if not isinstance(value, list):
        return out
    for item in value[:3]:
        if isinstance(item, str):
            q, opts = item, []
        elif isinstance(item, dict):
            q = str(item.get("q") or item.get("question") or "").strip()
            opts = item.get("options") or item.get("answers") or []
        else:
            continue
        if not q:
            continue
        options = [str(o).strip()[:40] for o in opts if str(o).strip()][:5] if isinstance(opts, list) else []
        out.append({"q": q[:120], "options": options})
    return out


def _as_list(value: Any) -> list[str]:
    """Модель иногда возвращает строку вместо списка — нормализуем."""
    if isinstance(value, str):
        items = [value]
    elif isinstance(value, list):
        items = value
    else:
        items = []
    return [str(i).strip()[:60] for i in items if str(i).strip()][:6]


def _vision_describe(image_b64: str) -> dict[str, Any]:
    """Отправляет фото в текстовую модель (она мультимодальная) и парсит JSON."""
    doc = db.prompts.find_one({"code": "image_analyze"}) or {}
    template = doc.get("template", "")
    cats = list(db.categories.find({}, {"_id": 0, "code": 1, "name": 1}).sort("order", ASCENDING))
    cat_lines = "\n".join(f"{c['code']} — {c['name']}" for c in cats)
    prompt = template.replace("{categories}", cat_lines) or (
        "Опиши товар на фото и верни JSON {title, description, category, attributes}. "
        f"Категории: {cat_lines}"
    )
    key = DEMO_KEY_FILE.read_text().strip() if DEMO_KEY_FILE.exists() else os.getenv("MARKETLLM_KEY", "")
    body = {
        "model": "deepseek-v4.1-flash",
        "messages": [{
            "role": "user",
            "content": [
                {"type": "text", "text": prompt},
                {"type": "image_url", "image_url": {"url": image_b64 if image_b64.startswith("data:") else f"data:image/jpeg;base64,{image_b64}"}},
            ],
        }],
        "max_tokens": 1600,
        "temperature": 0.2,
    }
    req = urllib.request.Request(
        "https://api.marketllmapi.ru/v1/chat/completions",
        data=json.dumps(body).encode(),
        headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=90) as resp:
        data = json.loads(resp.read().decode())
    content = (data.get("choices") or [{}])[0].get("message", {}).get("content", "")
    text = content.strip()
    if "```" in text:
        text = text.split("```")[1]
        if text.startswith("json"):
            text = text[4:]
    parsed: dict[str, Any] = {}
    start, end = text.find("{"), text.rfind("}")
    if start != -1 and end > start:
        raw = text[start:end + 1]
        for attempt in (raw, raw + ('"}]}' if not raw.rstrip().endswith("}") else "")):
            try:
                parsed = json.loads(attempt)
                break
            except Exception:
                continue
    if not parsed:
        # мягкий разбор обрезанного ответа
        def grab(field: str) -> str:
            m = re.search(rf'"{field}"\s*:\s*"(.*?)(?<!\\)"', text, re.S)
            return m.group(1).strip() if m else ""
        parsed = {
            "title": grab("title"),
            "description": grab("description"),
            "category": grab("category"),
            "attributes": [a.strip() for a in re.findall(r'"([^"]{3,60})"', text.split('"attributes"')[-1])][:6] if '"attributes"' in text else [],
        }
    if not parsed:
        raise ValueError("модель не вернула JSON")
    codes = {c["code"] for c in cats}
    cat = str(parsed.get("category", "")).strip()
    if cat not in codes:
        cat = "other"
    return {
        "title": str(parsed.get("title", ""))[:80],
        "description": str(parsed.get("description", ""))[:800],
        "category": cat,
        "attributes": _as_list(parsed.get("attributes")),
        "questions": _as_questions(parsed.get("questions")),
    }


ANALYZE_LIMIT_PER_HOUR = 60


@app.post("/api/demo/analyze")
def demo_analyze(req: AnalyzeRequest, request: Request, response: Response) -> dict[str, Any]:
    # сначала проверяем файл: битые/чужие типы не должны тратить лимит и деньги провайдера
    try:
        decode_image_b64(req.image_b64)
    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail="Фото не распознано — нужен JPEG, PNG или WEBP до 10 МБ",
        ) from exc
    subject = check_demo_limit(request, response, "analyze")
    hour_ago = datetime.fromtimestamp(now().timestamp() - 3600, timezone.utc)
    if db.analysis.count_documents({"created_at": {"$gte": hour_ago}}) >= ANALYZE_LIMIT_PER_HOUR:
        raise HTTPException(status_code=429, detail="Слишком много анализов за час — попробуйте позже")
    try:
        result = _vision_describe(req.image_b64)
    except urllib.error.HTTPError as exc:
        raise HTTPException(status_code=502, detail=f"Модель ответила {exc.code}") from exc
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=502, detail=f"Не удалось разобрать фото: {type(exc).__name__}") from exc
    # квоту списываем только после успешного ответа модели: иначе 429/502 съедал лимит
    record_demo_event(subject, "analyze", cost=0.01)
    db.analysis.insert_one({"created_at": now(), "len": len(req.image_b64)})
    return {"ok": True, **result}

# --- картинки: всегда из public/img, чтобы свежие генерации были доступны сразу ---
PUBLIC_IMG = Path(__file__).resolve().parent.parent / "public" / "img"
if PUBLIC_IMG.is_dir():
    app.mount("/img", StaticFiles(directory=PUBLIC_IMG), name="img")

# --- отдача собранного фронтенда (dist) с того же origin ---
DIST = Path(__file__).resolve().parent.parent / "dist"
if DIST.is_dir():
    app.mount("/assets", StaticFiles(directory=DIST / "assets"), name="assets")

    @app.get("/{path:path}", include_in_schema=False)
    def spa(path: str):
        candidate = (DIST / path).resolve()
        if path and candidate.is_file() and DIST in candidate.parents:
            return FileResponse(candidate)
        return FileResponse(DIST / "index.html")


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=False)

# touch: keep import side effects minimal on reload
_ = time