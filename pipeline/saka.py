"""Vajana šaka za prikaz vežbi: tetive, zglavci i mišići šake kao jedna puna površina.

U atlasu se na šaci vide odvojene kosti i tetive. Kad figura drži teg, isti ti prsti izgledaju kao kuke. Zato se
praznina između njih puni telom šake (koža iz izvora, uvučena nekoliko milimetara), a tetive i kosti ostaju kao reljef
na njoj. Na ručju ispuna nestaje, pa se tetive podlaktice nastavljaju bez granice.
"""
import numpy as np
from scipy import ndimage as nd
from scipy.spatial import cKDTree

import common as c
from hercules import smooth
from masa import uzorak

DELOVI = {"Anterior region of forearm", "Posterior region of forearm", "Lateral border of forearm", "Medial border of forearm",
          "Anterior region of wrist", "Posterior region of wrist", "Radial foveola", "Palm", "Palmar surfaces of digits of hand",
          "Dorsal surfaces of digits of hand", "Dorsum of hand", "Nail plate", "Perionyx"}
KORAK = 0.0008
BEZ = ("vezica_rucja", "medjukostana_opna")
VRH = 0.898  # dokle uz podlakticu (izvorni položaj)


def _spolja(meta, Z):
    """Oblasti kože su u izvoru tanke ljuske: prva polovina temena je spoljna površina."""
    Vs, Ts, n = [], [], 0
    for x in meta:
        if x["name"].endswith(".l") and x["name"][:-2] in DELOVI:
            V, T = Z[f"v{x['i']}"].astype(float), Z[f"t{x['i']}"].astype(np.int64)
            h = len(V) // 2
            Vs.append(V[:h])
            Ts.append(T[(T < h).all(1)] + n)
            n += h
    V, T = np.concatenate(Vs), np.concatenate(Ts)
    return V, T[(V[T][:, :, 2] < VRH + 0.03).all(1)]


def _polje(P, lo, n):
    """Rastojanje svake ćelije do najbliže tačke."""
    prazno = np.ones(n, bool)
    k = ((P - lo) / KORAK).round().astype(int)
    k = k[((k >= 0) & (k < n)).all(1)]
    prazno[tuple(k.T)] = False
    return nd.distance_transform_edt(prazno, sampling=KORAK).astype(np.float32)


def _povrsina(f, lo):
    """Površina f = 0 (unutra pozitivno): po jedno teme u svakoj ćeliji kroz koju prolazi."""
    s = f > 0
    zbir, broj = np.zeros(tuple(np.array(f.shape) - 1) + (3,), np.float32), np.zeros(np.array(f.shape) - 1, np.int16)
    ivice = []
    for o in range(3):
        a = np.argwhere(np.diff(s, axis=o))
        b = a.copy()
        b[:, o] += 1
        fa, fb = f[tuple(a.T)], f[tuple(b.T)]
        p = a.astype(np.float32)
        p[:, o] += fa / (fa - fb)
        q, r = (o + 1) % 3, (o + 2) % 3
        uz = []
        for i, j in ((0, 0), (1, 0), (1, 1), (0, 1)):
            k = a.copy()
            k[:, q] -= i
            k[:, r] -= j
            ok = ((k >= 0) & (k < broj.shape)).all(1)
            np.add.at(zbir, tuple(k[ok].T), p[ok])
            np.add.at(broj, tuple(k[ok].T), 1)
            uz.append(np.where(ok[:, None], k, -1))
        ivice.append((np.stack(uz, 1), fa > 0))
    ima = broj > 0
    red = np.full(broj.shape, -1)
    red[ima] = np.arange(ima.sum())
    V = zbir[ima] / broj[ima][:, None] * KORAK + lo
    T = []
    for uz, napred in ivice:
        ok = (uz >= 0).all((1, 2))
        k = red[tuple(np.moveaxis(uz[ok], 2, 0))]
        k = np.where(napred[ok][:, None], k, k[:, ::-1])
        T += [k[:, [0, 1, 2]], k[:, [0, 2, 3]]]
    return V.astype(float), np.concatenate(T)


