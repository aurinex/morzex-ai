# Morzex — ИИ-карточки для Wildberries и Ozon

Лендинг + API + MongoDB. React 19 + TS + Vite + Tailwind v4, FastAPI, MongoDB 192.168.51.254:27017 (db `vitrina`).

## Запуск

```bash
./start.sh          # прод: API + собранный фронт на http://0.0.0.0:8000
./start.sh dev      # дев: Vite на :5173 (проксирует /api на :8000) + API
```

Прод отдаёт `dist/` тем же FastAPI — один адрес: http://192.168.51.189:8000.
После правок фронта: `npm run build`.

## Токены дизайна

`src/styles/tokens.css` — все цвета, шрифты, радиусы, тени. HEX больше нигде нет.
- Тёмная: фон `#151515`, акцент `#93032E`
- Светлая: фон `#FFFEF9`, акцент `#0B5497`
- Шрифты меняются двумя строками: `--font-display`, `--font-body`

## API

| Метод | Путь | Назначение |
|---|---|---|
| GET | `/api/health` | состояние + Mongo |
| GET | `/api/showcase` | карточки для витрины |
| GET | `/api/plans` | тарифы |
| GET | `/api/stats` | цифры KPI |
| GET | `/api/faq` | вопросы |
| POST | `/api/lead` | заявка |
| POST | `/api/demo` · GET `/api/demo/{id}` | демо-задание и прогресс |
| GET | `/api/prompts` | промпты (9 шт.) — только с `X-Admin-Token` |
| GET/PUT | `/api/prompts/{code}` | прочитать/править шаблон — только с `X-Admin-Token` |
| POST | `/api/prompts/render` | подстановка переменных — только с `X-Admin-Token` |

## Промпты в MongoDB

Коллекция `prompts`: `card_main`, `series`, `slide_1…slide_6`, `scene_photo`.
Переменные: `[НАЗВАНИЕ ТОВАРА]`, `[ОПИСАНИЕ ТОВАРА]`, `[ПРЕИМУЩЕСТВА]`, `[АУДИТОРИЯ]`, `[ПЛОЩАДКА]`.

```bash
curl -X PUT http://127.0.0.1:8000/api/prompts/card_main \
  -H "X-Admin-Token: $(cat ~/.local/state/wg/admin.token)" \
  -H 'content-type: application/json' -d '{"template":"...новый текст..."}'
```

## Генерация картинок

- `api/gen_showcase.py` — 10 карточек витрины (промпт `card_main`)
- `api/gen_card.py` — одна карточка по коду промпта
- `api/gen_card_edit.py` — карточка через `images/edits` с фото товара
- `api/gen_images.py` — фото товаров в сценах (`scene_photo`)

Все промпты берутся из Mongo, ключ — `~/.local/state/wg/marketllm.key`.

## Ограничения провайдера (измерено)

- Лимит 3 параллельных запроса на ключ; 429 и 502 — повторяемые, нужен бэкофф.
- 150 000 токенов за изображение (≈0,375 ₽).
- `images/edits` периодически отдаёт 502 даже на коротком промпте (проверено на `flare` и `sunburst`).
- Изображения помечены C2PA (ИИ-генерация) — указано в футере.
