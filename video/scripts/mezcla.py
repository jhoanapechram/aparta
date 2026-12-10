"""Mezcla de audio del video: narración acomodada a cada escena, música de fondo y efectos. Estéreo, 48 kHz.

Todo se sintetiza aquí (música y efectos originales, sin archivos de terceros).
Uso:  python3 scripts/mezcla.py mezcla-ensayo.json salida/escenas-ensayo.json salida/audio.wav
- mezcla-*.json: voz y efectos, cada uno anclado a una escena ("escena" + "en" segundos desde que empieza).
- escenas-*.json: lo deja compone.mjs; dice en qué segundo empieza cada escena del corte final.
"""
import json, sys, wave
import numpy as np
from scipy.signal import fftconvolve, butter, sosfilt

SR = 48000
spec = json.load(open(sys.argv[1]))
esc = json.load(open(sys.argv[2]))
DUR = esc["duracion"]
N = int(DUR * SR)
INI = esc["inicios"]
rng = np.random.default_rng(7)
A = lambda escena, en: INI[escena] + en  # segundo absoluto


def leer(path):
    with wave.open(path) as w:
        a = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768
        return a if w.getnchannels() == 1 else a.reshape(-1, w.getnchannels()).mean(1)


def env(n, a=0.005, r=0.3):
    t = np.arange(n) / SR
    return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / r)


def tono(f, d, tipo="sine", a=0.005, r=0.4):
    n = int(d * SR); t = np.arange(n) / SR
    if tipo == "tri":
        w = 2 / np.pi * np.arcsin(np.sin(2 * np.pi * f * t))
    elif tipo == "bell":
        w = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t / 0.15) + 0.2 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t / 0.06)
    elif tipo == "pluck":
        w = np.sin(2 * np.pi * f * t) + 0.3 * np.sin(4 * np.pi * f * t) * np.exp(-t / 0.08)
    else:
        w = np.sin(2 * np.pi * f * t)
    return w * env(n, a, r)


def poner(buf, x, t, g=1.0, pan=0.0):
    """Suma x en buf (estéreo, forma (2, N)) desde el segundo t, con paneo -1..1."""
    i = int(t * SR)
    if i >= buf.shape[1] or i + len(x) <= 0: return
    if i < 0: x = x[-i:]; i = 0
    x = x[: buf.shape[1] - i]
    buf[0, i : i + len(x)] += g * x * np.sqrt((1 - pan) / 2) * 1.414
    buf[1, i : i + len(x)] += g * x * np.sqrt((1 + pan) / 2) * 1.414


def filtro(x, tipo, f, orden=2):
    return sosfilt(butter(orden, f, tipo, fs=SR, output="sos"), x, axis=-1)


def reverb(x, segundos=2.2, mezcla=0.25):
    """Reverb por convolución con una cola de ruido que decae (distinta en cada canal)."""
    n = int(segundos * SR); t = np.arange(n) / SR
    ir = np.stack([rng.standard_normal(n), rng.standard_normal(n)]) * np.exp(-t / (segundos / 6.9))
    ir = filtro(ir, "lowpass", 5000)
    ir[:, : int(0.012 * SR)] = 0  # predelay
    ir /= np.sqrt((ir ** 2).sum(axis=1, keepdims=True))
    mojado = np.stack([fftconvolve(x[c], ir[c])[: x.shape[1]] for c in range(2)])
    return x * (1 - mezcla) + mojado * mezcla * 2.2


hz = lambda m: 440 * 2 ** ((m - 69) / 12)

