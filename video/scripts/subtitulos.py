"""Subtítulos .srt a partir de la mezcla: cada pedazo de voz con su texto, en el segundo en que suena.
Uso: python3 scripts/subtitulos.py mezcla-ensayo.json salida/escenas-ensayo.json textos-voz.json salida/aparta-demo.srt
"""
import json, re, sys, wave
import numpy as np

mz = json.load(open(sys.argv[1]))["voz"]
ini = json.load(open(sys.argv[2]))["inicios"]
textos = json.load(open(sys.argv[3]))
SR = 48000

def activo(path, d, h):
    with wave.open(path) as w:
        a = np.frombuffer(w.readframes(w.getnframes()), np.int16) / 32768
    x = np.abs(a[int(d * SR):int(h * SR)]); k = int(0.05 * SR)
    on = np.where(np.convolve(x, np.ones(k) / k, "same") > 0.01)[0]
    return (on[0] / SR, on[-1] / SR) if len(on) else (0, h - d)

def frases(t):
    out = []
    for s in re.split(r"(?<=[.?!…])\s+", t):
        while len(s) > 84:
            c = s.rfind(", ", 0, 84); c = c if c > 20 else 84
            out.append(s[:c + 1].strip()); s = s[c + 1:].strip()
        if s: out.append(s)
    return out

def ts(x):
    ms = int(round(x * 1000)); return f"{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}"

cues = []
for v, txt in zip(mz, textos):
    a, b = activo(v["archivo"], v["desde"], v["hasta"])
    t0 = ini[v["escena"]] + v["en"] + a; t1 = ini[v["escena"]] + v["en"] + b
    fs = frases(txt); tot = sum(len(f) for f in fs); t = t0
    for f in fs:
        d = (t1 - t0) * len(f) / tot; cues.append((t, t + d, f)); t += d
open(sys.argv[4], "w").write("\n".join(f"{i + 1}\n{ts(a)} --> {ts(b)}\n{t}\n" for i, (a, b, t) in enumerate(cues)))
print(len(cues), "subtítulos")
