"""Превью стилей: 48 картинок по промптам из Mongo -> /public/img/style_<code>.webp"""
import base64, json, subprocess, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image
from pymongo import MongoClient

KEY = Path("/home/andrey/.local/state/wg/marketllm.key").read_text().strip()
OUT = Path("/home/andrey/sites/vitrina/public/img")
DB = MongoClient("mongodb://192.168.51.254:27017", serverSelectionTimeoutMS=5000)["vitrina"]


def gen(doc):
    code = doc["code"]
    target = OUT / f"style_{code}.webp"
    if target.exists() and target.stat().st_size > 20000:
        return f"skip {code}"
    payload = json.dumps({"model": "gpt-image-2.6-flare", "prompt": doc["prompt"], "n": 1, "size": "1024x1536"})
    for attempt in range(3):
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
            time.sleep(5 + attempt * 10)
            continue
        png = OUT / f"style_{code}.png"
        png.write_bytes(base64.b64decode(b64))
        Image.open(png).convert("RGB").save(target, "WEBP", quality=84, method=6)
        png.unlink(missing_ok=True)
        DB.styles.update_one({"code": code}, {"$set": {"preview": f"/img/style_{code}.webp"}})
        return f"ok {code}"
    return f"FAIL {code}"


docs = list(DB.styles.find({}, {"_id": 0}).sort("order", 1))
with ThreadPoolExecutor(max_workers=3) as pool:
    for line in pool.map(gen, docs):
        print(line, flush=True)
print("done")
