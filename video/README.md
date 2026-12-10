# Video de la demo

Escenas y scripts del video de Aparta para la entrega del hackatón. Todo vive aquí, separado de la app:
tiene su propio `package.json`, no lo revisa `tsc` (excluido en `tsconfig.json`) y no se despliega en Railway.
El guion de narración, la guía de grabación y el checklist están en el doc del equipo.

## Qué hay

| Archivo | Para qué |
| --- | --- |
| `escenas/01-caos.html` | El antes: seis lugares, un chat, tres lugares vacíos (20 s) |
| `escenas/02-aparta.html` | Lo mismo con Aparta: el lugar pasa solo a la fila (12 s) |
| `escenas/05-detras.html` | El camino de un pago: webhook firmado, una sola vez, SQLite, SSE, pago tardío (40 s) |
| `escenas/06-cierre.html` | Marca y lema (10 s) |
| `escenas/comun.css`, `comun.js` | Tokens de la marca, Turnito en SVG y el reloj de cada escena |
| `scripts/render-escena.mjs` | Dibuja una escena cuadro por cuadro a MP4 1920×1080, 30 fps |
| `scripts/grabar-ensayo.mjs` | Graba la app real en modo simulado (tomas A a E) |
| `scripts/compone.mjs` | Pone las tomas sobre placas con la marca (04 y 05b en 4K), mueve la cámara y une todo con transiciones |
| `scripts/camara.py` | Cámara virtual: acerca y recorre un video según puntos clave (`camara` en `tiempos.json`) |
| `scripts/reiniciar-ensayo.sh` | Levanta la app en modo simulado con una base limpia en :3100 |

Cada escena HTML se puede abrir en el navegador y se reproduce sola; con `?t=12.5` se queda en ese segundo.
`draw(t)` es puro: el mismo segundo dibuja siempre el mismo cuadro.

## Cómo se arma

```bash
cd video
PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm install      # usa un Chrome ya instalado: CHROME_PATH=/ruta/a/chrome
for s in 01-caos 02-aparta 05-detras 06-cierre; do node scripts/render-escena.mjs escenas/$s.html salida/$s.mp4; done
./scripts/reiniciar-ensayo.sh                        # app en modo simulado (desde la raíz del repo: npm run build antes)
node scripts/grabar-ensayo.mjs http://localhost:3100 # tomas en tomas/ensayo/
node scripts/compone.mjs ensayo                      # salida/aparta-demo-ensayo.mp4
```

`tomas/ensayo/tiempos.json` guarda los segundos clave de cada toma (cuándo llega el cobro, cuándo vence Beto,
cuándo paga Caro). Si se vuelve a grabar, se revisan con unos cuadros sueltos y se ajustan.

## Honestidad

- Las tomas del ensayo son la app real en **modo simulado**: el pago se finge con `/api/dev/simulate`, que manda el
  mismo payload que Pey. Por eso cada una lleva el rótulo "Ensayo en modo simulado".
- En el ensayo el tiempo para pagar es de 20 s y la espera se acelera con aviso en pantalla. Con dinero real se usan
  7 min (el cobro CoDi de Pey vive al menos 360 s).
- El renglón de log de la escena 05 es real: el pago de $1 confirmado en producción el 9 de diciembre de 2026.
- Las tomas reales van en `tomas/real/` con su propio `tiempos.json`; `node scripts/compone.mjs real` cambia el
  rótulo a "Pagos reales con CoDi, de $1".

`salida/` y `tomas/` no se suben al repo (pesan y tienen datos de prueba).

## Audio

La narración se graba por escenas y se limpia a WAV mono de 48 kHz:

```bash
ffmpeg -i grabacion.m4a -af "highpass=f=90,afftdn=nf=-40:nr=8,equalizer=f=250:t=q:w=1.2:g=-3,equalizer=f=3000:t=q:w=1.5:g=4,equalizer=f=6500:t=q:w=1:g=-2,highshelf=f=9000:g=2,acompressor=threshold=-24dB:ratio=4:attack=5:release=100:makeup=4,alimiter=limit=0.9" -ar 48000 -ac 1 tomas/voz/voz1.wav
python3 scripts/mezcla.py mezcla-ensayo.json salida/escenas-ensayo.json salida/audio-ensayo.wav
ffmpeg -i salida/aparta-demo-ensayo.mp4 -i salida/audio-ensayo.wav -map 0:v -map 1:a -c:v copy -af "loudnorm=I=-14:TP=-1:LRA=9" -ac 2 -c:a aac -b:a 192k -shortest salida/aparta-demo-con-voz.mp4
```

`mezcla-ensayo.json` ancla cada pedazo de voz y cada efecto a una escena (segundos desde que empieza), así las transiciones no los desfasan.
También dice en qué tramos la música va completa, suave o en tensión (solo pad y reloj).
La música y los efectos se sintetizan en `mezcla.py` (originales, sin archivos de terceros); la música baja sola cuando hay voz.
