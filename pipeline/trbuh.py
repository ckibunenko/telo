"""Prednji trbušni zid: ovojnica pravog trbušnog mišića, bela linija i pupak.

Površina se uzima iz izvora (samo oblik zida, bez sitnih useka), a mreža je pravilna: X ide od bele
linije do spoljne ivice mišića, z od preponske kosti do grudi. Pločice se dodaju tek na popunjeno telo,
jer bi ih popunjavanje izravnalo. Leva i desna strana imaju preseke na malo različitoj visini.
"""
import numpy as np
from scipy import ndimage as nd

import common as c
from hercules import smooth

DNO, VRH = 0.853, 1.262
PUPAK = 1.018
# spoljna ivica mišića: široka uz rebra, od pupka naniže se sužava ka preponskoj kosti
IVICA = np.array([(0.845, 0.020), (0.870, 0.029), (0.890, 0.036), (0.915, 0.0445), (0.945, 0.0525), (0.985, 0.0595),
                  (1.030, 0.064), (1.090, 0.0695), (1.150, 0.076), (1.200, 0.080), (1.270, 0.082)])
# preseci (visina uz belu liniju, visina uz spoljnu ivicu), odozgo naniže; poslednji je jedva vidljiv
PRESECI = np.array([(1.226, 1.243), (1.150, 1.159), (1.090, 1.095), (1.030, 1.028), (0.853, 0.846)])
MISIC = np.array([(0.850, 0.024), (0.890, 0.046), (0.920, 0.059), (0.950, 0.069), (0.980, 0.073), (1.070, 0.074),
                  (1.110, 0.079), (1.150, 0.082), (1.270, 0.082)])  # ivica samog mišića u izvoru
VISINA = (0.0088, 0.0108, 0.0106, 0.0070)  # koliko je koja pločica ispupčena
ZLEB = 0.0026
POMAK = dict(L=0.0018, D=-0.0020)  # desna i leva strana nikad nisu iste


def _glatko(z, tab):
    zz = np.linspace(tab[0, 0], tab[-1, 0], 240)
    f = nd.gaussian_filter1d(np.interp(zz, *tab.T), 7, mode="nearest")
    return np.interp(z, zz, f)


def ivica(z):
    """Spoljna ivica ovojnice na visini z."""
    return _glatko(z, IVICA)


def linija(z):
    """Polovina širine bele linije: iznad pupka uzana traka, ispod njega tanka crta."""
    return (0.0009 + 0.0006 * smooth(0.985, 1.120, z)) * smooth(1.264, 1.200, z) ** 0.5 * (1 - 0.6 * np.exp(-(((z - PUPAK) / 0.014) ** 2)))


def zid(V, T, korak=0.0025):
    """Prednja površina trbuha kao glatko polje dubine y(x, z)."""
    gx, gz = np.arange(0.0, 0.1051, korak), np.arange(0.84, 1.2801, korak)
    X, Z = np.meshgrid(gx, gz, indexing="ij")
    o = np.stack([np.maximum(X, 0.0095), np.full_like(X, -0.4), Z], -1).reshape(-1, 3).astype(np.float32)
    t = c.Occluder(V, T).scene.run(o, np.tile(np.array([[0, 1, 0]], np.float32), (len(o), 1)),
                                   np.full(len(o), 0.40, np.float32), query="DISTANCE")
    y = np.asarray(t, float).reshape(X.shape) - 0.4
    nema = y > -0.03
    y = y[tuple(nd.distance_transform_edt(nema, return_distances=False, return_indices=True))]
    y = np.concatenate([y[:0:-1], y])  # preko srednje ravni
    y = nd.gaussian_filter(nd.median_filter(y, 5), 5, mode="nearest")[len(gx) - 1 :]
    return lambda x, z: nd.map_coordinates(y, [np.abs(x) / korak, (z - gz[0]) / korak], order=1, mode="nearest")


def mreza(n, m):
    a = (np.arange(n - 1)[:, None] * m + np.arange(m - 1)[None]).ravel()
    return np.concatenate([np.c_[a, a + m, a + m + 1], np.c_[a, a + m + 1, a + 1]])


