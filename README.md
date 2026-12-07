# Aparta

**Pagas y es tuyo. Si no, pasa al siguiente.**

Lugares limitados (talleres, clases, consultas, canchas) que solo se confirman con un pago CoDi.
Si alguien no paga a tiempo o cede su lugar, **el lugar pasa solo al siguiente de la lista de espera**,
que recibe su cobro CoDi en el celular. Nadie toca nada.

Proyecto para Hackatón México 2026 (CoDi + API de Pey).

## Requisitos

- **Node.js 22.13 o más reciente** (probado en 22 y 24). La base de datos usa el SQLite que ya trae Node: no hay nada que compilar.
- En Windows, **no pongas el proyecto dentro de OneDrive** (por ejemplo, Escritorio sincronizado): OneDrive bloquea archivos de `node_modules` y `npm install` falla con `EPERM`. Usa algo como `C:\dev\aparta`.

## Arranque rápido (modo simulado, sin Pey)

```bash
npm install
cp .env.example .env.local      # PEY_MOCK=1 por defecto (en PowerShell: copy .env.example .env.local)
npm run dev                      # http://localhost:3000
```

1. En `/` abre inscripciones (viene precargado el Taller de Tacos al Pastor, 6 lugares, 20 s para pagar).
2. Abre **Pantalla** en una ventana grande y **Inscripción** en celulares o ventanas de incógnito.
3. En modo simulado, cada apartado tiene el botón *Fingir que pagué*, y el **Panel** tiene una columna "Simular".

## Guion de la demo (30 s)

Preparación en el Panel: agrega 4 "confirmados" manuales (ya pagaron por fuera), así quedan 2 lugares.

| Tiempo | Pantalla | Mundo real |
| --- | --- | --- |
| 0–5 s | Lugar 5 en ámbar con cuenta regresiva | Juez A escanea el QR, aparta y le llega el cobro CoDi |
| 5–10 s | Lugar 5 en verde: "✓ Juez A confirmó su lugar" | Juez A paga $1 |
| — | Lugar 6 en ámbar (Juez B) | Juez B aparta y **no paga** a propósito. Juez C entra a la lista de espera |
| 10–20 s | El anillo de B llega a cero: "⏱ Juez B no pagó: el lugar se libera" | — |
| 20–25 s | "→ El lugar pasa a Juez C", lugar 6 en ámbar otra vez | La pantalla de Juez C salta sola a "¡Te tocó un lugar!" y le llega el cobro CoDi |
| 25–30 s | Lugar 6 en verde · "Ingresos recuperados por la cascada: $1" | Juez C paga |

**Importante para la demo:** Pey exige que un cobro CoDi dure mínimo 360 s. Con 20 s de ventana, el cobro de
Juez B sigue siendo pagable unos minutos después de liberarse: si lo paga, el sistema lo marca como
"pago por devolver" (no rompe nada, pero que Juez B no pague). En producción la ventana es de 420 s.

## Conectar Pey real

1. En [portal.pey.mx](https://portal.pey.mx): regístrate, vincula una cuenta bancaria y crea una **API key**.
2. Despliega con URL HTTPS pública (ver *Despliegue*).
3. En portal.pey.mx/developers → engrane de la API key → agrega el webhook
   `https://TU-DOMINIO/api/webhooks/pey` y **guarda el secreto** (`whsec_…`): solo se muestra una vez.
4. Variables:
   ```
   PEY_MOCK=0
   PEY_API_KEY=...
   PEY_WEBHOOK_SECRET=whsec_...
   APP_URL=https://TU-DOMINIO
   ```

### Pruebas obligatorias con dinero real ($1 o menos)

- [ ] Aparto → llega el **push CoDi** a mi app bancaria → pago → el lugar se pone verde.
- [ ] Mido el tiempo entre pagar y ver el lugar en verde (10 mediciones).
- [ ] Pago con el **QR** desde otro celular.
- [ ] Cascada real: A aparta y no paga, B en lista; al vencer, a B le llega el push y paga.
- [ ] Reviso en logs `[webhook]` el payload real de `codi.pn.payment_received` y confirmo que su
      `transactionId` coincide con el de `POST /codi/pn`.
- [ ] Pruebo el **enlace de pago** y reviso qué manda el webhook (no está documentado: ajustar `src/lib/webhook.ts` si hace falta).

## Cómo funciona

```
Inscripción (POST /api/events/:id/join)
  ├─ hay lugar y nadie esperando → apartado "pendiente" + cobros CoDi (push al celular + QR), numRef = id del apartado
  └─ cupo lleno                  → lista de espera (orden de llegada)

Pago (POST /api/webhooks/pey, firma Standard Webhooks, idempotente por webhook-id y transactionId)
  ├─ apartado pendiente                       → pagado
  ├─ vencido/cancelado y todavía hay lugar    → pagado (pago tardío respetado)
  └─ sin lugar, doble pago o monto menor      → "pago por devolver" en el Panel

Cada 2 s (src/instrumentation.ts)
  └─ apartados vencidos → "expirado" → promoteNext(): el siguiente de la lista recibe apartado + cobro CoDi
Ceder lugar ("Ya no puedo ir") → misma cascada, al instante.

Pantallas en vivo por SSE (/api/events/:id/stream). La página de lista de espera salta sola al apartado.
```

Reglas de Pey que condicionan el diseño (docs.pey.mx/openapi.json): `expiration` mínimo 360 s en QR y push;
`numRef` solo dígitos (máx. 7); `concept` máx. 40 caracteres; `phoneNumber` de 10 dígitos.

## Rutas

| Ruta | Para quién |
| --- | --- |
| `/` | Organizador: crear eventos |
| `/pantalla/:id` | Pantalla grande: lugares, cuentas regresivas, lista de espera, QR de inscripción |
| `/e/:id` | Asistente: inscribirse |
| `/w/:id` | Asistente: su lugar en la lista de espera |
| `/h/:id` | Asistente: su apartado, cobro, cuenta regresiva y código de entrada |
| `/panel/:id` | Organizador: apartados, lista, pagos por devolver, agregar confirmados manuales |

## Despliegue (Railway o Render)

Un proceso siempre activo (barrido de vencimientos) y disco persistente para SQLite.
Railway: servicio desde el repo + **Volume** en `/data` + `DATABASE_PATH=/data/aparta.db`.
Build `npm run build`, start `npm start`. **Una sola instancia.**

## Herramientas

- `scripts/firmar-webhook.mjs <secreto> <url> '<json>'`: manda un webhook firmado para probar la verificación.
- `POST /api/dev/simulate { holdId, via?: "pn"|"qr", amount? }`: solo con `PEY_MOCK=1`.

## Componentes de terceros (para la declaración de la entrega)

Next.js, React, Tailwind CSS, Archivo (fuente, OFL), standardwebhooks, qrcode. Base de datos: SQLite integrado en Node. El código de la aplicación se escribió durante el periodo del hackatón.
