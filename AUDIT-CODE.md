# Код-аудит и безопасность morzex (ветка `agent/code-hardening`)

Ветка: `agent/code-hardening` от `dopamine` + коммит дизайнера `c20e214` (взят как база, чтобы не конфликтовать в `src/`).
Мои коммиты: `75f7d7b` (api), `6380bf1` (front perf), `b9b8d8b` (chore).
Прод **не перезапускался**, конфиги VDS не менялись. Тестовая БД `vitrina_audit_test` осталась на Mongo (небольшая, удалять без разрешения не стал).

## Найдено и исправлено

| # | Место | Серьёзность | Проблема | Что сделано | Чем проверено |
|---|-------|-------------|----------|-------------|----------------|
| 1 | `api/main.py:743` `demo_status` | **high** | IDOR: `/api/demo/{job_id}` отдавал любую задачу по 12-символьному id (product, image, статус) | задача привязана к `cookie_id`/`user_id` при создании; чужая → 404 (не подтверждаем существование), admin-токен — исключение; legacy-задачи без владельца пропускаются | curl: без cookie 404, со своим cookie 200, задача аккаунта анонимно 404 / с токеном 200, `xyz` 404 |
| 2 | `api/main.py:728` `demo_reset` | **critical** | `POST /api/demo/reset` без авторизации обнулял лимиты демо любому — все лимиты обходились в один запрос | 403 без админ-токена/LAN (dev-кнопка в демо работает на LAN как раньше) | curl: anon 403, с токеном 200 |
| 3 | `api/main.py:871` `leads` | **high** | `GET /api/leads` отдавал все заявки (имя, контакт, сообщение) без авторизации | `admin_guard`, limit ≤ 100 | curl: anon 401, с токеном 200 |
| 4 | `api/main.py:826,844` `prompts_list`/`prompt_update` | **high** | `PUT /api/prompts/{code}` — запись в БД без авторизации; `GET /api/prompts` отдавал 50 КБ авторских шаблонов | `admin_guard` на чтение/запись; типы полей проверяются (str ≤ 20 000, bool) — NoSQL-инъекция в `$set` закрыта | curl: GET/PUT anon 401, admin 200; `{"template":{"$ne":null}}` не проходит (400) |
| 5 | `api/main.py:908` `admin_guard` | **high** | дефолтный токен `vitrina-admin`, сравнение `!=` | дефолта нет; токен из `VITRINA_ADMIN_TOKEN` или `~/.local/state/wg/admin.token`; `hmac.compare_digest`; пустой токен = админка закрыта | grep по `vitrina-admin` = 0; anon 401 |
| 6 | `api/main.py:483`, `api/auth.py:118` `client_ip` | **high** | при `TRUST_PROXY=1` брался **первый** `X-Forwarded-For` — клиент подделывал IP и обходил лимиты демо/логина/лида | берём последний хоп (его дописывает наш прокси) | 11 заявок с ротацией первого хопа → 429 на 11-й; с ротацией последнего → все 200 |
| 7 | `api/main.py:217` `create_lead` | **high** | `/api/lead` без лимитов — спам/флуд в БД и админку | 10/час на IP + 120/час глобально, IP пишется в заявку | curl: 10×200, 11-я 429 |
| 8 | `api/main.py:428` 422-хендлер | **high** | в `/tmp/vitrina-422.log` писался `exc.errors()` целиком, включая `input` — тело запроса до 14 МБ и пароли; файл 0644 | в лог и в ответ только `type/loc/msg` + числовые `ctx`, файл 0600 | POST с битым телом: в логе нет `input`, размер строки ~300 Б вместо мегабайт |
| 9 | `api/main.py:250` `_log_private` | **high** | `/tmp/vitrina-email.log` (ссылки подтверждения = захват аккаунта), `vitrina-provider.log`, `vitrina-422.log` были 0644 — читались любым локальным пользователем | запись через `os.open(..., 0o600)` + `chmod 600` (чинит и старые файлы при следующей записи) | `ls -l /tmp/vitrina-*.log` после записи → `-rw-------` |
| 10 | `api/main.py:352` `demo_worker` | **high** | ключ провайдера передавался в argv `curl` — виден в `ps`/`/proc/*/cmdline` | заголовок уходит через `curl --config -` (stdin), в argv ключа нет | `curl --config -` локально 200; `ps` во время запроса не проверял (нет вызова провайдера) |
| 11 | `api/main.py:261` `decode_image_b64` | **medium** | base64 декодировался без проверки размера/типа; мусор уходил в PIL и в провайдера, тратя лимит | лимит 10 МБ, проверка сигнатур JPEG/PNG/WEBP; `/api/demo/analyze` валидирует до списания лимита и до вызова модели | curl: `image_b64` из 200 «x» → 400 «Фото не распознано» |
| 12 | `api/main.py:519` `demo_subject` | **medium** | cookie `vdid` без `Secure` (и во втором месте — ручная строка `Set-Cookie`) | `secure=is_secure(request)`, единый `_demo_cookie_header` | `x-forwarded-proto: https` → Secure есть; по http — нет; HttpOnly/SameSite=Lax на месте |
| 13 | `api/main.py:89` middleware | **medium** | нет `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`; `Server: uvicorn`; статика без кэша; тело запроса без лимита | security-заголовки, `Cache-Control` (assets immutable / img 1h / api no-store), 413 при `Content-Length` > 16 МБ, `Server` убирается + `--no-server-header` в `start.sh` | `curl -D -`: заголовки на месте, `server` отсутствует; 17 МБ тело → 413 |
| 14 | `api/main.py:651` `prompts_library` | **medium** | regex уже через `re.escape` (было ок), но `q` без лимита длины и `skip` мог быть отрицательным → 500 | `Query(max_length=200/80)`, `skip = max(0, skip)` | `q=.*` → 0 совпадений (экранирование работает), `q=$ne` → 0, `skip=-5` → 200 |
| 15 | `api/main.py:882` `styles` | **medium** | 48 стилей с полным `prompt` — 66 КБ на каждый запрос, фронт промпты не использует | по умолчанию без `prompt` (+`?full=1` для админки), `Cache-Control: max-age=300`, gzip | 65 987 Б → 339 Б на тестовом наборе (3 стиля: 3375 → 339); `full=1` gzip 213 Б |
| 16 | `api/main.py:120` `on_startup` | **medium** | индексов под лимиты/историю не было (полные сканы `demo_events` на каждый запрос демо); зависшие `running`-задачи навсегда занимали очередь (3 шт. = демо встало) | 16 индексов (jobs/demo_events/prompts_library/analysis/...), `running` старше 10 мин → `failed`, уборка `/tmp/vitrina_ref_*` старше часа | сервер поднялся, индексы создались (startup без ошибок) |
| 17 | `api/auth.py:206` `login` | **medium** | перебор пароля резался только по IP (12/15 мин) — с ботнета не мешало | + лимит 10/15 мин на конкретный email (sha256 в ключе) | 11-я попытка → 429 |
| 18 | `api/auth.py:246` `telegram_login` | **low** | без rate limit | 20/час на IP | — |
| 19 | `api/main.py:979` `admin_content_put` | **low** | `items` без проверки типа элементов → 500 на мусоре | только list[dict], ≤ 500 | — |
| 20 | `api/main.py:947` `admin_style_update` | **low** | `$set` принимал любые типы (объекты → NoSQL-инъекция) | только str ≤ 20 000 и int `order` | — |
| 21 | `api/main.py:159` `health` | **low** | текст ошибки Mongo (адреса/детали) уходил наружу | `"unavailable"` | — |
| 22 | `api/main.py:183` `showcase` | **low** | `limit` не ограничен | ≤ 100 | `limit=999999` → count 100 |
| 23 | `src/lib/useCta.ts:20` | **medium** | каждый из 4 компонентов дергал `/api/auth/me` + `/api/demo/available` → 8 запросов на лендинг | общий стор + in-flight дедупликация, обновление по `vitrina:auth-changed` | Performance API: `auth/me: 1`, `demo/available: 1` (было по 4) |
| 24 | `src/lib/api.ts:107` | **medium** | `Styles` и `Demo` оба тянули `/api/styles` (66 КБ), в dev StrictMode — по два раза | кэш 60 с для styles/categories/plans/faq/showcase/stats | тот же замер: `styles: 1`, `categories: 1` |
| 25 | `src/App.tsx:23` | **low** | Admin/Privacy/Account/Verify в основном бандле | `React.lazy` + `Suspense`, отдельные чанки | build: 348 → 328 КБ основной + 4 чанка (2.3–12.2 КБ) |

