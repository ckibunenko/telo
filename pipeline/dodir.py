"""Dodir ruke i tela: ruka koja visi naleže na bok i butinu umesto da prođe kroz njih.

Oko trupa i noge računa se polje dubine. Gde bi ruka ušla u telo, njen pojas uz telo se sabije ka spolja,
isto za sve slojeve, pa mišići, tetive i kosti ruke ostaju u svom redu.
"""
import numpy as np
from scipy import ndimage as nd

import masa
from hercules import smooth

KOSTI = ("ramena_kost", "lakatna_kost", "zbica", "kosti_dorucja", "kosti_doslanice", "clanci_prstiju_sake",
         "medjukostana_opna", "vezica_rucja")
PAZUH = (1.27, 1.21)  # iznad pazuha ruka i trup su srasli; tu se ništa ne pomera


def ruka(it):
    return it["region"] in ("nadlaktica", "podlaktica", "šaka") or it["id"] in KOSTI


def razdvoji(items, strana, averager, pojas=0.009, razmak=0.0015):
    """Menja it["poz"][strana] delova ruke. Vraća dubinu prodora po delu ruke pre (m; negativno = razmak) i najveću posle."""
    s = np.array([-1.0 if strana == "D" else 1.0, 1, 1])  # sredina tela u prostoru te strane
    P = []
    for it in items:
        if it["kind"] == "marble" or ruka(it) or it["region"] in ("rame", "glava", "grlo"):
            continue
        V = it["poz"].get(strana)
        V = it["poz"]["M"] * s if V is None and "M" in it["poz"] else V
        if V is not None:
            q = masa.uzorak(V, it["T"], masa.KORAK)
            P.append(q[(q[:, 2] < PAZUH[0] + 0.03) & (q[:, 2] > 0.45) & (q[:, 0] > 0.02)])
    f, lo = masa.omotac(np.concatenate(P), 0.012)
    ruke = [it for it in items if ruka(it) and strana in it["poz"]]
    # najveći prodor u okolini svake tačke
    prodor = np.zeros(f.shape, np.float32)
    deo = lambda it: "šaka" if it["region"] == "šaka" or it["id"] in KOSTI[3:6] + KOSTI[7:] else "nadlaktica" if it["region"] == "nadlaktica" or it["id"] == KOSTI[0] else "podlaktica"
    mera = {}
    for it in ruke:
        V = it["poz"][strana]
        w = smooth(*PAZUH, V[:, 2]) > 0.5
        if w.any():
            mera[deo(it)] = max(mera.get(deo(it), -1.0), float(masa.citaj(f, lo, V[w]).max()))
        if it["kind"] == "marble":  # vajana šaka samo prati ruku
            continue
        k = np.clip(((V - lo) / masa.KORAK).round().astype(int), 0, np.array(f.shape) - 1)
        np.maximum.at(prodor, tuple(k.T), np.clip(masa.citaj(f, lo, V) + razmak, 0, None) * smooth(*PAZUH, V[:, 2]))
    pre = float(prodor.max())
    if pre <= 0:
        return mera, 0.0
    prodor = nd.gaussian_filter(nd.maximum_filter(prodor, size=25), 4.0) * 1.12
    posle = 0.0
    for it in ruke:
        V = it["poz"][strana]
        d = masa.citaj(f, lo, V) + razmak
        D = masa.citaj(prodor, lo, V)
        e = 1.5 * masa.KORAK
        g = np.stack([masa.citaj(f, lo, V + q) - masa.citaj(f, lo, V - q) for q in np.eye(3) * e], 1)
        n = -g / np.maximum(np.linalg.norm(g, axis=1), 1e-9)[:, None]
        a = np.clip(d + pojas, 0, None) * D / (pojas + D + 1e-9) * smooth(*PAZUH, V[:, 2])
        Dp = n * a[:, None]
        M = averager(it["T"], len(V))
        for _ in range(3):
            Dp = 0.5 * Dp + 0.5 * (M @ Dp)
        it["poz"][strana] = V + Dp
        w = smooth(*PAZUH, V[:, 2]) > 0.5
        if w.any():
            posle = max(posle, float((masa.citaj(f, lo, it["poz"][strana][w]) + razmak).max()))
    return mera, posle
