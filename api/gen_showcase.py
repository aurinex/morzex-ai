"""Перегенерация витрины: 10 карточек-инфографик по промпту card_main из Mongo."""
import base64, json, subprocess, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image
from pymongo import MongoClient

KEY = Path("/home/andrey/.local/state/wg/marketllm.key").read_text().strip()
OUT = Path("/home/andrey/sites/vitrina/public/img")
DB = MongoClient("mongodb://192.168.51.254:27017", serverSelectionTimeoutMS=5000)["vitrina"]

ITEMS = [
    (1, "Кроссовки court", "белые кожаные низкие кроссовки с зелёной боковой полосой, перфорацией на носке и белой подошвой",
     ["верх из натуральной кожи", "перфорация для вентиляции", "унисекс"], "городские покупатели 20-35"),
    (2, "Крем для лица", "матовый белый тюбик 50 мл, увлажняющий крем, лёгкая текстура",
     ["для ежедневного ухода", "нежирная текстура", "объём 50 мл"], "женщины 25-45, базовый уход"),
    (3, "Сумка кожаная", "бежевая кожаная сумка среднего размера с короткими ручками и съёмным ремнём",
     ["натуральная кожа", "съёмный ремень", "внутренний карман"], "офис и повседневный стиль"),
    (4, "Кресло велюр", "кресло с изумрудной велюровой обивкой на деревянных ножках, для гостиной",
     ["велюровая обивка", "деревянные ножки", "для гостиной"], "владельцы квартир 25-45"),
    (5, "Парфюм 50 мл", "стеклянный флакон парфюма 50 мл, древесно-пряный аромат",
     ["объём 50 мл", "древесно-пряный аромат", "подарочная упаковка"], "подарок, аудитория 20-40"),
    (6, "Ботинки челси", "чёрные кожаные ботинки челси на резиновой подошве",
     ["натуральная кожа", "резиновая подошва", "сезон осень-зима"], "городской стиль, унисекс"),
    (7, "Свеча соевая", "соевая свеча в керамической банке, аромат ванили, 180 мл",
     ["соевый воск", "аромат ванили", "банка 180 мл"], "для дома и в подарок"),
    (8, "Рюкзак городской", "городской рюкзак из плотной ткани, отделение для ноутбука 15 дюймов",
     ["отделение для ноутбука", "водоотталкивающая ткань", "регулируемые лямки"], "студенты и офисные сотрудники"),
    (9, "Наушники TWS", "беспроводные наушники в зарядном кейсе, Bluetooth",
     ["до 24 часов с кейсом", "шумоподавление микрофона", "компактный кейс"], "покупатели 18-35"),
    (10, "Кружка керамика", "керамическая кружка 350 мл цвета топлёного молока",
     ["объём 350 мл", "керамика", "можно в посудомойку"], "дом и офис"),
]


def render(**kw):
    tpl = DB.prompts.find_one({"code": "card_main"})["template"]
    vals = {
        "[НАЗВАНИЕ ТОВАРА]": kw["product"],
        "[ОПИСАНИЕ ТОВАРА]": kw["description"],
        "[ПРЕИМУЩЕСТВА]": "; ".join(kw["benefits"]),
        "[АУДИТОРИЯ]": kw["audience"],
        "[ПЛОЩАДКА]": "Wildberries / Ozon",
    }
    for k, v in vals.items():
        tpl = tpl.replace(k, v)
    return tpl


def gen(item):
    i, title, desc, benefits, audience = item
    prompt = render(product=title, description=desc, benefits=benefits, audience=audience)
    payload = json.dumps({"model": "gpt-image-2.6-flare", "prompt": prompt, "n": 1, "size": "1024x1536"})
    for attempt in range(4):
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
        png = OUT / f"p{i}.png"
        png.write_bytes(base64.b64decode(b64))
        Image.open(png).convert("RGB").save(OUT / f"p{i}.webp", "WEBP", quality=86, method=6)
        png.unlink(missing_ok=True)
        return f"p{i} ok: {title}"
    return f"p{i} FAILED: {title}"


with ThreadPoolExecutor(max_workers=3) as pool:
    for line in pool.map(gen, ITEMS):
        print(line, flush=True)
print("done")
