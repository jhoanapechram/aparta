"""Mezcla de audio del video: narración acomodada a cada escena, música de fondo y efectos.

Todo se sintetiza aquí (música y efectos son originales, sin archivos de terceros).
Uso:  python3 scripts/mezcla.py mezcla-ensayo.json salida/audio.wav
La narración llega ya limpia en WAV mono a 48 kHz (filtros en el README).
"""
import json, sys, wave
import numpy as np

SR = 48000
spec = json.load(open(sys.argv[1]))
DUR = spec["duracion"]
N = int(DUR * SR)
rng = np.random.default_rng(7)


def leer(path):
    with wave.open(path) as w:
        a = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768
        return a if w.getnchannels() == 1 else a.reshape(-1, w.getnchannels()).mean(1)


def env(n, a=0.005, r=0.3):
    t = np.arange(n) / SR
    return np.minimum(1, t / a) * np.exp(-t / r)


def nota(f, d, tipo="sine", a=0.005, r=0.4):
    n = int(d * SR); t = np.arange(n) / SR
    if tipo == "tri":
        w = 2 / np.pi * np.arcsin(np.sin(2 * np.pi * f * t))
    elif tipo == "bell":
        w = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t / 0.15) + 0.2 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t / 0.06)
    else:
        w = np.sin(2 * np.pi * f * t)
    return w * env(n, a, r)


def poner(buf, x, t, g=1.0):
    i = int(t * SR)
    if i >= len(buf): return
    x = x[: len(buf) - i]
    buf[i : i + len(x)] += g * x


hz = lambda m: 440 * 2 ** ((m - 69) / 12)

# ---------- Efectos ----------
def fx(nombre):
    if nombre == "pop":  # mensaje que llega al chat
        n = int(0.06 * SR); t = np.arange(n) / SR
        return np.sin(2 * np.pi * (900 + 3000 * t) * t) * env(n, 0.002, 0.02) * 0.5
    if nombre == "tick":  # el pulso llega a un nodo
        n = int(0.03 * SR)
        return rng.standard_normal(n) * env(n, 0.0005, 0.004) * 0.25 + nota(2000, 0.03, r=0.01) * 0.3
    if nombre == "sello":  # golpe del sello PAGADO
        n = int(0.35 * SR); t = np.arange(n) / SR
        golpe = np.sin(2 * np.pi * (140 * np.exp(-t * 18) + 55) * t) * env(n, 0.001, 0.09)
        click = rng.standard_normal(n) * env(n, 0.0005, 0.008) * 0.4
        return (golpe + click) * 0.9
    if nombre == "abrir":  # sonido de marca: Do5, Sol5, Do6 en triangular
        out = np.zeros(int(1.2 * SR))
        for k, m in enumerate([72, 79, 84]):
            poner(out, nota(hz(m), 0.9, "tri", r=0.35), k * 0.09, 0.35)
        return out
    if nombre == "timbre":  # llega el cobro CoDi: dos campanitas
        out = np.zeros(int(1.4 * SR))
        poner(out, nota(hz(88), 1.0, "bell", r=0.35), 0, 0.3)
        poner(out, nota(hz(84), 1.2, "bell", r=0.45), 0.16, 0.3)
        return out
    if nombre == "vence":  # se acabó el tiempo
        out = np.zeros(int(0.9 * SR))
        poner(out, nota(hz(67), 0.5, "tri", r=0.2), 0, 0.25)
        poner(out, nota(hz(60), 0.7, "tri", r=0.3), 0.14, 0.25)
        return out
    if nombre == "rechazo":
        n = int(0.18 * SR); t = np.arange(n) / SR
        return np.sign(np.sin(2 * np.pi * (170 - 200 * t) * t)) * env(n, 0.002, 0.06) * 0.12
    if nombre == "vuelo":  # una persona de la fila pasa a su lugar
        n = int(0.4 * SR); t = np.arange(n) / SR
        ruido = np.convolve(rng.standard_normal(n), np.ones(30) / 30, "same")
        return ruido * np.sin(np.pi * t / 0.4) ** 2 * 0.6
    raise ValueError(nombre)


