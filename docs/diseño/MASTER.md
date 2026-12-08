# Aparta · Sistema de diseño (MASTER)

Fuente de verdad visual. Las páginas pueden tener reglas propias en `docs/diseño/pages/<pantalla>.md`, que mandan sobre este archivo.
Dirección elegida el 8 dic: **C · "El boleto es la página"**, con referencia Apple (mucho aire, un objeto protagonista,
movimiento sobrio) y la marca existente intacta.

## Idea

El boleto de turno es el objeto que explica Aparta. Cada pantalla gira alrededor de uno:
un boleto pendiente con su cuenta regresiva, uno pagado con su sello, uno libre que espera dueño.
**La perforación** (línea punteada con muescas) es el gesto de firma: separa secciones y divide cada boleto en cuerpo y talón.

## Modo de cada pantalla (impeccable)

| Pantalla | Modo | Escena física | Superficie |
|---|---|---|---|
| Inicio `/` | Persuadir | jurado u organizador en laptop | clara (hueso) + una franja azul |
| Inscripción `/e/[id]` | Persuadir → Operar | asistente en su celular, en la calle | clara |
| Boleto `/h/[id]` y Fila `/w/[id]` | Operar | asistente en su celular mientras paga | clara; el boleto es el objeto |
| Panel `/panel/[id]` | Operar | organizador en laptop, de día | clara, densa y escaneable |
| Pantalla `/pantalla/[id]` | Experiencia | proyector en estudio con poca luz | azul marino |

## Color (marca, sin cambios)

| Token Tailwind | Hex | Uso |
|---|---|---|
| `indigo` | #16336F | marca, títulos en claro, fondo de Pantalla y franjas |
| `indigo-deep` | #0F2552 | fondo profundo, texto sobre periwinkle |
| `lila` | #B1BEE2 | pendiente: boleto por pagar, punteados |
| `lila-soft` | #D6DEF2 | superficies suaves, estados de espera |
| `amarillo` | #EFEDDE | hueso: fondo claro principal |
| `papel` | #FFFDF6 | tarjetas y boletos pagados sobre hueso |
| `naranja` | #FD492A | el único acento: acción principal y "hay que actuar" |
| `nopal` | #E83A1C | sello PAGADO |
| `tinta` | #1C1C1A | texto |
| `tinta-soft` | #55554F | texto secundario (≥ 4.5:1 sobre hueso y papel) |

Reglas: rojo solo para la acción principal de la pantalla, el sello y lo que exige actuar. Sobre azul, el texto secundario
es hueso al 70 %, nunca gris. Sin degradados de texto, sin brillos de color alrededor de cajas.

## Tipografía (marca, sin cambios)

- **Unbounded** (`.cond`, OFL): títulos, números, cuenta regresiva, sello. Peso 800, tracking −0.015 em. Se carga al 72 % (`size-adjust`) para ocupar el ancho de la tipografía angosta anterior. Elegida el 8 dic en lugar de Bricolage condensada (se sentía genérica); referencia: Monument Extended + Cy Grotesk, que son de pago.
- **Instrument Sans**: todo el texto. Cuerpo 17 px (16 px mínimo en celular), interlineado 1.45, medida ≤ 70 caracteres.

| Rol | Tamaño (escritorio / celular) |
|---|---|
| Display (hero, cuenta regresiva) | 96 / 56 px; cuenta regresiva hasta 170 / 96 px |
| H1 de pantalla | 56 / 40 px |
| H2 de sección | 36 / 28 px |
| Título de tarjeta | 22 / 20 px, Instrument Sans 600 |
| Cuerpo | 17 px |
| Secundario | 15 px, `tinta-soft` |
| Etiqueta pequeña | 13 px, nunca en mayúsculas sostenidas |

Números siempre con `tabular-nums`.

## Espacio, forma y profundidad

- Rejilla de 8 px. Grupos internos 8–16 px; entre secciones 96–128 px en escritorio, 64 px en celular. Más aire arriba de un título que abajo.
- Contenedor `max-w-6xl` (1152 px) con márgenes de 24 px en celular y 64–96 px en escritorio. Mismo borde izquierdo y derecho.
- Radios: boletos 28 px, tarjetas 20 px, campos 16 px, controles pequeños en píldora.
- Profundidad con **una** sombra suave y desplazada (`shadow-boleto`, `shadow-tarjeta`); nunca borde + sombra a la vez; nunca sombra dura desplazada.
- Objetivos táctiles ≥ 44 × 44 px.

## Componentes base (en `globals.css` y `src/components`)

- `.btn` + `.btn--primary` (rojo, sombra suave), `.btn--dark` (azul), `.btn--quiet`, `.btn--outline`, `.btn--ghost`.
- `.ticket`, `.ticket-v` (boletos con muescas), `.perf` (perforación), `.sello`, `.drain` (barra de tiempo), `.field`.
- `EstadoBadge`: sólido = pagado, punteado = pagando, rojo = actuar.
- Iconos de `Iconos.tsx` (trazo 2 px redondeado). Turnito con su ánimo según el paso.
- Logotipo `LogoAparta`: "apar" + Turnito + "ta". Grande en la portada del Inicio; chico en todos los encabezados.

## Movimiento

- Un momento con autor por pantalla, no efectos sueltos:
  Inicio = el boleto del hero cuenta hacia atrás y se sella al llegar el pago simulado;
  Boleto = el sello cae al confirmarse; Pantalla = el lugar que pasa de la fila con su cobro.
- Microinteracciones 150–250 ms con salida exponencial; botones suben 1 px al pasar y bajan al presionar.
- La cascada de boletos de fondo solo en Pantalla. `prefers-reduced-motion`: sin desplazamientos, cambios de estado instantáneos pero visibles.

## Escritura

Español de México, segunda persona, verbos que nombran la acción ("Aparta por $150", "Ceder mi lugar").
Sin etiquetas sobre los títulos, sin numeración decorativa (01/02) salvo pasos reales, sin "·" para unir datos sueltos
cuando una frase corta funciona. Los errores dicen qué pasó y qué hacer. No inventar cifras: los números del Inicio son
de la demo y se dicen como tales.

## Prohibido (impeccable + marca)

Rejillas de tarjetas iguales como estructura, la plantilla "número grande + etiqueta + acento" como hero, kicker o eyebrow
sobre títulos, texto con degradado, vidrio como decoración, barra lateral de color en cajas, sombras duras, emojis o
glifos como iconos, monoespaciada como disfraz técnico, fotos de archivo genéricas.

## Lista de entrega

Contraste ≥ 4.5:1 (≥ 3:1 en texto grande) · foco visible · estados: hover, deshabilitado, cargando, error, vacío ·
sin desbordes a 390, 768, 1024 y 1440 px · sin scroll horizontal · `prefers-reduced-motion` · selección, cursor y
barras de desplazamiento con la paleta.
