"""
VITRINA — API
FastAPI + MongoDB (192.168.51.254:27017, db=vitrina)

Эндпоинты:
  GET  /api/health          — состояние сервиса и Mongo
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
import subprocess
import threading
import time
import uuid
from datetime import datetime, timezone
from typing import Any, Literal

from pathlib import Path

from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from pymongo import ASCENDING, MongoClient

MONGO_URI = os.getenv("VITRINA_MONGO_URI", "mongodb://192.168.51.254:27017")
DB_NAME = os.getenv("VITRINA_DB", "vitrina")

client = MongoClient(MONGO_URI, serverSelectionTimeoutMS=4000, tz_aware=True)
db = client[DB_NAME]

app = FastAPI(title="VITRINA API", version="0.1.0", docs_url="/api/docs", openapi_url="/api/openapi.json")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


def now() -> datetime:
    return datetime.now(timezone.utc)


@app.on_event("startup")
def on_startup() -> None:
    db.showcase.create_index([("order", ASCENDING)])
    db.leads.create_index([("created_at", ASCENDING)])
    db.jobs.create_index([("created_at", ASCENDING)])


@app.get("/api/health")
def health() -> dict[str, Any]:
    try:
        version = client.server_info().get("version")
        mongo_ok = True
    except Exception as exc:  # noqa: BLE001
        version, mongo_ok = str(exc)[:120], False
    return {
        "status": "ok" if mongo_ok else "degraded",
        "mongo": {"ok": mongo_ok, "version": version, "db": DB_NAME},
        "time": now().isoformat(),
    }


@app.get("/api/showcase")
def showcase(limit: int = 24) -> dict[str, Any]:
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
def create_lead(lead: Lead) -> dict[str, Any]:
    doc = lead.model_dump()
    doc["created_at"] = now()
    doc["status"] = "new"
    res = db.leads.insert_one(doc)
    return {"ok": True, "id": str(res.inserted_id)}


class DemoRequest(BaseModel):
    product: str = Field(min_length=1, max_length=800)
    category: str = Field(default="other", max_length=60)
    style: str = Field(default="", max_length=40)
    image_b64: str | None = Field(default=None, max_length=14_000_000)


DEMO_IMG = Path(__file__).resolve().parent.parent / "public" / "img"
DEMO_KEY_FILE = Path.home() / ".local/state/wg/marketllm.key"
DEMO_LIMIT_PER_HOUR = 60
DEMO_MAX_RUNNING = 3


def demo_prompt(req: DemoRequest) -> str:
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
            raw = req.image_b64.split(",", 1)[-1]
            ref_path = Path(f"/tmp/vitrina_ref_{job_id}.png")
            ref_path.write_bytes(base64.b64decode(raw))
            prompt += (
                "\nФОТО ТОВАРА загружено: используй именно его, сохрани форму, цвет и детали без изменений, "
                "меняй только окружение и добавляй графику вокруг."
            )
        except Exception:
            ref_path = None

    payload = json.dumps({"model": "gpt-image-2.6-flare", "prompt": prompt, "n": 1, "size": "1024x1536"})
    attempts = 2 if ref_path else 3
    try:
        for attempt in range(attempts):
            if ref_path and ref_path.exists():
                cmd = ["curl", "-s", "-m", "75", "-H", f"Authorization: Bearer ***",
                       "-F", "model=gpt-image-2.6-flare", "-F", f"image=@{ref_path}",
                       "-F", f"prompt={prompt}", "-F", "size=1024x1536",
                       "https://api.marketllmapi.ru/v1/images/edits"]
            else:
                cmd = ["curl", "-s", "-m", "110", "-H", f"Authorization: Bearer ***",
                       "-H", "Content-Type: application/json", "-d", payload,
                       "https://api.marketllmapi.ru/v1/images/generations"]
            proc = subprocess.run(cmd, capture_output=True)
            raw = proc.stdout.decode(errors="replace")
            try:
                b64 = (json.loads(raw).get("data") or [{}])[0]["b64_json"]
            except Exception:
                try:
                    with open("/tmp/vitrina-provider.log", "a") as fh:
                        fh.write(f"{now().isoformat()} attempt={attempt} photo={bool(ref_path)} "
                                 f"len={len(prompt)} resp={raw[:220]!r}\n")
                except Exception:
                    pass
                time.sleep(3 + attempt * 4)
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
        cached = db.jobs.find_one(
            {"status": "done", "image": {"$ne": ""}, "category": req.category}, sort=[("created_at", -1)]
        ) or db.jobs.find_one({"status": "done", "image": {"$ne": ""}}, sort=[("created_at", -1)])
        if cached and cached.get("image"):
            image_url = cached["image"]
        else:
            fallbacks = ["/img/s01.webp", "/img/s02.webp", "/img/s05.webp", "/img/s08.webp"]
            image_url = fallbacks[int(time.time()) % len(fallbacks)]
        cached_flag = True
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


@app.exception_handler(RequestValidationError)
async def validation_log(request: Request, exc: RequestValidationError) -> JSONResponse:
    """Пишем причину 422 в лог, чтобы не гадать по «[object Object]»."""
    try:
        body = await request.body()
        with open("/tmp/vitrina-422.log", "a") as fh:
            fh.write(f"{now().isoformat()} {request.url.path} len={len(body)} {exc.errors()}\n")
    except Exception:
        pass
    return JSONResponse(status_code=422, content={"detail": exc.errors()})


@app.post("/api/demo")
def create_demo(req: DemoRequest) -> dict[str, Any]:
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
        **{k: v for k, v in req.model_dump().items() if k != "image_b64"},
        "with_photo": bool(req.image_b64),
        "created_at": now(),
        "status": "running",
        "image": "",
    })
    threading.Thread(target=demo_worker, args=(job_id, req), daemon=True).start()
    return {"job_id": job_id, "seconds": 40}


DEMO_STAGES = [
    ("Разбираем товар и категорию", 0.0, 0.18),
    ("Готовим сцену и свет", 0.18, 0.45),
    ("Собираем обложку", 0.45, 0.88),
    ("Проверяем текст и формат", 0.88, 1.0),
]


@app.get("/api/demo/{job_id}")
def demo_status(job_id: str) -> dict[str, Any]:
    job = db.jobs.find_one({"job_id": job_id}, {"_id": 0})
    if not job:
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
    code: str = "card_main"
    product: str = Field(min_length=1, max_length=200)
    description: str = ""
    benefits: list[str] = []
    audience: str = ""
    marketplace: str = "Wildberries / Ozon"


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
def prompts_list(full: int = 1) -> dict[str, Any]:
    projection = {"_id": 0} if full else {"_id": 0, "code": 1, "order": 1, "kind": 1, "title": 1}
    items = list(db.prompts.find({}, projection).sort("order", ASCENDING))
    return {"items": items, "count": len(items)}


@app.get("/api/prompts/{code}")
def prompt_one(code: str) -> dict[str, Any]:
    doc = db.prompts.find_one({"code": code}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="prompt not found")
    return doc


@app.put("/api/prompts/{code}")
def prompt_update(code: str, payload: dict[str, Any]) -> dict[str, Any]:
    allowed = {k: v for k, v in payload.items() if k in ("title", "template", "enabled")}
    if not allowed:
        raise HTTPException(status_code=400, detail="nothing to update")
    res = db.prompts.update_one({"code": code}, {"$set": allowed})
    if not res.matched_count:
        raise HTTPException(status_code=404, detail="prompt not found")
    return {"ok": True, "updated": list(allowed)}


@app.post("/api/prompts/render")
def prompt_render(req: RenderRequest) -> dict[str, Any]:
    doc = db.prompts.find_one({"code": req.code}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="prompt not found")
    text = render_template(doc["template"], req)
    return {"code": req.code, "title": doc["title"], "prompt": text, "length": len(text)}


@app.get("/api/leads")
def leads(limit: int = 20) -> dict[str, Any]:
    items = list(db.leads.find({}, {"_id": 0}).sort("created_at", -1).limit(limit))
    return {"items": items, "count": db.leads.count_documents({})}



# -------------------------------- СТИЛИ ------------------------------------
@app.get("/api/styles")
def styles() -> dict[str, Any]:
    docs = list(db.styles.find({}, {"_id": 0}).sort("order", ASCENDING))
    groups: list[dict[str, Any]] = []
    index: dict[str, dict[str, Any]] = {}
    for d in docs:
        g = index.get(d["group"])
        if not g:
            g = {"code": d["group"], "name": d["group_name"], "styles": []}
            index[d["group"]] = g
            groups.append(g)
        g["styles"].append({
            "code": d["code"], "name": d["name"], "group": d["group"],
            "prompt": d.get("prompt", ""), "preview": d.get("preview", ""),
        })
    return {"items": groups, "count": len(docs)}


# -------------------------------- АДМИНКА ----------------------------------
ADMIN_TOKEN = os.getenv("VITRINA_ADMIN_TOKEN", "vitrina-admin")


def admin_guard(token: str | None) -> None:
    if not token or token != ADMIN_TOKEN:
        raise HTTPException(status_code=401, detail="bad admin token")


@app.get("/api/admin/session")
def admin_session(x_admin_token: str | None = Header(default=None)) -> dict[str, Any]:
    admin_guard(x_admin_token)
    return {"ok": True}


@app.get("/api/admin/leads")
def admin_leads(x_admin_token: str | None = Header(default=None), limit: int = 100) -> dict[str, Any]:
    admin_guard(x_admin_token)
    items = list(db.leads.find({}, {"_id": 0}).sort("created_at", -1).limit(limit))
    return {"items": items, "count": db.leads.count_documents({})}


@app.get("/api/admin/jobs")
def admin_jobs(x_admin_token: str | None = Header(default=None), limit: int = 100) -> dict[str, Any]:
    admin_guard(x_admin_token)
    items = list(db.jobs.find({}, {"_id": 0}).sort("created_at", -1).limit(limit))
    return {"items": items, "count": db.jobs.count_documents({})}


@app.get("/api/admin/styles")
def admin_styles(x_admin_token: str | None = Header(default=None)) -> dict[str, Any]:
    admin_guard(x_admin_token)
    items = list(db.styles.find({}, {"_id": 0}).sort("order", ASCENDING))
    return {"items": items, "count": len(items)}


@app.put("/api/admin/styles/{code}")
def admin_style_update(code: str, payload: dict[str, Any], x_admin_token: str | None = Header(default=None)) -> dict[str, Any]:
    admin_guard(x_admin_token)
    allowed = {k: v for k, v in payload.items() if k in ("name", "group_name", "desc", "prompt", "preview", "order")}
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


# --------------------------------- КАНБАН ----------------------------------
TASK_STATUSES = {"backlog", "doing", "review", "done"}


class TaskIn(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    desc: str = Field(default="", max_length=600)
    status: str = "backlog"
    priority: str = "med"
    tag: str = "прочее"


class TaskPatch(BaseModel):
    title: str | None = Field(default=None, max_length=200)
    desc: str | None = Field(default=None, max_length=600)
    status: str | None = None
    priority: str | None = None
    tag: str | None = None
    order: int | None = None


@app.get("/api/tasks")
def tasks_list() -> dict[str, Any]:
    items = list(db.tasks.find({}, {"_id": 0}).sort([("status", 1), ("order", 1)]))
    return {"items": items, "count": len(items)}


@app.post("/api/tasks")
def task_create(payload: TaskIn, x_admin_token: str | None = Header(default=None)) -> dict[str, Any]:
    admin_guard(x_admin_token)
    status = payload.status if payload.status in TASK_STATUSES else "backlog"
    last = db.tasks.find_one({"status": status}, sort=[("order", -1)]) or {}
    doc = {
        "id": uuid.uuid4().hex[:8],
        "title": payload.title.strip(),
        "desc": payload.desc.strip(),
        "status": status,
        "priority": payload.priority,
        "tag": payload.tag,
        "order": int(last.get("order", 0)) + 1,
        "created_at": now(),
        "updated_at": now(),
    }
    db.tasks.insert_one(doc)
    doc.pop("_id", None)
    return doc


@app.patch("/api/tasks/{task_id}")
def task_patch(task_id: str, payload: TaskPatch, x_admin_token: str | None = Header(default=None)) -> dict[str, Any]:
    admin_guard(x_admin_token)
    data = {k: v for k, v in payload.model_dump().items() if v is not None}
    if data.get("status") and data["status"] not in TASK_STATUSES:
        raise HTTPException(status_code=400, detail="bad status")
    if not data:
        raise HTTPException(status_code=400, detail="nothing to update")
    data["updated_at"] = now()
    res = db.tasks.update_one({"id": task_id}, {"$set": data})
    if not res.matched_count:
        raise HTTPException(status_code=404, detail="task not found")
    return {"ok": True, "updated": list(data)}


@app.delete("/api/tasks/{task_id}")
def task_delete(task_id: str, x_admin_token: str | None = Header(default=None)) -> dict[str, Any]:
    admin_guard(x_admin_token)
    res = db.tasks.delete_one({"id": task_id})
    if not res.deleted_count:
        raise HTTPException(status_code=404, detail="task not found")
    return {"ok": True}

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