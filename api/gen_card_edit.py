"""Карточка через edits: реальное фото товара + промпт card_main из Mongo."""
import base64, json, subprocess, time
from pathlib import Path

from PIL import Image
from pymongo import MongoClient

KEY = Path("/home/andrey/.local/state/wg/marketllm.key").read_text().strip()
DB = MongoClient("mongodb://192.168.51.254:27017", serverSelectionTimeoutMS=5000)["vitrina"]
OUT = Path("/home/andrey/sites/vitrina/public/img")
PHOTO = Path("/home/andrey/imgtest/ref.png")  # «фото селлера»: товар на белом фоне

tpl = DB.prompts.find_one({"code": "card_main"})["template"]
prompt = (tpl
    .replace("[НАЗВАНИЕ ТОВАРА]", "Кроссовки court")
    .replace("[ОПИСАНИЕ ТОВАРА]", "белые кожаные низкие кроссовки с зелёной боковой полосой и белой подошвой")
    .replace("[ПРЕИМУЩЕСТВА]", "верх из натуральной кожи; перфорация для вентиляции; унисекс")
    .replace("[АУДИТОРИЯ]", "городские покупатели 20-35")
    .replace("[ПЛОЩАДКА]", "Wildberries / Ozon"))
prompt += "\nФОТО ТОВАРА загружено: используй именно его, не перерисовывай кроссовок."

for attempt in range(4):
    r = subprocess.run([
        "curl", "-s", "-m", "240",
        "-H", f"Authorization: Bearer {KEY}",
        "-F", "model=gpt-image-2.6-flare",
        "-F", f"image=@{PHOTO}",
        "-F", f"prompt={prompt}",
        "-F", "size=1024x1536",
        "https://api.marketllmapi.ru/v1/images/edits",
    ], capture_output=True)
    try:
        b64 = (json.loads(r.stdout.decode()).get("data") or [{}])[0]["b64_json"]
    except Exception:
        time.sleep(8 + attempt * 8)
        continue
    png = OUT / "card_edit.png"; png.write_bytes(base64.b64decode(b64))
    Image.open(png).convert("RGB").save(OUT / "card_edit.webp", "WEBP", quality=88, method=6)
    png.unlink(missing_ok=True)
    print("saved card_edit.webp"); break
else:
    raise SystemExit("edits не удались")
