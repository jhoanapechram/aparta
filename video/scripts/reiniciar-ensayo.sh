#!/usr/bin/env bash
# Levanta la app en modo simulado con una base de datos limpia, solo para grabar el ensayo.
set -e
cd "$(dirname "$0")/../.."
pkill -f "next start" 2>/dev/null || true; pkill -f next-server 2>/dev/null || true; sleep 1
rm -rf /tmp/aparta-ensayo && mkdir -p /tmp/aparta-ensayo
PEY_MOCK=1 DATABASE_PATH=/tmp/aparta-ensayo/aparta.db APP_URL=http://localhost:3100 PORT=3100 nohup npm start >/tmp/aparta-ensayo/app.log 2>&1 &
for i in $(seq 1 30); do curl -sf localhost:3100/api/salud >/dev/null && break; sleep 1; done
curl -s localhost:3100/api/salud; echo
