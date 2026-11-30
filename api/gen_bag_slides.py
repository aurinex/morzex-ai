"""3 слайда под WB для сумки: обложка, преимущества, детали."""
import base64, json, subprocess, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image

KEY = Path("/home/andrey/.local/state/wg/marketllm.key").read_text().strip()
OUT = Path("/home/andrey/sites/vitrina/public/img")

COMMON = (
    "Профессиональная карточка товара для Wildberries, вертикаль 3:4, товар главный объект, "
    "сохрани форму, цвет и фактуру товара без изменений. Товар: бежевая кожаная сумка среднего размера "
    "с короткими ручками и съёмным ремнём. Стиль: светлый минимализм, мраморная поверхность, мягкий дневной свет. "
    "Весь текст на русском, крупный читаемый шрифт, без выдуманных цифр и гарантий, безопасные поля 40 px. "
)
JOBS = [
    ("bag_1", COMMON + "Задача: обложка. Крупный заголовок «СУМКА КОЖАНАЯ» и один короткий подзаголовок «на каждый день»."),
    ("bag_2", COMMON + "Задача: слайд преимуществ. Три аккуратные плашки с иконками: «натуральная кожа», «съёмный ремень», «внутренний карман»."),
    ("bag_3", COMMON + "Задача: слайд деталей. Крупные планы: швы, фактура кожи, металлическая фурнитура, подпись «детали»."),
]


def gen(job):
    name, prompt = job
    payload = json.dumps({"model": "gpt-image-2.6-flare", "prompt": prompt, "n": 1, "size": "1024x1536"})
    for attempt in range(4):
        r = subprocess.run(["curl", "-s", "-m", "240", "-H", f"Authorization: Bearer {KEY}",
                            "-H", "Content-Type: application/json", "-d", payload,
                            "https://api.marketllmapi.ru/v1/images/generations"], capture_output=True)
        try:
            b64 = (json.loads(r.stdout.decode()).get("data") or [{}])[0]["b64_json"]
        except Exception:
            time.sleep(6 + attempt * 8)
            continue
        png = OUT / f"{name}.png"; png.write_bytes(base64.b64decode(b64))
        Image.open(png).convert("RGB").save(OUT / f"{name}.webp", "WEBP", quality=86, method=6)
        png.unlink(missing_ok=True)
        return f"ok {name}"
    return f"FAIL {name}"


with ThreadPoolExecutor(max_workers=3) as pool:
    for line in pool.map(gen, JOBS):
        print(line, flush=True)
print("done")
