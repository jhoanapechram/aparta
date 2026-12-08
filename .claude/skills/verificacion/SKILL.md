---
name: verificacion
description: Verifica un cambio en Aparta antes de darlo por terminado o hacer commit (tipos, pruebas, build, secretos, prueba de humo en modo simulado y revisión del diff) y produce un reporte APROBADO/FALLA honesto.
---

# Verificación de Aparta

Adaptado de `skills/verification-loop` de Everything Claude Code (MIT).
Regla: **no reportes nada que no hayas ejecutado.** Si un paso no se pudo correr, márcalo como "no verificado" y di por qué.

## 1. Tipos, pruebas y build

```bash
set -o pipefail
npm run typecheck 2>&1 | sed -n '1,40p'
npm test 2>&1 | tail -25
npm run build 2>&1 | tail -25
```

Si algo falla, detente y corrige antes de seguir.

## 2. Secretos y datos sensibles

```bash
git grep -nE 'sk_(live|test)_[A-Za-z0-9]{8,}|whsec_[A-Za-z0-9]{8,}' -- . ':!*.md' || echo "sin llaves en el repo"
git ls-files | grep -E '(^|/)\.env($|\.local)|\.db$' && echo "ALERTA: archivo sensible versionado" || echo "sin .env ni .db versionados"
git grep -nE 'console\.(log|warn|error)\(.*(apiKey|peyApiKey|secret|phone)' -- src || echo "sin logs sospechosos"
```

## 3. Prueba de humo en modo simulado

Levanta la app en un puerto libre con una base de datos temporal y recorre el flujo de dinero completo:

```bash
npm run build >/dev/null && (PEY_MOCK=1 DATABASE_PATH=/tmp/aparta-smoke.db PORT=3199 npx next start -p 3199 > /tmp/aparta-smoke.log 2>&1 &)
sleep 6
```

Con `curl` contra `http://localhost:3199`:
1. `POST /api/events` crea un evento de 1 lugar y devuelve `adminToken`; `GET /api/events` no lo incluye.
2. Acciones del Panel sin llave o con llave equivocada → 403. El CSV sin llave → 403.
3. Inscribir a A, `POST /api/dev/simulate {holdId}`, `GET /api/holds/:id` → `pagado`.
4. Inscribir a B → queda en la fila. A cede (`{action:"release"}`) → B recibe apartado en cascada.
5. Simular el pago de B → el reembolso de A pasa a `por_devolver`; marcarlo devuelto con la llave.
6. La vista pública (`GET /api/events/:id` sin llave) no trae celulares ni `refunds`.
7. `GET /api/holds/:id` y `POST /api/holds/:id` sin `?t=` → 404; con el `token` que devolvió la inscripción → 200.

Al terminar, detén el servidor (`pkill -f "next start -p 3199"`) y revisa `/tmp/aparta-smoke.log` sin errores.
Si cambiaste interfaz, toma capturas con Playwright en 1440×900 y 390×844 y míralas.

## 4. Revisión del diff

```bash
git status --short
git diff --stat
```

Lee el diff completo. Busca cambios que no se pidieron, archivos de depuración y textos en inglés en la interfaz.
Si el cambio toca dinero, webhooks, llaves o rutas de API, pide revisión al agente `revisor-pagos-seguridad`;
si toca interfaz o varios archivos, al agente `revisor-codigo`.

## 5. Reporte

```
VERIFICACIÓN: APROBADO | FALLA
Tipos:      OK | N errores
Pruebas:    X/Y aprobadas
Build:      OK | FALLA
Secretos:   OK | hallazgos
Humo:       OK | falla en el paso N | no verificado (motivo)
Diff:       N archivos, sin cambios inesperados
Pendiente:  lo que no se pudo verificar aquí (p. ej., Pey real)
```
