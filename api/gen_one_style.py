"""Одна картинка-превью для стиля по коду (для админки)."""
import base64, json, subprocess, sys, time
from pathlib import Path
from PIL import Image
from pymongo import MongoClient

code = sys.argv[1]
KEY = Path("/home/andrey/.local/state/wg/marketllm.key").read_text().strip()
OUT = Path("/home/andrey/sites/vitrina/public/img")
DB = MongoClient("mongodb://192.168.51.254:27017", serverSelectionTimeoutMS=5000)["vitrina"]
doc = DB.styles.find_one({"code": code})
if not doc:
    raise SystemExit("no style")
payload = json.dumps({"model": "gpt-image-2.6-flare", "prompt": doc["prompt"], "n": 1, "size": "1024x1536"})
for attempt in range(3):
    r = subprocess.run(["curl", "-s", "-m", "240", "-H", f"Authorization: Bearer {KEY}",
                        "-H", "Content-Type: application/json", "-d", payload,
                        "https://api.marketllmapi.ru/v1/images/generations"], capture_output=True)
    try:
        b64 = (json.loads(r.stdout.decode()).get("data") or [{}])[0]["b64_json"]
    except Exception:
        time.sleep(6 + attempt * 8); continue
    png = OUT / f"style_{code}.png"; png.write_bytes(base64.b64decode(b64))
    Image.open(png).convert("RGB").save(OUT / f"style_{code}.webp", "WEBP", quality=84, method=6)
    png.unlink(missing_ok=True)
    DB.styles.update_one({"code": code}, {"$set": {"preview": f"/img/style_{code}.webp"}})
    print("ok", code); break