## Проверено

- `npx tsc -b` — OK, `npm run build` — OK (6613 модулей, 704 мс).
- `python -m py_compile api/main.py api/auth.py` — OK.
- Тестовый инстанс API на 8011/8012 с `VITRINA_DB=vitrina_audit_test` (прод на 8000 не трогал): health, version, showcase, plans, stats, faq, categories, styles, categories, demo/available, auth/config, auth/me (401), `/`, `/privacy`, `/admin`, `/api/prompts/render` — 200/401 как ожидалось.
- Обход пути: `/img/../api/main.py` → 404, `/assets/../../api/main.py` → 404, `/..%2f..%2fetc/passwd` → отдаётся `index.html` (SPA), не файл.
- IDOR/лимиты/инъекции/логи/заголовки — см. таблицу.
- Фронт: 1440 и 390 — без визуальных поломок, горизонтального скролла на 390 нет (`scrollWidth = 390`), консоль без ошибок, 10 секций на месте.
- Скриншоты: `after-1440.png`, `after-390.png` (вложения).
- `POST /api/demo` целиком не гонял: воркер дергает платного провайдера (и он сейчас отвечает таймаутом) — деньги не тратил. Путь проверен по коду и поллингом задачи с `cookie_id`; запись `cookie_id/fp` в задание — в `create_demo`.
- Файлы логов: `/tmp/vitrina-422.log` стал `-rw-------` (старое содержимое осталось, но права исправлены; email/provider перейдут на 0600 при следующей записи).

