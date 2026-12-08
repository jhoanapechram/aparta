# Aparta

**Pagas y es tuyo. Si no, pasa al siguiente.**

Lugares limitados (talleres, clases, consultas, canchas) que solo se confirman con un pago CoDi.
Si alguien no paga a tiempo o cede su lugar, **el lugar pasa solo al siguiente de la lista de espera**,
que recibe su cobro CoDi en el celular. Nadie toca nada.

Proyecto para Hackatón México 2026 (CoDi + API de Pey).

## Cómo correrlo en tu computadora

No necesitas cuenta de Pey ni dinero: el proyecto trae un **modo simulado** que finge los pagos.

### 1. Instala lo necesario (una sola vez)

- **Node.js 22.13 o más reciente** (probado en 22 y 24): descárgalo en https://nodejs.org (versión LTS).
  Para revisar qué versión tienes: `node -v`.
- **Git**: https://git-scm.com/downloads
- Un navegador (Chrome, Edge o Firefox).

> **Windows:** no pongas el proyecto dentro de OneDrive (por ejemplo, el Escritorio sincronizado).
> OneDrive bloquea archivos y `npm install` falla con `EPERM`. Usa una carpeta como `C:\dev`.

### 2. Descarga e instala el proyecto

**Windows (PowerShell):**

```powershell
mkdir C:\dev
cd C:\dev
git clone https://github.com/jhoanapechram/aparta
cd aparta
npm install
copy .env.example .env.local
```

**Mac o Linux (Terminal):**

```bash
mkdir -p ~/dev && cd ~/dev
git clone https://github.com/jhoanapechram/aparta
cd aparta
npm install
cp .env.example .env.local
```

Si `mkdir` dice que la carpeta ya existe, sigue con el resto. `npm install` tarda uno o dos minutos;
el aviso `npm warn deprecated` y el de `vulnerabilities` son normales. **No ejecutes `npm audit fix --force`**:
actualiza Next.js a otra versión mayor y puede romper el proyecto.

### 3. Arráncalo

```bash
npm run dev
```

Cuando aparezca `✓ Ready`, abre **http://localhost:3000**. Deja esa terminal abierta mientras usas la app
(para detenerla: `Ctrl + C`).

### 4. Para traer los cambios más recientes

```bash
git pull
npm install
npm run dev
```

## Cómo correr la demo (modo simulado)

Necesitas **3 ventanas del navegador**. Para que cada una sea "otra persona", abre las de los asistentes
en **ventanas de incógnito** (Ctrl + Shift + N en Chrome/Edge). Si grabas video, usa un navegador sin
extensiones (Grammarly y similares agregan avisos en pantalla).

**Preparación (1 minuto)**

1. En **http://localhost:3000** elige una plantilla (**Pilates Reformer**, **Simulacro HYROX**, **Spinning** o **Yoga**).
   Todas vienen con $1, 6 lugares y **20 s** para pagar. Toca **Abrir inscripciones**.
2. En el aviso amarillo toca **Abrir pantalla**: esta es la ventana grande que verá el jurado.
   Arriba a la derecha toca **Activar sonido**: suena un "¡cha-ching!" al pagar y una campanita cuando el lugar pasa a la fila.
3. En el aviso amarillo aparece **Tu enlace de organizador**: es la llave del Panel. Este navegador ya la recuerda;
   cópiala si quieres abrir el Panel en otro dispositivo. Sin ella el Panel pide el enlace y no muestra pagos ni celulares.
   Vuelve al inicio y entra a **Ir al panel**. En "Agregar a alguien que ya pagó" agrega 4 nombres
   (Lucía, Marco, Sofía, Diego). Quedan **2 lugares libres**.
4. Copia el **enlace de inscripción** (*Copiar enlace* o *Compartir por WhatsApp*, en el inicio o en el panel).

**La demo (30 segundos)**

| # | Quién | Qué hacer | Qué se ve en la pantalla |
| --- | --- | --- | --- |
| 1 | Juez A (incógnito 1) | Abre el enlace, escribe nombre y celular (10 dígitos que no empiecen con 0 o 1), toca **Apartar por $1** | El lugar 5 se pone lila con su cuenta regresiva |
| 2 | Juez A | Toca **Prueba sin dinero: simular pago** | El lugar 5 recibe el sello naranja **PAGADO** |
| 3 | Juez B (incógnito 2) | Abre el enlace y aparta. **No paga** | El lugar 6 en lila, corriendo los 20 s |
| 4 | Juez C (incógnito 3) | Abre el enlace: el cupo está lleno, toca **Formarme en la fila** | Juez C aparece en "¿Quién sigue?" |
| 5 | Nadie | Esperar a que se acabe el tiempo de Juez B | "Juez B no pagó a tiempo…" y "Sigue Juez C…": el lugar 6 pasa solo a Juez C |
| 6 | Juez C | Su pantalla cambia sola a **¡Te tocó!**. Toca **simular pago** | Sello **PAGADO** y "La fila ya recuperó $1" |

**Extras para lucir en la demo**

- **Velocidad:** el boleto pagado dice "Confirmado por CoDi en ~X s" y el Panel muestra el promedio
  (en modo simulado sale ~1 s; con Pey real es el tiempo entre el pago en el banco y la confirmación).
- **"Ya no puedo ir" después de pagar:** en el boleto pagado de Juez A toca **Ya no puedo ir → Sí, ceder y pedir reembolso**.
  Su lugar pasa a la fila al instante y en el Panel aparece en **Reembolsos por hacer**. Cuando alguien paga ese lugar,
  cambia a "Su lugar ya se pagó: devuelve"; al tocar **Marcar como devuelto**, Juez A lo ve en su boleto.