def _okreni(V, T):
    """Normale gledaju napred (-y)."""
    n = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]).sum(0)
    return T if n[1] < 0 else T[:, ::-1]


def ovojnica(polje, lod):
    """Redovi mreže prate preseke, pa svaka pločica ima čistu ivicu."""
    k = np.sqrt(lod)
    u = np.linspace(0, 1, int(36 * k))
    Z, X = [], []
    visine = [np.full(len(u), VRH)] + list(PRESECI)
    korak = 0.0025 / k
    for i in range(len(visine) - 1, 0, -1):
        n = max(3, int(np.ceil((np.mean(visine[i - 1]) - np.mean(visine[i])) / korak)))
        for s in np.linspace(0, 1, n + 1)[0 if i == len(visine) - 1 else 1 :]:
            z = np.full(len(u), np.mean(visine[i]))
            for _ in range(8):
                x = linija(z) - 0.0016 + (ivica(z) + 0.0035 - linija(z) + 0.0016) * u
                dole = presek(i - 1, x, z)
                gore = presek(i - 2, x, z) if i > 1 else VRH
                z = dole + (gore - dole) * s
            Z.append(z), X.append(x)
    X, Z = np.array(X).T, np.array(Z).T  # krajevi se podvlače pod belu liniju i pod kosi mišić
    Y = polje(X, Z) + 0.0045 * smooth(0.0, 0.0035, X - ivica(Z))
    V = np.stack([X, Y, Z], -1).reshape(-1, 3)
    return V, _okreni(V, mreza(*X.shape))


def bela_linija(polje, lod):
    k = np.sqrt(lod)
    u, z = np.linspace(-1, 1, 2 * int(6 * k) + 1), np.linspace(DNO + 0.002, 1.256, int(190 * k))
    U, Z = np.meshgrid(u, z, indexing="ij")
    X = U * linija(Z)
    V = np.stack([X, polje(X, Z) - 0.0003, Z], -1).reshape(-1, 3)
    return V, _okreni(V, mreza(*U.shape))


def sirina(x, z):
    """0 uz belu liniju, 1 na spoljnoj ivici."""
    w = linija(z)
    return np.clip((np.abs(x) - w) / (ivica(z) - w), 0, 1)


def presek(i, x, z):
    """Visina i-tog tetivnog preseka; po sredini pločice blago se spušta."""
    X = sirina(x, z)
    return PRESECI[i, 0] + (PRESECI[i, 1] - PRESECI[i, 0]) * X - 0.0035 * np.sin(np.pi * X)


def polozaj(x, z):
    """(X od bele linije do ivice, red pločice, s od dna do vrha pločice)."""
    g = np.stack([presek(i, x, z) for i in range(len(PRESECI))])
    red = np.clip((z < g).sum(0) - 1, 0, len(VISINA) - 1)
    q = np.arange(len(z))
    s = np.clip((z - g[red + 1, q]) / (g[red, q] - g[red + 1, q]), 0, 1)
    return sirina(x, z), red, s


def jastuk(t, p, q):
    return np.clip(1 - np.abs(2 * t - 1) ** p, 0, 1) ** q


def reljef(x, z, podvuci=True):
    """Izbočenje pločica u odnosu na ravan zid (m), sa žlebom uz belu liniju i uz spoljnu ivicu."""
    X, red, s = polozaj(x, z)
    gore = jastuk(X ** 0.92, 2.2, 0.74) * jastuk(s ** 0.96, 2.1, 0.72)
    # ispod pupka je jedno dugo polje, najpunije pri vrhu, sa tek naznačenim presekom
    dole = jastuk(X ** 0.92, 2.2, 0.78) * jastuk(s ** 1.45, 2.2, 0.70) * (1 - 0.22 * np.exp(-(((s - 0.55) / 0.055) ** 2)))
    h = np.where(red == len(VISINA) - 1, dole, gore) * np.take(VISINA, red)
    van = np.maximum(np.abs(x) - ivica(z), 0)
    # gornji kraj se podvlači pod grudni mišić; po sredini manje, da pokrije vrh grudne kosti
    grudi = podvuci * smooth(1.170, 1.222, z) * smooth(0.10, 0.50, X)
    kost = 0.0016 * podvuci * smooth(1.185, 1.215, z) * smooth(0.45, 0.10, X)
    return kost + h * (1 - 0.6 * grudi) - (ZLEB * smooth(DNO, DNO + 0.03, z) + 0.0034 * grudi) * np.exp(-((van / 0.012) ** 2)) + pupak(x, z)


