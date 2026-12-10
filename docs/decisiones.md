# Decisiones de Aparta

Registro corto de decisiones técnicas y de producto. La más reciente va al final.
Formato: qué decidimos, por qué y qué descartamos.

## 1. Cobro en cascada como idea del hackathon
Lugares limitados que solo se confirman pagando con CoDi; si no se paga, pasan solos al siguiente.
Por qué: usa lo que hace único a CoDi (cobro al celular y confirmación inmediata) en un dolor real de estudios con cupo.
Descartado: "Remate de cierre" y otras ideas con hardware.

## 2. Se paga la clase completa por adelantado
Por qué: elimina los lugares apartados que nadie usa. Un anticipo parcial no resuelve el problema.

## 3. SQLite con `node:sqlite` y una sola instancia
Por qué: cero servicios externos y despliegue simple en Railway con volumen.
Descartado: `better-sqlite3` (requería compilar en Windows con Node 24) y Postgres (más piezas para una demo).
Consecuencia: no escalar a varias instancias sin cambiar el bus de eventos y la base de datos.

## 4. Tiempo real con SSE y barrido cada 2 s
Por qué: la Pantalla y el Panel necesitan ver la cascada en vivo sin websockets ni servicios extra.

## 5. Pago tardío respetado o devuelto
Pey exige que un cobro CoDi dure al menos 360 s, pero un apartado puede vencer antes.
Decisión: si el pago llega tarde y hay lugar, se respeta; si no, queda "huérfano" para devolverse.

## 6. Llave secreta de organizador por evento
Por qué: el Panel mostraba celulares y pagos a cualquiera con el enlace.
Decisión: token por evento que solo se entrega al crearlo; se guarda en el navegador del organizador.
Descartado: cuentas con contraseña (demasiado para la demo).

## 7. "Ya no puedo ir" después de pagar, con reembolso manual
El lugar pasa a la fila y el reembolso avanza: en espera → por devolver (cuando alguien paga ese lugar) → devuelto.
Por qué manual: la API de Pey que usamos no ofrece devoluciones; el organizador devuelve por SPEI y lo marca.

## 8. Modo simulado falla cerrado (8 dic)
Antes, el modo simulado se activaba si faltaba `PEY_MOCK`, lo que en producción permitía fingir pagos.
Ahora solo se activa con `PEY_MOCK=1` o en desarrollo sin `PEY_API_KEY`. Al arrancar se registran advertencias de configuración.

## 9. ECC solo en partes, dentro del repo (8 dic)
Tomamos de Everything Claude Code (MIT) un planner, revisores y skills de verificación, auditoría y demo,
adaptados al proyecto en `.claude/`. No instalamos sus hooks ni el plugin global:
corren en cada acción, uno bloquea `npm run dev` y agregan riesgo a 4 días de la entrega.

## 10. Pruebas con `node --test`, sin dependencias
Por qué: cubrir la lógica de dinero (cascada, tardíos, idempotencia, reembolsos, llaves) sin instalar nada.
Descartado por ahora: TDD estricto con 80 % de cobertura y Playwright como dependencia del proyecto.

## 11. Llave por boleto y por lugar en la fila (8 dic)
Hallazgo de la revisión de seguridad: cualquiera podía ceder o cancelar el lugar de otra persona con solo adivinar el número.
Ahora cada boleto y cada lugar en la fila tienen una llave aleatoria que solo recibe quien se inscribe (enlace con `?t=`,
también guardada en su navegador). Sin llave, la API responde 404. Si alguien repite la inscripción con un celular ya inscrito, no recibe la llave
(conocer un celular no basta para tomar el lugar de otra persona); quien se inscribió la tiene en su enlace o en su navegador.
El enlace de pago de Pey vuelve a `/h/[id]` sin la llave, para no guardarla en Pey.
Los boletos creados antes de esta versión no tienen llave: en el sitio público hay que empezar con una base de datos limpia.

## 12. Límite de inscripciones (8 dic)
12 por minuto por IP y 60 por minuto por evento, en memoria. La IP es el último valor de `x-forwarded-for`
(el que agrega el proxy de Railway), no el primero, que lo puede inventar el cliente. Evita que un script llene el cupo o mande cobros CoDi
a celulares ajenos. El límite por IP deja inscribirse a un grupo en la misma red Wi-Fi durante la demo.

## 13. Interfaz que no se congela (8 dic)
Hallazgos de la revisión de código: el navegador dejaba de reconectar el tiempo real tras un 502, y un error pasajero
dejaba el boleto en "Cargando" para siempre. Ahora se reconecta con espera creciente, las recargas fallidas conservan
el último estado, las acciones muestran el error y los enlaces rotos dicen "no existe" con salida al inicio.

