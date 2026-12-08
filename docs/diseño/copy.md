# Aparta: textos del rediseño

Fuente: `MASTER.md` (Escritura y Prohibido). Español de México, segunda persona, frases cortas.
Todo lo que el Inicio muestra en movimiento es un ejemplo y se dice como tal.

## 1. Inicio `/`

### Hero

**Título** (elegido): El lugar se aparta pagando.

Alternativas:
- Pagas con CoDi y es tuyo.
- Nadie aparta sin pagar.

**Bajada** (26 palabras):
Tus asistentes pagan desde la app de su banco con CoDi. Si alguien no paga a tiempo, su lugar pasa solo al siguiente de la fila.

**CTA principal:** Crear un evento
**CTA secundario:** Ver cómo funciona (baja a la sección "Cómo funciona"; no se crea una ruta de demo nueva)

**Boleto del hero** (objeto animado):

| Parte | Texto |
|---|---|
| Evento | Pilates Reformer |
| Detalle | Martes 7:00 a.m., lugar 4 de 6 |
| Arriba de la cuenta | Paga $150 en |
| Cuenta regresiva | 06:59 (baja en vivo) |
| Talón, pendiente | Acepta el cobro en la app de tu banco. |
| Talón, al sellarse | Pagado. Tu lugar está confirmado. |
| Sello | PAGADO |
| Nota bajo el boleto | Ejemplo animado. En la demo el pago es simulado. |

### Cómo funciona

1. **Abre las inscripciones.** Pon precio, lugares y tiempo para pagar; comparte el enlace o proyecta el QR.
2. **Cobra al apartar.** A cada persona le llega un cobro CoDi al celular, con QR de respaldo.
3. **Confirma al pagar.** Cuando Pey avisa del pago, el lugar se confirma en segundos.

### La fila se mueve sola

**Título:** La fila se mueve sola

**Texto** (29 palabras):
Cada lugar apartado tiene un tiempo para pagarse. Si vence o alguien lo cede, pasa al primero de la fila y le llega su propio cobro. Tú no mueves nada.

**Mini timeline:**
1. Se acabó el tiempo de Ana.
2. Su lugar pasa a Luis, el primero de la fila.
3. Luis paga con CoDi y queda confirmado.

### Para el estudio

**Título:** Para el estudio

- **Solo cuentan los lugares pagados.** Un apartado sin pago vuelve a la fila; tu cupo no se llena de promesas.
- **Cuentas claras.** Descarga el CSV con cada pago. Los reembolsos y los pagos que llegaron tarde aparecen en tu panel para devolverlos.
- **Tu panel, con tu llave.** Cierra inscripciones, agrega a quien pagó en efectivo y sigue la fila en vivo. Solo entra quien tiene tu enlace de organizador.

### Crear evento

**Título:** Crea tu evento
**Bajada:** Tarda menos de un minuto. Al terminar tienes enlace de inscripción, pantalla para proyectar y panel.
(Se quita "Los campos con error se marcan en rojo": es relleno; el error ya se ve en el campo.)

| Elemento | Texto |
|---|---|
| Plantillas | Empieza con una plantilla |
| Grupo 1 | El evento |
| Nombre (ayuda) | Así lo verá la gente en la pantalla. |
| Cuándo y dónde (ayuda) | Día, hora y lugar. |
| Placeholder | Ej. Martes 7:00 a.m. en Estudio Core, Condesa (sin "·") |
| Grupo 2 | Cupo y pago |
| Precio por lugar (ayuda) | En pesos. Se cobra con CoDi. (Se quita "sin comisión": no está verificado para el organizador.) |
| Lugares (ayuda) | De 1 a {max}. |
| Tiempo para pagar | 20 s Para la demo / 7 min Recomendado / 15 min Más holgado |
| O escribe los segundos (ayuda) | Si no paga en ese tiempo, el lugar pasa al siguiente. |
| Ayuda con menos de 7 min | Modo demo. En un evento real usa 7 min o más: el cobro CoDi dura mínimo 6 min. |
| Errores | Los actuales de `validate.ts` se quedan. |
| Botón | Abrir inscripciones / cargando: Abriendo… |
| Bajo el botón | Puedes cerrarlas cuando quieras desde el panel. |

**Aviso al crear:** ¡Abriste las inscripciones de {evento}! (se queda)

### Tus eventos

**Título:** Tus eventos
**Vacío:** Aún no hay eventos. Crea uno y aquí tendrás su pantalla, su panel y su enlace.
**Metadatos de cada evento:** {precio} por lugar, {n} lugares. Creado {hora}. Código {ID}.

### Pie

Hecho por Dúo Binario para Hackatón México 2026, con Pey y CoDi.

## 2. Cambios en las demás pantallas

Solo textos que hoy confunden o rompen las reglas. Lo que no aparece se queda igual.

