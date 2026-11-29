"""Генерация карточек: промпты берутся из MongoDB (коллекция prompts)."""
import base64, json, subprocess, sys, time
from pathlib import Path

from PIL import Image
from pymongo import MongoClient

KEY = Path("/home/andrey/.local/state/wg/marketllm.key").read_text().strip()
MODEL = "gpt-image-2.6-flare"
OUT = Path("/home/andrey/sites/vitrina/public/img")
DB = MongoClient("mongodb://192.168.51.254:27017", serverSelectionTimeoutMS=5000)["vitrina"]

VALUES = {
    "product": 0, "description": 0, "benefits": 0, "audience": 0, "marketplace": 0,
}


def render(code: str, **kw) -> str:
    doc = DB.prompts.find_one({"code": code})
    if not doc:
        raise SystemExit(f"нет промпта {code} в Mongo")
    text = doc["template"]
    values = {
        "[НАЗВАНИЕ ТОВАРА]": kw.get("product", ""),
        "[ОПИСАНИЕ ТОВАРА]": kw.get("description", "") or "не указано, определи по названию и категории",
        "[ПРЕИМУЩЕСТВА]": "; ".join(kw.get("benefits") or []) or "определи самостоятельно по описанию товара",
        "[АУДИТОРИЯ]": kw.get("audience", "") or "определи самостоятельно по товару и цене",
        "[ПЛОЩАДКА]": kw.get("marketplace", "Wildberries / Ozon"),
    }
    for k, v in values.items():
        text = text.replace(k, v)
    return text


def generate(prompt: str, name: str, size: str = "1024x1536", retries: int = 4) -> Path:
    payload = json.dumps({"model": MODEL, "prompt": prompt, "n": 1, "size": size})
    for attempt in range(retries):
        r = subprocess.run([
            "curl", "-s", "-m", "240",
            "-H", f"Authorization: Bearer {KEY}",
            "-H", "Content-Type: application/json",
            "-d", payload,
            "https://api.marketllmapi.ru/v1/images/generations",
        ], capture_output=True)
        try:
            b64 = (json.loads(r.stdout.decode()).get("data") or [{}])[0]["b64_json"]
        except Exception:
            time.sleep(6 + attempt * 8)
            continue
        png = OUT / f"{name}.png"
        png.write_bytes(base64.b64decode(b64))
        im = Image.open(png).convert("RGB")
        im.save(OUT / f"{name}.webp", "WEBP", quality=86, method=6)
        png.unlink(missing_ok=True)
        print("saved", OUT / f"{name}.webp")
        return OUT / f"{name}.webp"
    raise SystemExit("генерация не удалась после ретраев")


if __name__ == "__main__":
    code = sys.argv[1] if len(sys.argv) > 1 else "card_main"
    name = sys.argv[2] if len(sys.argv) > 2 else "preview_card"
    prompt = render(
        code,
        product="Кроссовки court",
        description="белые кожаные низкие кроссовки с зелёной боковой полосой, перфорацией на носке и толстой белой подошвой",
        benefits=["натуральная кожа", "дышащая перфорация", "лёгкая подошва", "подходят на каждый день"],
        audience="мужчины и женщины 20-35, городской стиль",
    )
    print(prompt[:400], "...\n")
    generate(prompt, name)