## 14. Rediseño visual "El boleto es la página" (8 dic)
Referencia Apple con la marca intacta. Se eligió entre 3 direcciones la C: el boleto (cuenta regresiva, perforación, sello)
es el objeto de cada pantalla. Sistema en `docs/diseño/MASTER.md`, textos en `docs/diseño/copy.md`.
Panel pasa a superficie clara (se opera de día); la Pantalla sigue en azul (proyector). Lo construyeron 3 subagentes por
pantalla con archivos separados; un auditor con el método impeccable revisó 45 capturas y se corrigieron sus hallazgos:
botón rojo a un tono más oscuro (texto a 4.6:1), "Inscripciones abiertas" sin rojo, bordes de campos a 3:1, objetivos
táctiles de 44 px, barra de navegación y tabla del Panel en celular. La lógica no cambió (25 pruebas y prueba de flujo).

## 15. Cuándo, dónde y detalles por separado; la alerta "!" vuelve (8 dic)
El formulario pide "Cuándo" y "Dónde" por separado (se unen en la descripción que ya usan todas las pantallas)
y "Detalles" opcionales (columna `details`, máx. 140), visibles en Inscripción, Pantalla, Panel y la lista de eventos.
Por decisión de la persona, "Inscripciones abiertas" vuelve a llevar la alerta "!" roja con onda en lugar de un punto.
El foco de los campos ya no suma el anillo rojo global: borde azul con halo periwinkle.

## 16. Firma sonora y menos texto (8 dic)
Abrir inscripciones suena como un boleto que se rasga por la perforación seguido del motivo "a-PAR-ta" que sube
(Do-Sol-Do); cerrar baja el mismo motivo y termina con el golpe del sello. Sintetizado con Web Audio, sin archivos.
Suena al crear el evento, al abrir o cerrar desde el Panel y en la Pantalla si tiene el sonido activado.
Se quitaron ayudas redundantes en formularios y se acortaron textos de Inicio, Inscripción y Panel.

## 17. Tipografía de títulos: Unbounded (8 dic)
Bricolage condensada se sentía genérica. La referencia de la persona (Monument Extended + Cy Grotesk) es de pago para uso
comercial, así que se eligió Unbounded (OFL), ancha y pesada, en altas y bajas; el texto sigue en Instrument Sans.
Se carga al 72 % con `size-adjust` para no recalcular tamaños en cada pantalla; se ajustó el sello del boleto en celulares chicos.

## 18. Portada con el logotipo grande (8 dic)
Inspiración de la persona (GAZU, sitios con la marca enorme y una figura metida en la palabra).
`LogoAparta` (en `Marca.tsx`) arma "apar" + Turnito + "ta": Turnito se para dentro de la palabra.
La portada del Inicio es ese logotipo a todo el ancho con el lema y tres botones para empezar
(Crear un evento, Ver cómo funciona, Tus eventos); "El lugar se aparta pagando" con el boleto pasa a la siguiente sección.
El mismo logotipo, en chico, reemplaza al sello en los encabezados de Panel, Pantalla, Inscripción, Boleto y Fila.

## 19. Producción en Railway y primer pago real (9 dic)
`railway.json` (build, start, una réplica, healthcheck en `/api/salud`). El primer cobro falló con
"API key does not have CoDi enabled": la llave no tenía cuenta CoDi vinculada. Registrar una cuenta propia ante Banxico
tarda 5 días hábiles, así que la llave usa la cuenta de prueba de Pey (se activa al momento; lo cobrado ahí no se devuelve,
por eso las pruebas son de $1). El primer pago real de $1 se confirmó el 9 dic a las 17:51 por `payment_link.status_updated`
(Aparta consulta el enlace por GET antes de confirmar). Falta ver en logs un `codi.pn.payment_received` directo.

## 20. Video de la demo en `video/` (9 dic)
Escenas de marca en HTML con un `draw(t)` puro, dibujadas cuadro por cuadro con Playwright y unidas con ffmpeg;
tomas de la app real grabadas con el screencast de Chrome. Todo en `video/`, con su propio `package.json`,
excluido de `tsc` y fuera del despliegue: no toca pagos, webhooks, llaves ni la base. Las tomas del ensayo son modo
simulado y lo dicen en pantalla; las reales se graban a mano con 7 min para pagar (el cobro CoDi vive al menos 360 s).

## 21. Inscribirse dos veces con el mismo celular (9 dic)
En una toma real, la persona apartó desde el lector de QR del iPhone (su propio almacenamiento) y luego volvió a
apartar desde Safari con el mismo celular. Por seguridad la API no devuelve la llave en un registro repetido, y el
boleto salía "No encontramos tu boleto". Ahora la Inscripción usa la llave guardada en ese navegador si la hay; si no,
dice que ese celular ya tiene lugar y que lo abra con su enlace. La API no cambia.
