import base64
import json
import subprocess
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image
from pymongo import MongoClient

KEY = Path("/home/andrey/.local/state/wg/marketllm.key").read_text().strip()
DB = MongoClient("mongodb://192.168.51.254:27017", serverSelectionTimeoutMS=5000)["vitrina"]
TEMPLATE = (DB.prompts.find_one({"code": "scene_photo"}) or {}).get("template", "")
OUT = Path("/home/andrey/sites/vitrina/public/img")
OUT.mkdir(parents=True, exist_ok=True)

ITEMS = {
    1: "белый низкий кроссовок с зелёной боковой полосой на дубовом полу, утренний свет из окна, размытый интерьер, коммерческая предметная съёмка, вертикальный кадр 3:4",
    2: "белый матовый тюбик крема с этикеткой на светлой мраморной полке, капли воды, мягкий свет, размытый фон ванной, вертикальный кадр 3:4",
    3: "кожаная сумка бежевого цвета на бетонной поверхности, лофт, боковой свет, размытый фон, коммерческая предметная съёмка, вертикальный кадр 3:4",
    4: "кресло с изумрудно-зелёной велюровой обивкой в светлой гостиной, паркет ёлочкой, панорамное окно, мягкий дневной свет, вертикальный кадр 3:4",
    5: "стеклянный флакон парфюма на каменной подставке, контрастный свет и длинная тень, тёмный фон, коммерческая съёмка, вертикальный кадр 3:4",
    6: "чёрные кожаные ботинки челси на влажном асфальте, отражения, драматичный свет, вертикальный кадр 3:4",
    7: "соевая свеча в керамической банке на льняной скатерти, тёплый вечерний свет, размытый фон, вертикальный кадр 3:4",
    8: "городской рюкзак из плотной ткани на металлической скамье, городской фон в размытии, дневной свет, вертикальный кадр 3:4",
    9: "беспроводные наушники в кейсе на стеклянной поверхности, неоновая подсветка, тёмный фон, коммерческая съёмка, вертикальный кадр 3:4",
    10: "керамическая кружка цвета топлёного молока на деревянном столе, пар над напитком, мягкий утренний свет, вертикальный кадр 3:4",
}


def gen(i: int) -> str:
    prompt = TEMPLATE.replace("[НАЗВАНИЕ ТОВАРА]", "").replace("[ОПИСАНИЕ ТОВАРА]", ITEMS[i])
    prompt = prompt.replace("[ПРЕИМУЩЕСТВА]", "").replace("[АУДИТОРИЯ]", "").replace("[ПЛОЩАДКА]", "Wildberries / Ozon")
    payload = json.dumps(
        {"model": "gpt-image-2.6-flare", "prompt": prompt, "n": 1, "size": "1024x1536"}
    )
    for attempt in range(4):
        r = subprocess.run(
            [
                "curl", "-s", "-m", "220",
                "-H", f"Authorization: Bearer {KEY}",
                "-H", "Content-Type: application/json",
                "-d", payload,
                "https://api.marketllmapi.ru/v1/images/generations",
            ],
            capture_output=True,
        )
        try:
            data = json.loads(r.stdout.decode())
            b64 = (data.get("data") or [{}])[0]["b64_json"]
        except Exception:
            time.sleep(6 + attempt * 6)
            continue
        png = OUT / f"p{i}.png"
        png.write_bytes(base64.b64decode(b64))
        im = Image.open(png).convert("RGB")
        im.save(OUT / f"p{i}.webp", "WEBP", quality=84, method=6)
        png.unlink(missing_ok=True)
        return f"p{i} ok"
    return f"p{i} FAILED"


with ThreadPoolExecutor(max_workers=3) as pool:
    for line in pool.map(gen, sorted(ITEMS)):
        print(line, flush=True)
print("done")