## Не исправлено (на решение)

1. **`/api/auth/verify?token=...`** — токен в query попадает в логи прокси/браузера. Фикс требует смены формата ссылки в письме (UX) — не трогал.
2. **CSP отсутствует** — на сайте inline-стили/скрипты (Vite/Tailwind), строгий CSP сломает вёрстку; нужен отдельный заход с nonce.
3. **`is_privileged` считает LAN привилегированной** (`DEMO_BYPASS_LAN=1` по умолчанию). В проде `TRUST_PROXY=1` и реальный IP из XFF, поэтому ок; если прокси-заголовки отключат — все запросы будут выглядеть как `10.10.10.1` и лимиты отключатся. Стоит выставить `DEMO_BYPASS_LAN=0` в проде.
4. **`/api/prompts/render`** публичный (рендерит шаблон с подстановкой) — оставил, это часть демо-логики.
5. **`AuthPage.tsx` не используется** (заменён `AuthModal`) — предложение удалить, сам не удалял.
6. **`src/har/`** — 177 МБ выгрузок конкурента в рабочей копии (в `.gitignore`, в бандл не попадает).
7. **`oxlint` падает с `Illegal instruction (core dumped)`** — проблема окружения/бинаря, к правкам не относится.
8. **`/api/tasks` с `x-admin-token`** из задания в коде отсутствует (канбан-эндпоинты были в другой ветке) — проверить нечего.
9. Промпт уходит в argv `curl` (`-F prompt=...`) — там текст товара пользователя, не секрет; в `ps` виден локальному пользователю. Можно унести в тот же stdin-конфиг, если важно.
10. Rate limit считается `count_documents` + `insert` без транзакции — гонка даёт пару лишних запросов, для антифлуда приемлемо.

## Эксплуатация

- Прод-процесс на 8000 работает на старом коде — нужен рестарт `./start.sh prod` (по разрешению).
- `start.sh` теперь запускает uvicorn с `--no-server-header`.
- При первом старте создадутся индексы и «погасятся» зависшие `running`-задачи старше 10 минут.
