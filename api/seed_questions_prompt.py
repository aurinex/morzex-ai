from pymongo import MongoClient
from datetime import datetime, timezone
db = MongoClient("mongodb://192.168.51.254:27017", serverSelectionTimeoutMS=5000)["vitrina"]

TEMPLATE = """Ты товаровед маркетплейса Wildberries/Ozon. Тебе дан товар:
Название: {title}
Описание: {description}
Категория: {category}

Придумай ровно 2-3 вопроса, которые помогут точнее описать ИМЕННО ЭТОТ товар в карточке.
Правила:
- Вопросы строго про этот товар и его категорию. Никаких вопросов про монтаж, поверхность или инструменты, если это сумка.
- Каждый вопрос — про свойство, которое влияет на карточку: материал, сезон, назначение, комплектация, особенность конструкции.
- У каждого вопроса 2-4 конкретных варианта ответа в тему (не «другое»).
- Не спрашивай то, что уже есть в названии/описании.
- Пиши по-русски, коротко.

Верни СТРОГО JSON без пояснений:
{"questions": [{"q": "Из какого материала?", "options": ["Натуральная кожа", "Эко-кожа", "Текстиль"]}]}"""

db.prompts.update_one({"code": "questions_prompt"}, {"$set": {
    "code": "questions_prompt", "title": "Вопросы по товару (текст)",
    "template": TEMPLATE, "updated_at": datetime.now(timezone.utc)}}, upsert=True)
print("questions_prompt:", db.prompts.count_documents({"code": "questions_prompt"}))