# ---------- Efectos ----------
def fx(nombre):
    if nombre == "pop":
        n = int(0.07 * SR); t = np.arange(n) / SR
        return np.sin(2 * np.pi * (700 + 2600 * t) * t) * env(n, 0.002, 0.025) * 0.5
    if nombre == "tick":
        n = int(0.03 * SR)
        return rng.standard_normal(n) * env(n, 0.0005, 0.004) * 0.25 + tono(2200, 0.03, r=0.01) * 0.25
    if nombre == "sello":
        n = int(0.45 * SR); t = np.arange(n) / SR
        golpe = np.sin(2 * np.pi * (150 * np.exp(-t * 18) + 52) * t) * env(n, 0.001, 0.11)
        click = filtro(rng.standard_normal(n), "bandpass", [800, 4000]) * env(n, 0.0005, 0.012) * 0.6
        return (golpe + click) * 0.9
    if nombre == "abrir":  # sonido de marca de la app: Do5, Sol5, Do6
        out = np.zeros(int(1.4 * SR))
        for k, m in enumerate([72, 79, 84]):
            i = int(k * 0.09 * SR); x = tono(hz(m), 1.2, "tri", r=0.4) * 0.35
            out[i : i + len(x)] += x[: len(out) - i]
        return out
    if nombre == "timbre":  # llega el cobro CoDi
        out = np.zeros(int(1.5 * SR))
        for d, m in [(0, 88), (0.16, 84)]:
            i = int(d * SR); x = tono(hz(m), 1.2, "bell", r=0.4) * 0.3
            out[i : i + len(x)] += x[: len(out) - i]
        return out
    if nombre == "vence":
        out = np.zeros(int(1.0 * SR))
        for d, m in [(0, 67), (0.14, 60)]:
            i = int(d * SR); x = tono(hz(m), 0.7, "tri", r=0.25) * 0.25
            out[i : i + len(x)] += x[: len(out) - i]
        return out
    if nombre == "rechazo":
        n = int(0.22 * SR); t = np.arange(n) / SR
        return filtro(np.sign(np.sin(2 * np.pi * (180 - 220 * t) * t)), "lowpass", 1800) * env(n, 0.002, 0.07) * 0.22
    if nombre in ("vuelo", "transicion"):
        d = 0.4 if nombre == "vuelo" else 0.7
        n = int(d * SR); t = np.arange(n) / SR
        ruido = rng.standard_normal(n + 2000)
        out = np.zeros(n); paso = int(0.02 * SR)
        for i in range(0, n, paso):  # un pasabanda que sube y baja
            fc = 400 + 3000 * np.sin(np.pi * i / n)
            out[i : i + paso] = filtro(ruido[i : i + paso + 400], "bandpass", [fc * 0.7, fc * 1.4])[: min(paso, n - i)]
        return out * np.sin(np.pi * t / d) ** 2 * (0.7 if nombre == "vuelo" else 0.45)
    if nombre == "subida":  # tensión antes de que el lugar pase a la fila
        d = 3.0; n = int(d * SR); t = np.arange(n) / SR
        ruido = filtro(rng.standard_normal(n), "highpass", 2500) * (t / d) ** 2 * 0.25
        sube = np.sin(2 * np.pi * (200 * t + 300 * t ** 2 / d)) * (t / d) ** 2 * 0.12
        return ruido + sube
    if nombre == "impacto":
        n = int(1.6 * SR); t = np.arange(n) / SR
        sub = np.sin(2 * np.pi * (70 * np.exp(-t * 4) + 38) * t) * env(n, 0.002, 0.45)
        golpe = filtro(rng.standard_normal(n), "lowpass", 3000) * env(n, 0.001, 0.08) * 0.5
        return (sub + golpe) * 0.8
    raise ValueError(nombre)


