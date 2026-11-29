"""6 кадров фотоворонки: полный комплект слайдов одного товара."""
import base64, json, subprocess, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image
from pymongo import MongoClient

KEY = Path("/home/andrey/.local/state/wg/marketllm.key").read_text().strip()
OUT = Path("/home/andrey/sites/vitrina/public/img")
DB = MongoClient("mongodb://192.168.51.254:27017", serverSelectionTimeoutMS=5000)["vitrina"]

PRODUCT = "Кроссовки court"
DESC = "белые кожаные низкие кроссовки с зелёной боковой полосой, перфорацией на носке и белой подошвой"
BENEFITS = "верх из натуральной кожи; перфорация для вентиляции; лёгкая подошва; унисекс"
AUDIENCE = "городские покупатели 20-35"


def render(code: str) -> str:
    tpl = DB.prompts.find_one({"code": code})["template"]
    for k, v in {
        "[НАЗВАНИЕ ТОВАРА]": PRODUCT,
        "[ОПИСАНИЕ ТОВАРА]": DESC,
        "[ПРЕИМУЩЕСТВА]": BENEFITS,
        "[АУДИТОРИЯ]": AUDIENCE,
        "[ПЛОЩАДКА]": "Wildberries / Ozon",
    }.items():
        tpl = tpl.replace(k, v)
    return tpl


def gen(i: int):
    code = f"slide_{i}"
    prompt = render(code)
    payload = json.dumps({"model": "gpt-image-2.6-flare", "prompt": prompt, "n": 1, "size": "1024x1536"})
    for attempt in range(4):
        r = subprocess.run(["curl", "-s", "-m", "240", "-H", f"Authorization: Bearer {KEY}",
                            "-H", "Content-Type: application/json", "-d", payload,
                            "https://api.marketllmapi.ru/v1/images/generations"], capture_output=True)
        try:
            b64 = (json.loads(r.stdout.decode()).get("data") or [{}])[0]["b64_json"]
        except Exception:
            time.sleep(7 + attempt * 9)
            continue
        png = OUT / f"funnel_{i}.png"; png.write_bytes(base64.b64decode(b64))
        Image.open(png).convert("RGB").save(OUT / f"funnel_{i}.webp", "WEBP", quality=86, method=6)
        png.unlink(missing_ok=True)
        return f"ok funnel_{i}"
    return f"FAIL funnel_{i}"


with ThreadPoolExecutor(max_workers=3) as pool:
    for line in pool.map(gen, range(1, 7)):
        print(line, flush=True)
print("done")
