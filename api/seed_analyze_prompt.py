"""Добавляет промпт анализа фото в Mongo."""
from pymongo import MongoClient
from datetime import datetime, timezone

db = MongoClient("mongodb://192.168.51.254:27017", serverSelectionTimeoutMS=5000)["vitrina"]

TEMPLATE = """Ты — товаровед маркетплейса. Проанализируй фотографию товара и верни СТРОГО JSON без пояснений и без markdown:
{"title": "короткое название 2-5 слов", "description": "описание товара 40-80 слов: тип, материал, цвет, форма, детали", "category": "код категории из списка", "attributes": ["3-6 характеристик"], "questions": [{"q": "Какой материал?", "options": ["Металл", "Кожа", "Текстиль"]}]}

Правила:
- Опирайся только на то, что видно. Не выдумывай бренд, сертификаты, гарантии и цифры.
- category выбирай из списка ниже, ровно один код.
- attributes — короткие факты без воды: материал, цвет, конструктивные особенности.
- questions — 2-3 вопроса ИМЕННО по этому товару, чтобы уточнить характеристики для карточки. У каждого вопроса 2-4 варианта ответа в тему (например «Какой материал?» → «Металл», «Кожа», «Текстиль»; «Для какого сезона?» → «Лето», «Демисезон», «Зима»). Не спрашивай то, что уже видно на фото.
- Если товар не подходит ни под одну категорию, верни category = "other".

Список категорий (код — название):
{categories}
"""

db.prompts.update_one(
    {"code": "image_analyze"},
    {"$set": {"code": "image_analyze", "title": "Анализ фото товара", "template": TEMPLATE,
              "updated_at": datetime.now(timezone.utc)}},
    upsert=True,
)
print("image_analyze:", db.prompts.count_documents({"code": "image_analyze"}))