def mreza(meta, Z, items, trouglova, oblik):
    """Šaka u izvornom položaju. `oblik` prevodi izvorna temena u građu figure, `items` su već u njoj."""
    V, T = _spolja(meta, Z)
    P = uzorak(oblik(V), T, KORAK * 0.8)
    lo = P.min(0) - 0.008
    n = np.ceil((P.max(0) + 0.008 - lo) / KORAK).astype(int)
    r = 0.0020
    spolja = _polje(P, lo, n) > r  # zatvori pukotine između oblasti i oko noktiju
    for k in range(n[2]):
        z = lo[2] + k * KORAK
        if z > 0.84:  # podlaktica je gore otvorena, pa se puni presek po presek
            spolja[:, :, k] = ~nd.binary_fill_holes(~spolja[:, :, k])
    lab, _ = nd.label(spolja)
    unutra = lab != lab[0, 0, 0]
    f = (nd.distance_transform_edt(unutra, sampling=KORAK) - r - nd.distance_transform_edt(~unutra, sampling=KORAK)).astype(np.float32)
    # koliko je ispuna ispod kože: na prstima malo, na nadlanici i ručju više, da tetive ostanu reljef
    z = lo[2] + np.arange(n[2]) * KORAK
    y = lo[1] + np.arange(n[1]) * KORAK
    sredina = np.array([np.median(np.argwhere(f[:, :, k].max(0) > 0)) if (f[:, :, k] > 0).any() else n[1] / 2 for k in range(n[2])])
    nad = smooth(-0.004, 0.006, y[:, None] - (lo[1] + nd.gaussian_filter1d(sredina, 8) * KORAK)[None, :])  # 1 na nadlanici
    dlan = smooth(0.770, 0.800, z)
    dubina = 0.0020 + dlan * (0.0010 + 0.0032 * nad) + 0.0015 * smooth(0.835, 0.865, z) + 0.020 * smooth(0.866, 0.896, z)
    koza = f - (0.0002 - 0.02 * smooth(0.835, 0.865, z))[None, None].astype(np.float32)  # na prstima reljef ne izlazi iz kože
    f = f - dubina[None].astype(np.float32)
    A = []
    for i in items:
        if i["side"] == "L" and i["kind"] != "marble" and i["region"] in ("skelet", "podlaktica", "šaka", "vezivo") and i["id"] not in BEZ:
            m = (i["V"][i["T"]][:, :, 2] < VRH + 0.02).all(1) & (i["V"][i["T"]][:, :, 0] > 0.17).all(1) & (i["V"][i["T"]][:, :, 2] > 0.55).all(1)
            if m.any():
                A.append(uzorak(*c.compact(i["V"], i["T"][m]), KORAK * 0.8))
    # tetive i kosti su u izvoru prazne iznutra: popuni ih presek po presek
    d = _polje(np.concatenate(A), lo, n)
    ljuska = d < 0.0009
    puno = np.stack([nd.binary_fill_holes(ljuska[:, :, k]) for k in range(n[2])], 2)
    jezgro = puno & ~ljuska
    g = (nd.distance_transform_edt(puno, sampling=KORAK) - nd.distance_transform_edt(~jezgro, sampling=KORAK)).astype(np.float32) / 2
    g = np.maximum(g + 0.0003, (0.0007 - 0.0005 * smooth(0.875, 0.890, z))[None, None].astype(np.float32) - d)
    g = np.minimum(g, koza)
    k = 0.0011  # koliko se reljef pretapa u ispunu
    h = np.clip(0.5 + 0.5 * (f - g) / k, 0, 1)
    f = g + (f - g) * h + k * h * (1 - h)
    f = nd.gaussian_filter(f, 0.8)
    V, T = c.weld(*_povrsina(f, lo), eps=1e-7)
    nc, lab = c.components(T, len(V))
    if nc > 1:
        V, T = c.compact(V, T[lab[T[:, 0]] == np.argmax(np.bincount(lab))])
    V = c.taubin(V, T, 3)
    V, T = c.compact(V, T[(V[T][:, :, 2] < VRH).all(1)])
    import fast_simplification as fs

    v, t = fs.simplify(V.astype(np.float32), T.astype(np.int32), target_count=int(trouglova), agg=3)
    V, T = c.weld(np.asarray(v, float), np.asarray(t))
    return c.taubin(V, T, 2), T