- **Descargar pagos (CSV)** en el Panel: abre directo en Excel o Google Sheets.
- **Vista previa al compartir:** el enlace de inscripción sale en WhatsApp con imagen, precio y lugares
  (solo funciona ya publicado en internet, no en localhost).

**Atajos útiles**

- En el **Panel**, la columna *Prueba → Simular pago* finge el pago de cualquier apartado sin abrir su ventana.
- **Cerrar inscripciones** / **Reabrir inscripciones** desde el Panel.
- Para empezar de cero: detén el servidor (`Ctrl + C`), borra la carpeta `data` y vuelve a `npm run dev`.
- La hoja de marca (Turnito y el sello) está en http://localhost:3000/dev/marca.

**Probar desde celulares reales en la misma red Wi-Fi:** busca la IP de tu computadora
(`ipconfig` en Windows, `ipconfig getifaddr en0` en Mac) y en el celular abre `http://TU-IP:3000/e/ID-DEL-EVENTO`.
El QR de la pantalla usa la dirección con la que abriste la pantalla: ábrela con tu IP para que el QR funcione en el celular.

**Nota sobre Pey real:** Pey exige que un cobro CoDi dure mínimo 360 s. Con 20 s de ventana, el cobro de
Juez B sigue siendo pagable unos minutos después de liberarse: si lo paga, el sistema lo marca como
"pago por devolver" (no rompe nada, pero en la demo Juez B no debe pagar). En un evento real usa 7 minutos o más.

### Si algo falla

| Mensaje | Solución |
| --- | --- |
| `"next" no se reconoce como un comando` | `npm install` no terminó bien: revisa el error de arriba y vuelve a correrlo |
| `EPERM: operation not permitted` | Mueve el proyecto fuera de OneDrive (por ejemplo, `C:\dev\aparta`) |
| `gyp ERR!` o piden Visual Studio | Tienes una copia vieja del proyecto: `git pull`, borra `node_modules` y `npm install` |
| `Port 3000 is in use` | Ya hay otra copia corriendo: ciérrala o usa `npx next dev -p 3001` |
| Aviso rojo "hydration" con `data-gr-...` | Lo causa la extensión Grammarly; usa una ventana de incógnito |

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

   **Modo simulado vs. real.** `PEY_MOCK=1` activa el simulado (pagos falsos) y `PEY_MOCK=0` el real.
   Si no pones `PEY_MOCK`, la app usa modo real en producción o si hay `PEY_API_KEY`, y simulado solo en tu compu sin llave.
   En el sitio público usa siempre `PEY_MOCK=0`. Al arrancar, el log dice el modo (`[aparta] modo REAL (Pey)`)
   y avisa con `[aparta] ⚠` si falta una variable.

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
Ceder lugar sin pagar ("Ya no puedo ir") → misma cascada, al instante.
Ceder lugar ya pagado → "liberado" + reembolso en espera → cascada. Cuando alguien paga ese lugar,
  el reembolso pasa a "por devolver" y el organizador lo marca como devuelto.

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
| `/w/:id?t=…` | Asistente: su lugar en la lista de espera (enlace personal) |
| `/h/:id?t=…` | Asistente: su apartado, cobro, cuenta regresiva y código de entrada (enlace personal) |
| `/panel/:id` | Organizador (requiere el enlace con `?k=`): apartados, lista, reembolsos, CSV, agregar confirmados |
| `/api/events/:id/pagos.csv?k=…` | Organizador: pagos del evento en CSV |

**Seguridad del organizador:** cada evento tiene un token secreto que solo se entrega al crearlo.
Las acciones del Panel (cerrar, reabrir, agregar, reembolsos, CSV) lo exigen. La pantalla pública y el stream
no incluyen celulares, errores de cobro ni pagos por devolver.

**Seguridad del asistente:** cada boleto y cada lugar en la fila tienen su propia llave en el enlace (`?t=`),
que solo recibe quien se inscribe. Sin ella nadie puede ver, cancelar ni ceder ese lugar.
Las inscripciones tienen un límite de 12 por minuto por red y 60 por minuto por evento.

## Despliegue (Railway o Render)

Un proceso siempre activo (barrido de vencimientos) y disco persistente para SQLite.
Railway: servicio desde el repo + **Volume** en `/data` + `DATABASE_PATH=/data/aparta.db`.
Build `npm run build`, start `npm start`. **Una sola instancia.**

## Pruebas y verificación

```
npm test           # 24 pruebas de la lógica de dinero (cascada, pagos tardíos, reembolsos, llaves, CSV, modo)
npm run typecheck
npm run build
```

Las pruebas usan el runner que ya trae Node (`node --test`) y una base de datos temporal; no hace falta instalar nada.

## Trabajo con Claude

`CLAUDE.md` resume la arquitectura y las reglas que no se pueden romper; `docs/decisiones.md` guarda las decisiones.
En `.claude/` hay agentes (planner, revisor de pagos y seguridad, revisor de código) y skills (verificación,
auditoría de producción, video de la demo) adaptados de Everything Claude Code (MIT, créditos en `.claude/ECC-NOTICE.md`).

## Herramientas

- `scripts/firmar-webhook.mjs <secreto> <url> '<json>'`: manda un webhook firmado para probar la verificación.
- `POST /api/dev/simulate { holdId, via?: "pn"|"qr", amount? }`: solo con `PEY_MOCK=1`.

## Componentes de terceros (para la declaración de la entrega)

Next.js, React, Tailwind CSS, Bricolage Grotesque e Instrument Sans (fuentes, OFL), standardwebhooks, qrcode.
Para el flujo de trabajo con Claude: agentes y skills adaptados de Everything Claude Code (MIT); no forman parte de la app. Base de datos: SQLite integrado en Node. El código de la aplicación se escribió durante el periodo del hackatón.