| # | Pantalla | Actual | Propuesto | Por qué |
|---|---|---|---|---|
| 1 | Inscripción, paso 3 | Si no se paga, pasa al siguiente / Tu lugar pasa solo a quien sigue en la fila. | Si no pagas a tiempo, pasa al siguiente / Tu lugar pasa solo al primero de la fila. | Segunda persona; dice qué dispara el cambio. |
| 2 | Inscripción, paso 1 (lleno) | Sin pagar nada todavía. | No pagas nada hasta que te toque. | Dice cuándo sí se paga. |
| 3 | Inscripción, botón cargando | Un momento… | Apartando… / Formándote… | Nombra la acción en curso. |
| 4 | Boleto pendiente, talón | Te llegó el cobro CoDi al {tel}. Acéptalo y aquí se sella solo. | Te mandamos el cobro CoDi al {tel}. Acéptalo y este boleto se confirma solo. | "Se sella" es metáfora; "confirma" es el estado real. |
| 5 | Boleto pendiente, ceder | Ya no puedo ir: ceder mi lugar | Ya no puedo ir | Quita los dos puntos que unen dos frases; igual que en el boleto pagado. La confirmación ya explica que se cede. |
| 6 | Boleto pendiente, simulado | Prueba sin dinero: simular pago | Simular pago (prueba sin dinero) | El verbo va primero. |
| 7 | Boleto pagado, chip | Confirmado por CoDi en ~{n} s | Confirmado en {n} s | El "~" estorba; CoDi ya se menciona arriba. |
| 8 | Boleto pagado, tardío | Tu pago llegó después del tiempo, pero aún había lugar. | Tu pago llegó tarde, pero aún había lugar. Es tuyo. | Más corto; cierra con certeza. |
| 9 | Boleto pagado, confirmar ceder | Pasa al siguiente de la fila. Te devolvemos {$} en cuanto alguien pague ese lugar. Tu código de entrada deja de valer. | Pasa al siguiente de la fila. Cuando alguien lo pague, el organizador te devuelve {$}. Tu código de entrada deja de valer. | Quien devuelve es el organizador (SPEI desde el Panel); hoy se promete en nombre de Aparta. |
| 10 | Liberado, en espera | Pasó al siguiente de la fila. En cuanto alguien lo pague, te devolvemos {$}. | Pasó al siguiente de la fila. Cuando alguien lo pague, el organizador te devuelve {$}. | Misma razón que la 9. |
| 11 | Liberado, por devolver (título) | Alguien ya tomó tu lugar | Ya se pagó tu lugar | "Tomó" suena a despojo; aquí es buena noticia. |
| 12 | Liberado, por devolver (texto) | El organizador te devolverá {$} por transferencia. Aquí verás cuando quede hecho. | El organizador te devolverá {$} por SPEI. Aquí verás cuando lo haga. | Mismo término que el Panel. |
| 13 | Vencido, texto | Tu lugar pasó al siguiente de la fila. Si ya habías pagado y aún hay lugar, lo respetamos solo. | Tu lugar pasó al siguiente de la fila. Si pagaste justo ahora, no hagas nada: si hay lugar, este boleto se confirma solo; si no, el organizador te devuelve el dinero. | Cubre los dos casos de la regla 3 y dice qué hacer. |
| 14 | Pago sin lugar, texto | El organizador te devolverá el dinero. Muestra esta pantalla o guarda una captura. | Ya no había lugar cuando llegó tu pago. El organizador te devolverá {$}; guarda una captura de esta pantalla. | Explica qué pasó y da el monto. |
| 15 | Error de cobro, texto | Intenta apartar de nuevo en un momento. | No se te cobró nada. Vuelve al evento e intenta de nuevo en un minuto. | Quita la duda del dinero. Verificar que en estado `error` nunca hubo cobro antes de usarlo. |
| 16 | Fila, posición 1 | Eres el siguiente | Sigues tú | Neutro en género. |
| 17 | Fila, aviso | Deja esta pantalla abierta. Si alguien no paga a tiempo, su lugar pasa a ti: te llega el cobro a tu banco y esta pantalla cambia sola. | Deja esta pantalla abierta. Si se libera un lugar, te llega el cobro CoDi al celular y aquí aparece tu boleto. | También cubre lugares cedidos; más corto. |
| 18 | Panel, subtítulo | {n} s para pagar | {n} min para pagar (segundos solo si es menos de 1 min) | "420 s" obliga a hacer cuentas. |
| 19 | Panel, error de red | No se pudo conectar. Intenta de nuevo. | No se pudo conectar. Revisa tu internet e intenta de nuevo. | Igual que en las demás pantallas. |
| 20 | Panel, aviso en tabla | No llegó al celular; puede pagar con QR | El cobro no llegó a su celular. Puede pagar con QR o enlace. | Frase completa; menciona las dos salidas reales. |
| 21 | Pantalla, aviso cascada | Sigue {nombre}: le llegó el cobro a su celular | Le toca a {nombre}. Ya tiene su cobro CoDi. | Se lee de lejos y nombra el momento clave de la demo. |
| 22 | Pantalla, aviso liberado | {nombre} ya no puede ir. Su lugar pasa a la fila | {nombre} ya no puede ir. Su lugar pasa al siguiente. | El lugar no "pasa a la fila", pasa a una persona. |
| 23 | Pantalla, aviso pagado | {nombre} pagó: confirmado por CoDi en ~{n} s | {nombre} pagó con CoDi. Confirmado en {n} s. | Sin "~" ni dos puntos. |

## Decisiones tomadas (8 dic)

- CTA secundario: "Ver cómo funciona", ancla a `#como-funciona`. El boleto del hero ya es la demo animada.
- Se quita "sin comisión" de la ayuda del precio.
- Estado `error`: los dos cobros (push y QR) fallaron, así que no se generó ningún cobro. "No se te cobró nada" es correcto.
- Reembolsos: "el organizador te devuelve", porque devuelve por SPEI desde el Panel.
- Se aceptan los 23 cambios de la tabla.