def tezine(V, T, pz, items, tez):
    """Koja kost vuče koje teme: svaki prst samo svoje, sa kratkim prelazom preko zgloba.
    `tez` kaže koje težine tetiva se nastavljaju: za osnovni stav ili za kretanje."""
    z, seg = pz.zglobovi, pz.seg
    W = np.zeros((len(V), len(seg)))
    jed = lambda a: a / np.linalg.norm(a)

    def duz(P):  # rastojanje do izlomljene linije
        d = []
        for a, b in zip(P, P[1:]):
            t = np.clip((V - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1)
            d.append(np.linalg.norm(V - a - t[:, None] * (b - a), axis=1))
        return np.min(d, 0)

    def preko(p, pre, posle, sir, pomak=0.0):  # 0 pre zgloba, 1 posle
        return smooth(-sir, sir, (V - p) @ jed(jed(pre) + jed(posle)) - pomak)

    wri = z["saka"]
    J = {k: [z[f"prst{k}{s}"] for s in range(3)] for k in range(1, 5)}
    vrh = lambda ime, m: z[ime] + jed(z[ime + "_smer"]) * m
    sredina = np.mean([J[k][0] for k in J], 0)
    dlan = jed(np.cross(J[4][0] - J[1][0], sredina - wri))
    dlan = -dlan if dlan[1] > 0 else dlan  # ka napred (-y) u izvornom položaju
    d = np.stack([duz([*J[k], vrh(f"prst{k}2", 0.024)]) for k in J], 1)
    m = np.exp(-(d - d.min(1, keepdims=True)) / 0.0016)
    m /= m.sum(1, keepdims=True)
    W[:, seg.index("saka")] = 1
    prsti = np.zeros_like(W)
    for q, k in enumerate(J):
        a, b, e = J[k]
        osnova = a - wri - (a - sredina) * 0.45
        naDlanu = smooth(-0.006, 0.010, (V - a) @ dlan)
        g0 = preko(a, osnova, b - a, 0.012, 0.010 * naDlanu)
        g1 = preko(b, b - a, e - b, 0.0085)
        g2 = preko(e, e - b, z[f"prst{k}2_smer"], 0.006)
        for s, w in enumerate((g0 * (1 - g1), g0 * g1 * (1 - g2), g0 * g1 * g2)):
            prsti[:, seg.index(f"prst{k}{s}")] += m[:, q] * w
    # palac: jastuk palca prati prvu kost doručja
    p0, p1, p2 = (z[f"palac{s}"] for s in range(3))
    dp = duz([p0, p1, p2, vrh("palac2", 0.026)])
    ost = np.min([duz([wri + (J[k][0] - wri) * 0.25 + (J[k][0] - sredina) * 0.3, *J[k]]) for k in J], 0)
    g = smooth(0.62, 0.34, dp / (dp + ost)) * preko(p0, p0 - wri, p1 - p0, 0.016, 0.004)
    h1 = preko(p1, p1 - p0, p2 - p1, 0.009)
    h2 = preko(p2, p2 - p1, z["palac2_smer"], 0.007)
    palac = np.zeros_like(W)
    for s, w in enumerate(((1 - h1), h1 * (1 - h2), h1 * h2)):
        palac[:, seg.index(f"palac{s}")] = w
    ostatak = np.clip(1 - prsti.sum(1), 0, 1)[:, None]
    W = W * ostatak + prsti
    W = W * (1 - g[:, None]) + palac * g[:, None]
    # ručje: uz šaku sve prati žbicu, a na spoju sa podlakticom isto što i tetive koje se tu nastavljaju
    tetive = [i for i in items if i["side"] == "L" and i["region"] == "podlaktica"]
    P, G = np.concatenate([i["V"] for i in tetive]), np.concatenate([i[tez] for i in tetive])
    d, k = cKDTree(P).query(V, k=6)
    d = 1 / (d + 0.0004)[..., None]
    G = (G[k] * d).sum(1) / d.sum(1)
    zb, la = G[:, seg.index("zbica")], G[:, seg.index("lakatna")]
    la = la / np.maximum(zb + la, 1e-6)
    r = preko(wri, wri - z["lakatna"], sredina - wri, 0.017, -0.004)[:, None]
    W *= r
    W[:, seg.index("zbica")] += (1 - r[:, 0]) * (1 - la)
    W[:, seg.index("lakatna")] += (1 - r[:, 0]) * la
    M = c.averager(T, len(V))
    for _ in range(3):
        W = 0.5 * W + 0.5 * (M @ W)
    spoj = smooth(wri[2] + 0.008, wri[2] + 0.030, V[:, 2])[:, None]
    W = W * (1 - spoj) + G * spoj
    W[W < 0.01] = 0
    return (W / W.sum(1, keepdims=True)).astype(np.float32)


def spoji_ton(it, items, pz):
    """Na ručju šaka preuzima senku i ivice tetiva koje se u nju nastavljaju, da se prelaz ne vidi."""
    V, z = it["V"], pz.zglobovi["saka"][2]
    tetive = [i for i in items if i["side"] == "L" and i["region"] == "podlaktica"]
    P = np.concatenate([i["V"] for i in tetive])
    N = np.concatenate([c.vnormals(i["V"], i["T"]) for i in tetive])
    d, k = cKDTree(P).query(V, k=24)
    # samo površina okrenuta na istu stranu; unutrašnje strane tetiva su u mraku
    isto = np.clip((N[k] * c.vnormals(V, it["T"])[:, None]).sum(2), 0, 1) ** 4
    svetlo = np.concatenate([i["ao_sir"] for i in tetive])
    d = (isto + 1e-4) * (svetlo[k] + 0.02) / (d + 0.0006) ** 2  # vrh tetive, ne žleb između njih
    spoj = smooth(z + 0.008, z + 0.030, V[:, 2])
    for ime, koliko in (("ao_sir", 1.0), ("edge", 0.7)):
        A = np.concatenate([i[ime] for i in tetive])
        it[ime] = it[ime] * (1 - spoj) + koliko * spoj * (A[k] * d).sum(1) / d.sum(1)


def pravac(V, T, pz):
    """Kuda teku niti: niz podlakticu, preko nadlanice ka svakom prstu i duž prsta."""
    z = pz.zglobovi
    jed = lambda a: a / np.linalg.norm(a)
    wri = z["saka"]
    gore = wri + jed(z["lakatna"] - wri) * 0.08
    lanci = [[gore, wri] + [z[f"{p}{s}"] for s in r] for p, r in [("palac", range(3))] + [(f"prst{k}", range(3)) for k in range(1, 5)]]
    lanci = [l + [l[-1] + jed(z[f"{p}2_smer"]) * 0.03] for l, p in zip(lanci, ["palac"] + [f"prst{k}" for k in range(1, 5)])]
    X, S = np.zeros_like(V), np.zeros((len(V), 1))
    for l in lanci:
        for a, b in zip(l, l[1:]):
            t = np.clip((V - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1)
            d = np.linalg.norm(V - a - t[:, None] * (b - a), axis=1)
            w = np.exp(-d / 0.0022)[:, None] + 1e-12
            X += w * jed(b - a)
            S += w
    X /= S
    M = c.averager(T, len(V))
    for _ in range(12):
        X = 0.5 * X + 0.5 * (M @ X)
    return X