# ---------- Música: pad cálido, arpegio y pulso suave, 90 BPM ----------
def musica():
    bpm = 90; beat = 60 / bpm; compas = 4 * beat
    acordes = [[48, 55, 64, 71, 74], [45, 52, 60, 67, 71], [41, 48, 57, 64, 67], [43, 50, 59, 64, 69]]  # Cmaj9 Am9 Fmaj7 G6
    m = np.zeros(N)
    pad = np.zeros(N); arp = np.zeros(N); kick = np.zeros(N); hat = np.zeros(N)
    inicio_groove = spec["musica"]["groove_desde"]
    fin = spec["musica"]["resuelve_en"]
    t = 0.0; k = 0
    while t < DUR:
        ac = acordes[k % 4] if t < fin else acordes[0]
        dur = compas + 0.6
        for mm in ac:
            n = int(dur * SR); tt = np.arange(n) / SR
            f = hz(mm)
            w = (np.sin(2 * np.pi * f * tt) + 0.5 * np.sin(2 * np.pi * f * 1.003 * tt) + 0.25 * np.sin(2 * np.pi * 2 * f * tt))
            e = np.minimum(1, tt / 0.6) * np.minimum(1, (dur - tt) / 0.6)
            poner(pad, w * e, t, 0.035)
        if t >= inicio_groove - 0.01 and t < fin:
            for b in range(8):  # arpegio en octavos
                mm = ac[[1, 2, 3, 4, 3, 2, 3, 4][b]] + 12
                poner(arp, nota(hz(mm), 0.5, "tri", r=0.18), t + b * beat / 2, 0.045)
            for b in range(4):
                n = int(0.3 * SR); tt = np.arange(n) / SR
                if b in (0, 2):
                    poner(kick, np.sin(2 * np.pi * (100 * np.exp(-tt * 25) + 45) * tt) * env(n, 0.002, 0.12), t + b * beat, 0.35)
                h = np.diff(rng.standard_normal(int(0.05 * SR)), prepend=0) * env(int(0.05 * SR), 0.001, 0.012)
                poner(hat, h, t + b * beat + beat / 2, 0.05)
        elif t < inicio_groove:  # antes de Aparta: solo un reloj que marca el tiempo
            for b in range(4):
                poner(hat, fx("tick"), t + b * beat, 0.5)
        t += compas; k += 1
    m = pad + arp + kick + hat
    # Entrada y salida suaves
    tt = np.arange(N) / SR
    m *= np.minimum(1, tt / 1.5) * np.clip((DUR - tt) / 4, 0, 1)
    return m


voz = np.zeros(N)
for s in spec["voz"]:
    a = leer(s["archivo"])
    seg = a[int(s["desde"] * SR) : int(s["hasta"] * SR)].copy()
    f = int(0.02 * SR); seg[:f] *= np.linspace(0, 1, f); seg[-f:] *= np.linspace(1, 0, f)
    poner(voz, seg, s["en"])

efectos = np.zeros(N)
for e in spec["efectos"]:
    poner(efectos, fx(e["tipo"]), e["en"], e.get("g", 1.0))

mus = musica()
# La música baja cuando hablas (sidechain con envolvente suave).
nivel = np.abs(voz)
ventana = int(0.25 * SR)
nivel = np.convolve(nivel, np.ones(ventana) / ventana, "same")
activo = np.clip(nivel / 0.02, 0, 1)
suave = np.convolve(activo, np.ones(int(0.4 * SR)) / int(0.4 * SR), "same")
mus *= 1 - 0.75 * suave

mezcla = voz * 1.6 + mus * spec["musica"]["volumen"] + efectos * spec["volumen_efectos"]
mezcla /= max(1.0, np.abs(mezcla).max() / 0.95)
with wave.open(sys.argv[2], "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mezcla * 32767).astype(np.int16).tobytes())
print("listo", sys.argv[2], f"{DUR:.1f} s")
