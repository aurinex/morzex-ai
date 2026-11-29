"""12 новых примеров для витрины: разные товары в разных стилях из Mongo."""
import base64, json, subprocess, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image
from pymongo import MongoClient

KEY = Path("/home/andrey/.local/state/wg/marketllm.key").read_text().strip()
OUT = Path("/home/andrey/sites/vitrina/public/img")
DB = MongoClient("mongodb://192.168.51.254:27017", serverSelectionTimeoutMS=5000)["vitrina"]

# (файл, товар, описание, стиль, цена, тег, площадка)
ITEMS = [
    ("s01", "Сумка кожаная", "бежевая кожаная сумка среднего размера с короткими ручками", "marble", 15900, "Премиум", "wb"),
    ("s02", "Кресло велюр", "кресло с изумрудной велюровой обивкой на деревянных ножках", "scandi", 32900, "Интерьер", "ozon"),
    ("s03", "Парфюм 50 мл", "стеклянный флакон парфюма 50 мл, древесно-пряный аромат", "gold", 5990, "Премиум", "wb"),
    ("s04", "Свеча соевая", "соевая свеча в керамической банке, аромат ванили, 180 мл", "candle", 1890, "Сезон", "ozon"),
    ("s05", "Рюкзак городской", "городской рюкзак из плотной ткани с отделением для ноутбука", "street", 6490, "Лайфстайл", "wb"),
    ("s06", "Наушники TWS", "беспроводные наушники в зарядном кейсе", "dark", 8990, "Студия", "ozon"),
    ("s07", "Кружка керамика", "керамическая кружка 350 мл цвета топлёного молока", "cafe", 1490, "Лайфстайл", "wb"),
    ("s08", "Ботинки челси", "чёрные кожаные ботинки челси на резиновой подошве", "concrete", 11900, "Студия", "ozon"),
    ("s09", "Худи оверсайз", "плотное худи оверсайз из футера, цвет графит", "editorial", 4990, "Графика", "wb"),
    ("s10", "Очки солнцезащитные", "очки в ацетатной оправе с зелёными линзами", "pastel", 4290, "Студия", "ozon"),
    ("s11", "Чайник электрический", "матовый чёрный чайник 1.7 л с деревянной ручкой", "plates", 3990, "Графика", "wb"),
    ("s12", "Коврик для йоги", "коврик для йоги 6 мм, лососевого цвета, в чехле", "summer", 2790, "Сезон", "ozon"),
]

BASE = (
    "Создай профессиональную продающую карточку товара для маркетплейса (Wildberries / Ozon).\n"
    "Товар: {product} — {desc}.\n"
    "Стиль съёмки и оформления: {style} — {styledesc}.\n"
    "Требования: товар — главный объект, крупно, детализировано, форма и цвет без изменений; "
    "профессиональный рекламный свет; чистая композиция без визуального хаоса; "
    "не более трёх коротких подписей на русском, крупным читаемым шрифтом; "
    "без выдуманных характеристик, сертификатов и гарантий; "
    "вертикальный кадр 3:4, безопасные поля не меньше 40 px."
)


def gen(item):
    code, product, desc, style, price, tag, platform = item
    st = DB.styles.find_one({"code": style})
    if not st:
        return f"FAIL {code}: нет стиля {style}"
    prompt = BASE.format(product=product, desc=desc, style=st["name"], styledesc=st["desc"])
    payload = json.dumps({"model": "gpt-image-2.6-flare", "prompt": prompt, "n": 1, "size": "1024x1536"})
    for attempt in range(4):
        r = subprocess.run(["curl", "-s", "-m", "240", "-H", f"Authorization: Bearer {KEY}",
                            "-H", "Content-Type: application/json", "-d", payload,
                            "https://api.marketllmapi.ru/v1/images/generations"], capture_output=True)
        try:
            b64 = (json.loads(r.stdout.decode()).get("data") or [{}])[0]["b64_json"]
        except Exception:
            time.sleep(6 + attempt * 9)
            continue
        png = OUT / f"{code}.png"; png.write_bytes(base64.b64decode(b64))
        Image.open(png).convert("RGB").save(OUT / f"{code}.webp", "WEBP", quality=86, method=6)
        png.unlink(missing_ok=True)
        return f"ok {code}"
    return f"FAIL {code}"


results = []
with ThreadPoolExecutor(max_workers=3) as pool:
    for line in pool.map(gen, ITEMS):
        print(line, flush=True)
        results.append(line)

ok = [l.split()[1] for l in results if l.startswith("ok")]
docs = []
for i, (code, product, desc, style, price, tag, platform) in enumerate(ITEMS, start=1):
    if code not in ok:
        continue
    docs.append({"order": i, "title": product, "platform": platform, "price": price,
                 "ctr": [12, 9, 15, 11, 8, 14, 10, 13, 7, 16, 12, 9][i - 1],
                 "tag": tag, "image": f"/img/{code}.webp", "scene": ""})
if docs:
    DB.showcase.delete_many({})
    DB.showcase.insert_many(docs)
print("в витрине:", DB.showcase.count_documents({}))
