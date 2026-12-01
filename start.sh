#!/bin/sh
# VITRINA: запуск API (+ фронтенд в проде или Vite в dev)
set -eu
DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
MODE=${1:-prod}

# Всё создаваемое — только владельцу: в access-log uvicorn попадают
# /api/auth/verify?token=... — по такой ссылке захватывают аккаунт.
umask 077
API_LOG=/tmp/vitrina-api.log
VITE_LOG=/tmp/vitrina-vite.log
for f in "$API_LOG" "$VITE_LOG"; do
  [ -e "$f" ] || : > "$f"
  chmod 600 "$f" 2>/dev/null || true
done

pkill -f "[u]vicorn main:app" 2>/dev/null || true
sleep 1

cd "$DIR/api"
# SMTP-доступы (если файл есть): SMTP_HOST/SMTP_PORT/SMTP_USER/SMTP_PASS/SMTP_FROM
if [ -f "$HOME/.local/state/wg/smtp.env" ]; then set -a; . "$HOME/.local/state/wg/smtp.env"; set +a; fi
[ -f "$HOME/.local/state/wg/admin.token" ] && export VITRINA_ADMIN_TOKEN="$(cat "$HOME/.local/state/wg/admin.token")"
# LAN-обход лимитов/админ-кнопок — только в dev. В проде привилегия = админ-токен,
# иначе локальная сеть (и подставленный X-Forwarded-For) снимает все лимиты.
if [ "$MODE" = "dev" ]; then DEMO_BYPASS_LAN=${DEMO_BYPASS_LAN:-1}; else DEMO_BYPASS_LAN=0; fi
setsid env -u PYTHONPATH -u VIRTUAL_ENV -u PYTHONHOME TRUST_PROXY=1 DEMO_BYPASS_LAN="$DEMO_BYPASS_LAN" ./.venv/bin/python -m uvicorn main:app --host 0.0.0.0 --port 8000 --proxy-headers --forwarded-allow-ips=10.10.10.1 --no-server-header >> "$API_LOG" 2>&1 &
echo "API:   http://192.168.51.189:8000/api/health"

if [ "$MODE" = "dev" ]; then
  cd "$DIR"
  setsid npx vite --host 0.0.0.0 --port 5173 >> "$VITE_LOG" 2>&1 &
  echo "Дев:   http://192.168.51.189:5173"
else
  [ -d "$DIR/dist" ] || (cd "$DIR" && npm run build)
  echo "Прод:  http://192.168.51.189:8000"
fi
