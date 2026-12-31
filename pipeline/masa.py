"""Punoća tela: mišići naležu jedan na drugi umesto da vise kao zasebni komadi.

Oko površinskih mišića računa se zatvoren omotač, kao napeta fascija: telo se proširi za r pa skupi
za r, čime se zatvore žljebovi uži od 2r. Svaki površinski mišić se zatim puni ka tom omotaču.
"""
import numpy as np
from scipy import ndimage as nd

from hercules import smooth

KORAK = 0.003
#        r        udeo   najviše
PUNI = dict(trup=(0.026, 0.78, 0.020), rame=(0.020, 0.78, 0.015), ruka=(0.015, 0.75, 0.011), noga=(0.020, 0.74, 0.016))
RUKA = ("nadlaktica", "podlaktica")
NOGA = ("butina", "potkolenica", "kuk")
TRUP = ("grudi", "leđa", "trbuh", "vrat")


def zona(it):
    r, (x, _, z) = it["region"], it["V"].mean(0)
    if r in ("glava", "grlo", "karlica"):
        return None
    if r in RUKA or r == "šaka":
        return "ruka"
    if r in NOGA or r == "stopalo":
        return "noga"
    if r in TRUP or r == "rame":
        return "rame" if r == "rame" else "trup"
    if x > 0.17 and z > 0.60:  # kosti i veze po mestu
        return "ruka" if z < 1.34 else "rame"
    return "noga" if z < 0.93 else "trup" if z < 1.50 else None


def uzorak(V, T, h):
    """Tačke po površini, gušće od h."""
    a, b, c = V[T[:, 0]], V[T[:, 1]], V[T[:, 2]]
    L = np.max([np.linalg.norm(a - b, axis=1), np.linalg.norm(b - c, axis=1), np.linalg.norm(c - a, axis=1)], axis=0)
    out = [V]
    for n in (2, 3, 5, 9, 16):
        lo = {2: 1, 3: 2, 5: 3, 9: 5, 16: 9}[n]
        m = (L > lo * h) & (L <= n * h) if n < 16 else L > lo * h
        if m.any():
            for i in range(n + 1):
                for j in range(n + 1 - i):
                    u, v = i / n, j / n
                    out.append(a[m] * (1 - u - v) + b[m] * u + c[m] * v)
    return np.concatenate(out)


def prsti(items, id_kosti="clanci_prstiju_sake", s=1.36, zona=lambda V: (V[:, 0] > 0.20) & (V[:, 2] < 0.86) & (V[:, 2] > 0.60)):
    """Snažne šake i stopala: članci prstiju i tetive na njima zadebljaju oko ose svakog članka."""
    A, B, prvi = [], [], []
    sredina = np.concatenate([i["V"] for i in items if i["id"] in ("kosti_doslanice", "kosti_donozja") and zona(i["V"]).any()]).mean(0)
    for it in items:
        if it["id"] == id_kosti:
            V = it["V"]
            c = V.mean(0)
            d = np.linalg.svd(V - c, full_matrices=False)[2][0]
            d = -d if d @ (c - sredina) < 0 else d  # od korena ka vrhu
            t = (V - c) @ d
            A.append(c + d * t.min()), B.append(c + d * t.max()), prvi.append(it["name"].startswith("Proximal"))
    A, B, prvi = np.array(A), np.array(B), np.array(prvi)
    ax = B - A
    for it in items:
        V = it["V"]
        m = zona(V)
        if not m.any() or it["region"] in ("butina", "kuk"):
            continue
        P = V[m]
        t = ((P[:, None] - A) * ax).sum(2) / (ax**2).sum(1)
        foot = A + np.clip(t, 0, 1)[..., None] * ax
        r = np.linalg.norm(P[:, None] - foot, axis=2)
        k = r.argmin(1)
        q = np.arange(len(P))
        u = np.where(prvi[k], smooth(-0.15, 0.45, t[q, k]), 1.0) * smooth(0.016, 0.010, r[q, k])
        W = V.copy()
        W[m] = P + (P - foot[q, k]) * ((s - 1) * u)[:, None]
        it["V"] = W


