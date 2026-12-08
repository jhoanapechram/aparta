---
name: demo-video
description: Graba con Playwright un video pulido de la demo de Aparta (organizador, pantalla, asistente, cascada y pago) para la entrega del hackathon, con cursor visible, ritmo legible y subtítulos cortos en español.
---

# Video de la demo de Aparta

Adaptado de `skills/ui-demo` de Everything Claude Code (MIT). Tres fases: **descubrir → ensayar → grabar.**
Graba contra el sitio desplegado. Si se graba en modo simulado, el video debe decirlo en un subtítulo
("Simulación: en producción el pago llega por CoDi") para no presentar como real algo que no lo es.

## Historia (2–3 minutos)

1. **Problema** (Inicio): estudios con cupo pierden lugares por gente que aparta y no llega.
2. **Organizador** crea "Pilates Reformer" con plantilla y abre inscripciones; abre la Pantalla.
3. **Asistente** (vista de celular 390×844) se inscribe; le llega el cobro CoDi; paga → la Pantalla sella PAGADO.
4. **Cascada**: alguien no paga a tiempo → su lugar pasa solo al siguiente de la fila, que recibe su cobro.
5. **Ceder lugar pagado** → reembolso en el Panel; descarga del CSV.
6. **Cierre**: KPIs (recuperado por la fila, confirmación promedio) y el lema "Pagas y es tuyo. Si no, pasa al siguiente."

## Fase 1: descubrir

Antes de escribir el guion, recorre cada página y lista los selectores reales (`getByRole` con el texto exacto de botones:
"Abrir inscripciones", "Ir al panel", "Apartar por $1", "Ya no puedo ir", "Pagos (CSV)", etc.).
No supongas textos: léelos de la página.

## Fase 2: ensayar

Corre el guion sin grabar y con `headless`. Cada paso registra `OK` o la falla. No avances a grabar hasta que todo pase.

## Fase 3: grabar

- `browser.newContext({ viewport: {width: 1440, height: 900}, recordVideo: {dir, size: {width: 1440, height: 900}} })`
  y un segundo contexto 390×844 para el celular.
- Cursor visible inyectado después de cada navegación; mueve el mouse en pasos (`mouse.move(x, y, {steps: 20})`).
- Escritura con `type(text, {delay: 35})`.
- Pausas: 3 s tras navegar, 2 s tras cada clic, 3 s en el resultado final.
- Subtítulos cortos (menos de 60 caracteres), en español, en la parte inferior, sin tapar el contenido.
- Sin `catch` silenciosos: si un selector falla, el script se detiene con el mensaje.

Convierte y une los clips con ffmpeg:

```bash
ffmpeg -y -i clip.webm -c:v libx264 -preset veryfast -crf 22 -pix_fmt yuv420p clip.mp4
```

Entrega el MP4 a la persona con `SendUserFile` y dile qué partes conviene narrar con su voz.