def senka(x, z):
    """Senčenje oblika po temenu: useci su tamni, svaka pločica je svetlija gore nego dole."""
    X, red, s = polozaj(x, z)
    g = np.append(np.diff(-PRESECI[:, 0]), 0)[red]  # visina pločice
    d = np.minimum(s, 1 - s) * g
    jako = np.where((red == len(VISINA) - 1) & (s < 0.5), 0.0, 1.0)
    usek = 0.55 * np.exp(-((d / 0.0095) ** 2)) * jako
    bok = (0.10 + 0.30 * smooth(0.96, 1.06, z)) * np.exp(-(((1 - X) * 0.072 / 0.010) ** 2)) + 0.34 * np.exp(-((X * 0.072 / 0.0090) ** 2))
    obod = 1 - 0.85 * np.exp(-(((_oko_pupka(x, z) - 1.55) / 0.55) ** 2))  # svetao prsten oko pupka
    usek, bok = usek * obod, bok * obod
    dole = np.where(red == len(VISINA) - 1, 0.14, 0.13) * smooth(0.62, 0.05, s)
    return (1 - usek) * (1 - bok) * (1 - dole) * (1 - 0.80 * mrak(x, z))


def bledilo(x, z):
    """Gde ovojnica prelazi u belu tetivu: nisko uz kosi mišić."""
    X, _, _ = polozaj(x, z)
    return 0.60 * smooth(0.72, 1.0, X) * smooth(1.05, 0.97, z)


def _oko_pupka(x, z):
    return np.hypot(x / 0.0056, (z - PUPAK) / 0.0068)


def pupak(x, z):
    """Udubljenje sa mekim obodom; gornji nabor malo natkriva rupu."""
    r = _oko_pupka(x, z)
    return -0.0070 * np.exp(-(r ** 2.6)) + 0.0014 * np.exp(-(((r - 1.6) / 0.45) ** 2))


def mrak(x, z):
    """Tama u pupku, 0-1."""
    return np.exp(-((_oko_pupka(x, z - 0.0004) / 0.80) ** 2.4))


NAGIB = np.array([(6, 36), (13, 41), (17, 43), (24, 47)])  # nagib niti uz belu liniju i uz spoljnu ivicu, po pločicama
RAZMAK = 0.0080


def niti(x, z, T):
    """Faza niti po uglu trougla: spuštaju se ka beloj liniji u luku i prekidaju se samo u presecima."""
    s = polozaj(x, z)[2]
    r = polozaj(x[T].mean(1), z[T].mean(1))[1]
    a, b = np.radians(NAGIB[:, 0])[r][:, None], np.radians(NAGIB[:, 1])[r][:, None]
    k = (b - a) / 0.070
    visina = -np.log(np.cos(a + k * np.abs(x[T])) / np.cos(a)) / k  # integral nagiba od bele linije
    return 2 * np.pi * ((z[T] - visina) / RAZMAK + 0.37 * r[:, None]), s