def omotac(P, r):
    """Polje dubine ispod zatvorenog omotača (m); pozitivno = ispod površine."""
    lo = P.min(0) - r - 5 * KORAK
    n = np.ceil((P.max(0) + r + 5 * KORAK - lo) / KORAK).astype(int)
    prazno = np.ones(n, bool)
    prazno[tuple(((P - lo) / KORAK).round().astype(int).T)] = False
    sire = nd.distance_transform_edt(prazno, sampling=KORAK).astype(np.float32) <= r
    sire = nd.binary_fill_holes(sire)
    f = nd.distance_transform_edt(sire, sampling=KORAK).astype(np.float32) - r
    return nd.gaussian_filter(f, 1.6), lo


def citaj(f, lo, V, red=1):
    return nd.map_coordinates(f, ((V - lo) / KORAK).T, order=red, mode="nearest")


def napuni(items, averager, vnormals, pool=None):
    zone = {id(i): zona(i) for i in items}
    clan = dict(trup=("trup", "rame", "noga"), rame=("trup", "rame", "ruka"), ruka=("ruka", "rame"), noga=("noga", "trup"))
    poslovi = []
    for z in PUNI:
        P = np.concatenate([uzorak(i["V"], i["T"], KORAK) for i in items if zone[id(i)] in clan[z]])
        P = np.concatenate([P, P[P[:, 0] < 0.08] * [-1, 1, 1]]) if z != "ruka" else P
        poslovi.append((P, PUNI[z][0]))
    polja = dict(zip(PUNI, pool.starmap(omotac, poslovi) if pool else [omotac(*p) for p in poslovi]))
    for it in items:
        z = zone[id(it)]
        # u bočnom vratu i iznad pete spolja se vide i dublji slojevi
        vrat = it["layer"] == 2 and it["region"] in ("vrat", "leđa") and it["V"][:, 2].max() > 1.44
        peta = it["layer"] in (2, 3) and it["region"] == "potkolenica" and it["id"] != "plantaris"
        if z is None or (it["layer"] != 1 and not vrat and not peta) or it["kind"] not in ("muscle", "sheath", "white"):
            continue
        f, lo = polja[z]
        _, udeo, najvise = PUNI[z]
        V, e = it["V"], 1.5 * KORAK
        g = np.stack([citaj(f, lo, V + d) - citaj(f, lo, V - d) for d in np.eye(3) * e], 1)
        n = -g / np.maximum(np.linalg.norm(g, axis=1), 1e-9)[:, None]
        spolja = smooth(-0.35, 0.45, (vnormals(V, it["T"]) * n).sum(1))
        h = udeo * np.clip(citaj(f, lo, V) - (0.004 if vrat or peta else 0), 0, najvise) * spolja
        if it["id"] == "iliotibijalni_trakt":  # tanka traka mora da ostane iznad mišića koje pokriva
            h += 0.0022 * spolja
        if it["id"] in ("serratus", "subclavius"):  # vrh ispod ključne kosti ostaje duboko
            h *= smooth(1.36, 1.31, V[:, 2])
        if vrat:
            h *= smooth(1.40, 1.44, V[:, 2])
        if peta:
            h *= smooth(0.221, 0.144, V[:, 2]) * smooth(0.03, 0.05, V[:, 1])
        D = n * h[:, None]
        D[:, 0] *= np.where(it["side"] == "M", 0.0, smooth(0.0, 0.012, V[:, 0]))
        M = averager(it["T"], len(V))
        for _ in range(4):
            D = 0.4 * D + 0.6 * (M @ D)
        it["V"] = V + D
        it["N"] = vnormals(it["V"], it["T"])
