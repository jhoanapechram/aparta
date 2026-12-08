# Aparta: guía para agentes

Aparta confirma lugares limitados (Pilates Reformer, HYROX, spinning, yoga) **solo cuando se pagan con CoDi**.
Si alguien no paga a tiempo o cede su lugar, el lugar pasa solo al siguiente de la fila, que recibe su propio cobro.
Proyecto para Hackatón México 2026 (Pey + CoDi). Equipo Dúo Binario.

- Postulación: jue 10 dic, 23:59 (CDMX). Entrega: sáb 12 dic, 23:59 (URL del producto, URL del video, instrucciones).
- Prioridad hasta la entrega: **estabilidad de la demo > funciones nuevas**. No agregues funciones sin que la persona las pida.
- Idioma: toda la interfaz, el README y los mensajes al equipo van en español de México.

## Comandos

```bash
npm run dev        # desarrollo en :3000 (modo simulado si no hay PEY_API_KEY)
npm run typecheck  # tsc --noEmit
npm test           # pruebas de la lógica (node --test, sin dependencias)
npm run build      # build de producción; debe pasar antes de cada commit
```

Node 22.13 o más reciente (usa `node:sqlite`). Fijado en `.nvmrc` / `.node-version`.

## Arquitectura

- **Next.js 15 App Router + TypeScript + Tailwind v4.** Una sola instancia (Railway, volumen en `/data`).
- **SQLite con `node:sqlite`** (`src/lib/db.ts`). Migraciones aditivas con `addColumn` (nunca borrar ni renombrar columnas).
  `transaction(fn)` usa `BEGIN IMMEDIATE`; las llamadas anidadas se unen a la transacción externa.
- **Tiempo real con SSE** (`/api/events/[id]/stream`, bus en memoria `src/lib/events.ts`).
- **Barrido cada 2 s** en `src/instrumentation-node.ts`: vence apartados y dispara la cascada.
- **Lógica de negocio solo en `src/lib/aparta.ts`.** Las rutas de `src/app/api` validan, autorizan y delegan.
- **Pey** (`src/lib/pey.ts`): `POST /codi/qr`, `POST /codi/pn`, enlaces de pago. Webhooks en `src/lib/webhook.ts` y
  `src/app/api/webhooks/pey/route.ts` con Standard Webhooks.

Pantallas: `/` (crear evento), `/pantalla/[id]` (proyector), `/panel/[id]` (organizador, requiere llave),
`/e/[id]` (inscripción), `/h/[id]` (boleto), `/w/[id]` (lugar en la fila).

## Reglas que no se pueden romper (dinero y seguridad)

1. **Un lugar solo se confirma con un pago verificado**: webhook firmado de Pey o enlace de pago consultado por GET.
2. **Idempotencia**: el mismo `webhook-id` y el mismo `transactionId` se procesan una sola vez.
   Si el procesamiento falla, se borra la marca para que Pey reintente.
3. **Nunca se pierde dinero en silencio**: un pago tardío se respeta si hay lugar; si no, queda como "huérfano"
   para devolverse y aparece en el Panel y en el CSV.
4. **Modo simulado falla cerrado** (`resolveMode` en `src/lib/config.ts`): nunca se activa por omisión en producción.
   `/api/dev/simulate` y los webhooks sin firma solo existen en modo simulado.
5. **Llave de organizador**: las acciones del Panel y el CSV exigen el token del evento (comparación en tiempo constante).
   La vista pública y el stream no llevan celulares, errores de cobro ni pagos por devolver. `listEvents` no devuelve el token.
   Cada boleto y cada lugar en la fila tienen su propia llave (`access_token`, enlace `?t=`); sin ella las rutas
   `/api/holds/[id]` y `/api/waitlist/[id]` responden 404. Las inscripciones tienen límite por IP y por evento (`src/lib/limite.ts`).
6. **Secretos**: `PEY_API_KEY` y `PEY_WEBHOOK_SECRET` solo en `.env.local` o en variables de Railway.
   Nunca en el repo, en logs, en respuestas de la API ni en el chat.
7. La vigencia mínima de un cobro CoDi en Pey es 360 s. Un apartado puede durar menos (demo), por eso existe la regla 3.

## Convenciones de código

- Errores de dominio con `DomainError(code, mensaje en español, status)`; las rutas responden con `fail(e)`.
- Validación de entradas en `src/lib/validate.ts` (cliente y servidor usan las mismas reglas).
- Cambios mínimos y localizados; no reemplazar código que funciona sin una razón escrita.
- No agregar dependencias sin justificarlo (hoy: next, react, qrcode, standardwebhooks y tipografías).

## Interfaz y marca

- Paleta (los nombres de los tokens son históricos): `indigo` #16336F azul marino, `naranja` #FD492A rojo (único acento),
  `lila` #B1BEE2 (pendiente), `amarillo`/`papel` #EFEDDE hueso, `tinta` #1C1C1A carbón.
- Tipografías: Unbounded (`.cond`, títulos y números; cargada al 72 % con `next/font/local` en `layout.tsx`) e Instrument Sans (texto).
- Estados: sólido = pagado, punteado = pagando, **rojo solo cuando alguien tiene que actuar**. Usa `EstadoBadge`.
- Movimiento: la cascada de boletos solo en Inicio y Pantalla; pantallas de trabajo con `CascadaFondo quieto`.
  Respetar `prefers-reduced-motion`.
- Iconos de `src/components/Iconos.tsx`; sin emojis ni flechas de texto en la interfaz.
- Textos: verbos claros, sin relleno, en segunda persona ("Aparta tu lugar"). Los errores dicen qué pasó y qué hacer.

## Cómo trabajar (adaptado de ECC)

Ciclo: investigar → planear → implementar → `npm test` + `npm run typecheck` + `npm run build` →
revisión independiente → corregir → anotar la decisión en `docs/decisiones.md`.

- Funciones nuevas o cambios de más de un archivo: usar el agente `planner` primero.
- Cambios en dinero, webhooks, llaves o rutas de API: revisión con `revisor-pagos-seguridad`.
- Antes de dar algo por terminado: skill `verificacion` (no inventar resultados; si algo no se pudo probar, decirlo).
- Después de desplegar: skill `auditoria-produccion`. Para el video: skill `demo-video`.
- El sandbox de Claude no llega a `api.pey.mx`; las pruebas con dinero real se hacen en Railway o en la compu del equipo.
