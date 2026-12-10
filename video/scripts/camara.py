"""Cámara virtual: acerca y recorre un video siguiendo puntos clave, y entrega 1920×1080.

Uso: python3 scripts/camara.py entrada.mp4 salida.mp4 claves.json
claves.json: {"espacio": [W, H], "claves": [[t, cx, cy, zoom], ...]}
  t en segundos de la entrada; cx, cy = centro de la vista en el espacio W×H; zoom 1 = cuadro completo (16:9).
Entre claves la cámara se mueve con una curva suave; antes de la primera y después de la última se queda quieta.
"""
import json, subprocess, sys
import numpy as np
from PIL import Image

ent, sal, cfg = sys.argv[1], sys.argv[2], json.load(open(sys.argv[3]))
W, H = cfg["espacio"]
claves = cfg["claves"]
info = subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", ent]).decode().strip().split(",")
SW, SH = int(info[0]), int(info[1])
sx, sy = SW / W, SH / H
OW, OH, FPS = 1920, 1080, 30

def suave(p):
    p = min(1, max(0, p))
    return p * p * p * (p * (6 * p - 15) + 10)  # smootherstep

def vista(t):
    if t <= claves[0][0]: return claves[0][1:]
    if t >= claves[-1][0]: return claves[-1][1:]
    for a, b in zip(claves, claves[1:]):
        if a[0] <= t <= b[0]:
            p = suave((t - a[0]) / (b[0] - a[0]))
            # El zoom se interpola en escala logarítmica para que acercar y alejar se sientan parejos.
            z = np.exp(np.log(a[3]) + (np.log(b[3]) - np.log(a[3])) * p)
            return [a[1] + (b[1] - a[1]) * p, a[2] + (b[2] - a[2]) * p, z]

dec = subprocess.Popen(["ffmpeg", "-v", "error", "-i", ent, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
tmp = sal.replace(".mp4", ".tmp.mp4")
enc = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{OW}x{OH}", "-r", str(FPS), "-i", "-",
                        "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p", tmp], stdin=subprocess.PIPE)
tam = SW * SH * 3
i = 0
while True:
    buf = dec.stdout.read(tam)
    if len(buf) < tam: break
    img = Image.frombuffer("RGB", (SW, SH), buf)
    cx, cy, z = vista(i / FPS)
    # Ventana 16:9 que cabe en el espacio a zoom 1, achicada por el zoom.
    vw = min(W, H * 16 / 9) / z
    vh = vw * 9 / 16
    x0 = min(max(cx - vw / 2, 0), W - vw); y0 = min(max(cy - vh / 2, 0), H - vh)
    caja = (x0 * sx, y0 * sy, (x0 + vw) * sx, (y0 + vh) * sy)
    enc.stdin.write(img.resize((OW, OH), Image.LANCZOS, box=caja).tobytes())
    i += 1
enc.stdin.close(); enc.wait(); dec.wait()
if enc.returncode != 0: raise SystemExit("ffmpeg falló")
import os; os.replace(tmp, sal)
print(f"{sal}: {i} cuadros")
