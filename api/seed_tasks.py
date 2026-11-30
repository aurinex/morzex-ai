"""Сид канбан-доски проекта."""
from datetime import datetime, timezone
from pymongo import MongoClient, ASCENDING

db = MongoClient("mongodb://192.168.51.254:27017", serverSelectionTimeoutMS=5000)["vitrina"]

COLUMNS = ["backlog", "doing", "review", "done"]

TASKS = [
    ("Демо: починить edits-путь (502 у провайдера)", "Свой ключ — ждём ответ поддержки; пока кэш-фолбэк", "doing", "high", "демо"),
    ("Превью стилей: выровнять качество", "Минимализм и графика разъезжаются по трактовке", "doing", "high", "стили"),
    ("Админка: создание и удаление записей", "Сейчас только редактирование", "backlog", "med", "админка"),
    ("Загрузка фото в админке", "Для генерации карточек из реального товара", "backlog", "med", "админка"),
    ("Мобильная версия: проверить воронку", "Скролл-сцена ломается на iOS", "backlog", "med", "фронт"),
    ("Кэш демо по категориям", "Подставлять релевантный пример, а не случайный", "review", "med", "демо"),
    ("Лендинг: блок «до/после» вернуть с фото", "Нужны реальные пары кадров", "backlog", "low", "фронт"),
    ("Стили: добавить группы «Сезон» и «Премиум» по 10", "Сейчас по 8", "backlog", "low", "стили"),
    ("Промпты: правило про иконки", "Иконка должна совпадать со смыслом преимущества", "done", "med", "промпты"),
    ("Демо: лимит один раз на браузер", "localStorage + сообщение", "done", "high", "демо"),
    ("Масштаб интерфейса без zoom", "База 24px, все размеры в rem", "done", "high", "фронт"),
    ("Репозиторий: вычистить venv из истории", "11 МБ вместо 60", "done", "med", "инфра"),
    ("ЮKassa: подключение", "Самозанятый vs ИП — решить", "doing", "high", "бизнес"),
]

db.tasks.delete_many({})
docs = []
for i, (title, desc, status, prio, tag) in enumerate(TASKS, start=1):
    docs.append({
        "id": f"t{i:02d}",
        "title": title,
        "desc": desc,
        "status": status,
        "priority": prio,
        "tag": tag,
        "order": i,
        "created_at": datetime.now(timezone.utc),
        "updated_at": datetime.now(timezone.utc),
    })
db.tasks.insert_many(docs)
db.tasks.create_index([("status", ASCENDING), ("order", ASCENDING)])
print("задач:", db.tasks.count_documents({}), "| по колонкам:",
      {c: db.tasks.count_documents({"status": c}) for c in COLUMNS})