def nasloni(V, T, ten, polje):
    """Prednja ivica kosog mišića leži tačno na zidu, da spoj sa ovojnicom bude čista linija.

    Izvorna mreža tu ima proreze i unutrašnju stranu koja bi virila: unutrašnja strana uz ivicu se
    izbacuje, a spoljna se spušta na zid i zagladi.
    """
    N = c.vnormals(V, T)
    dl = V[:, 0] - ivica(V[:, 2])
    d = V[:, 1] - polje(V[:, 0], V[:, 2])
    unutra = (dl < 0.016) & (N[:, 1] > 0.1) & (d > -0.0008 + 0.0017 * smooth(0.94, 0.98, V[:, 2])) & (V[:, 1] < 0)
    V, T, ten, dl, d, ny = c.compact(V, T[unutra[T].sum(1) < 2], ten, dl, d, N[:, 1])
    w = np.maximum(smooth(0.1, -0.35, ny), smooth(0.0030, 0.0010, d)) * smooth(0.026, 0.008, dl) * smooth(DNO, DNO + 0.02, V[:, 2]) * (V[:, 1] < 0)
    M = c.averager(T, len(V))
    slobodno = w * smooth(0.0, 0.0015, dl)
    for _ in range(12):
        V = V + 0.6 * slobodno[:, None] * (M @ V - V)
    V[:, 1] += w * (polje(V[:, 0], V[:, 2]) - V[:, 1])
    return V, T, ten


def oblikuj(delovi, nivo):
    """Pločice na popunjenom telu, za svaku stranu posebno; dublji slojevi ostaju ispod ovojnice."""
    for it in delovi:
        if it["id"] == "transversus_abdominis" or it["id"] == "kosi_unutrasnji":
            continue
        x, z = it["mir"].T
        napred = np.ones(len(x)) if it["kind"] == "sheath" else smooth(0.1, -0.5, it["N"][:, 1])
        if it["id"] == "rectus_abdominis" and it["kind"] == "muscle":  # sam mišić je nešto širi od ovojnice
            x = x * ivica(z) / _glatko(z, MISIC)
        if it["id"] == "bela_linija":
            it["edge"] = mrak(x, z)
            h = reljef(0 * x, z) + 0.0014 - 0.0044 * smooth(0.02, 0.6, it["edge"])  # u pupku nestaje ispod ovojnice
            it["senka"] = {"M": (1 - 0.80 * it["edge"]) * (1 - 0.45 * smooth(1.17, 1.24, z))}
        else:
            h = reljef(x, z, it["layer"] == 1)
        if it["kind"] == "sheath":
            it["senka"] = dict.fromkeys("LD", senka(x, z))
            it["edge"] = np.maximum(it["edge"], mrak(x, z))
            it["ten"] = bledilo(x, z)
        it["V"] = it["V"] + it["N"] * (nivo * napred * h)[:, None]
        if it["side"] == "L" and it["layer"] <= 2 and it["id"] != "kosi_spoljasnji":
            # pločice leve i desne strane klize naviše i naniže po zidu
            t = np.array([0, 0, 1.0]) - it["N"][:, 2:] * it["N"]
            klizi = nivo * smooth(0.90, 1.0, z) * smooth(1.25, 1.20, z)
            klizi *= 1 - smooth(0.020, 0.006, np.abs(x)) * np.exp(-(((z - PUPAK) / 0.016) ** 2))  # pupak je na sredini
            it["strane"] = {k: it["V"] + t * (p * klizi)[:, None] for k, p in POMAK.items()}
    gore = [i for i in delovi if i["layer"] == 1]
    n = np.cumsum([0] + [len(i["V"]) for i in gore])
    T = np.concatenate([i["T"] + a for i, a in zip(gore, n)])
    for k in "LD":
        povrs = c.Occluder(np.concatenate([i.get("strane", {}).get(k, i["V"]) for i in gore]), T).scene
        for it in delovi:
            if it["layer"] == 1:
                continue
            P = it.get("strane", {}).get(k, it["V"]).copy()
            o = np.c_[P[:, 0], np.full(len(P), -0.4), P[:, 2]].astype(np.float32)
            t = np.asarray(povrs.run(o, np.tile(np.array([[0, 1, 0]], np.float32), (len(o), 1)),
                                     np.full(len(o), 0.45, np.float32), query="DISTANCE"), float)
            ispod = t - 0.4 + 0.0014 * (it["layer"] - 1) - 0.010 * smooth(1.228, 1.250, it["mir"][:, 1])  # gore ga pokrivaju grudi
            P[:, 1] = np.where((t < 0.40) & (P[:, 1] < 0), np.maximum(P[:, 1], ispod), P[:, 1])
            it.setdefault("strane", {})[k] = P
    for it in delovi:
        it["N"] = c.vnormals(it["V"], it["T"])