# ---------- Música ----------
def musica():
    """Pista animada a 116 BPM: bombo en cada tiempo, palmas, hi-hats en semicorcheas, bajo sincopado,
    acordes cortos en los contratiempos y un arpegio brillante. Las secciones siguen la historia del video."""
    bpm = spec["musica"].get("bpm", 116); beat = 60 / bpm; compas = 4 * beat
    acordes = [[48, 55, 64, 71, 74], [45, 52, 60, 67, 71], [41, 48, 57, 64, 67], [43, 50, 59, 62, 69]]  # Cmaj9 Am9 Fmaj7 G6
    sec = spec["musica"]
    tramos = lambda clave: [(A(*a), A(*b)) for a, b in sec[clave]]
    groove, suave, reloj = tramos("groove"), tramos("suave"), tramos("reloj")
    fin = A(*sec["resuelve"])
    en = lambda t, ts: any(a - 0.01 <= t < b for a, b in ts)

    pad = np.zeros((2, N)); arp = np.zeros((2, N)); bajo = np.zeros((2, N)); bat = np.zeros((2, N)); stab = np.zeros((2, N))
    def bombo(t, g=0.5):
        n = int(0.3 * SR); tt = np.arange(n) / SR
        poner(bat, np.sin(2 * np.pi * (120 * np.exp(-tt * 30) + 48) * tt) * env(n, 0.001, 0.11), t, g)
    def palma(t, g=0.22):
        n = int(0.18 * SR)
        x = filtro(rng.standard_normal(n), "bandpass", [900, 5000]) * env(n, 0.001, 0.045)
        for d in (0, 0.011, 0.022): poner(bat, x, t + d, g * (0.6 if d else 1))
    def hat(t, g):
        n = int(0.04 * SR)
        poner(bat, filtro(rng.standard_normal(n), "highpass", 7000) * env(n, 0.0008, 0.012), t, g, 0.35)

    t = 0.0; k = 0
    while t < DUR:
        ac = acordes[k % 4] if t < fin else acordes[0]
        d = compas + 0.6 if t < fin else DUR - t
        for mm in ac:
            n = int(d * SR); tt = np.arange(n) / SR; f = hz(mm)
            e = np.minimum(1, tt / 0.5) * np.minimum(1, np.maximum(0, d - tt) / 0.6)
            for lado, det in ((-0.7, 0.997), (0.7, 1.003)):
                w = np.sin(2 * np.pi * f * det * tt) + 0.35 * np.sin(2 * np.pi * 2 * f * det * tt + 1.3)
                poner(pad, w * e, t, 0.016, lado)
        if t >= fin: break
        animado = en(t, groove); ligero = en(t, suave)
        if animado or ligero:
            patron = [1, 2, 3, 4, 3, 2, 4, 3, 1, 2, 3, 4, 3, 4, 2, 3]
            for b in range(16 if animado else 8):  # semicorcheas en el groove, corcheas en lo ligero
                paso = beat / 4 if animado else beat / 2
                mm = ac[patron[b % 16]] + 12
                poner(arp, tono(hz(mm), 0.35, "pluck", r=0.11), t + b * paso, 0.04 if animado else 0.05, [-0.5, 0.5][b % 2])
        if animado:
            for b in range(4):
                bombo(t + b * beat)
                if b in (1, 3): palma(t + b * beat)
                for q in range(4):
                    hat(t + b * beat + q * beat / 4, 0.10 if q == 2 else 0.045)
                # acorde corto en el contratiempo
                for mm in ac[1:4]:
                    poner(stab, tono(hz(mm + 12), 0.25, "tri", r=0.07), t + b * beat + beat / 2, 0.05, 0.15)
            raiz = ac[0] - 12
            for b in (0, 0.75, 1.5, 2, 2.75, 3.5):  # bajo sincopado
                n = int(0.32 * SR); tt = np.arange(n) / SR
                f = hz(raiz + (12 if b in (1.5, 3.5) else 0))
                x = (np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(4 * np.pi * f * tt)) * np.minimum(1, tt / 0.005) * np.exp(-tt / 0.18)
                poner(bajo, np.tanh(1.6 * x), t + b * beat, 0.15)
        elif ligero:
            for b in range(4):
                bombo(t + b * beat, 0.28)
                hat(t + b * beat + beat / 2, 0.07)
        if en(t, reloj):
            for b in range(4):
                poner(bat, fx("tick"), t + b * beat, 0.55, 0.2)
                poner(bat, fx("tick"), t + b * beat + beat / 2, 0.25, -0.2)
        t += compas; k += 1

    m = reverb(pad + arp + stab * 0.8, 2.2, 0.28) + bajo + bat
    tt = np.arange(N) / SR
    nivel = np.ones(N)
    for a, b in reloj:
        nivel = np.where((tt >= a) & (tt < b), 0.8, nivel)
    m *= nivel
    m *= np.minimum(1, tt / 1.0) * np.clip((DUR - tt) / 3.5, 0, 1)
    return m


# ---------- Voz ----------
voz = np.zeros((2, N))
for s in spec["voz"]:
    a = leer(s["archivo"])
    seg = a[int(s["desde"] * SR) : int(s["hasta"] * SR)].copy()
    f = int(0.02 * SR); seg[:f] *= np.linspace(0, 1, f); seg[-f:] *= np.linspace(1, 0, f)
    poner(voz, seg, A(s["escena"], s["en"]))
voz = reverb(voz, 0.6, 0.06)  # un toque de sala para que la voz no suene "en seco"

efectos = np.zeros((2, N))
for e in spec["efectos"]:
    poner(efectos, fx(e["tipo"]), A(e["escena"], e["en"]), e.get("g", 1.0), e.get("pan", 0.0))
for esc_id in spec.get("transiciones", []):  # un whoosh en cada transición
    poner(efectos, fx("transicion"), INI[esc_id] - 0.35, 0.8)
efectos = reverb(efectos, 1.4, 0.2)

mus = musica()
nivel = np.convolve(np.abs(voz[0]), np.ones(int(0.25 * SR)) / int(0.25 * SR), "same")
activo = np.clip(nivel / 0.02, 0, 1)
suavizado = np.convolve(activo, np.ones(int(0.45 * SR)) / int(0.45 * SR), "same")
mus *= 1 - 0.72 * suavizado  # la música baja cuando hablas

mezcla = voz * spec["volumen_voz"] + mus * spec["musica"]["volumen"] + efectos * spec["volumen_efectos"]
mezcla /= max(1.0, np.abs(mezcla).max() / 0.95)
with wave.open(sys.argv[3], "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mezcla.T * 32767).astype(np.int16).tobytes())
print("listo", sys.argv[3], f"{DUR:.1f} s")
