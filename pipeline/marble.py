"""Mermerni delovi: glava (sken odlivka Herkula Farnese, javno vlasništvo), postolje i smokvin list."""
import struct

import numpy as np

import common as c
from hercules import smooth


def read_stl(path):
    b = open(path, "rb").read()
    n = struct.unpack("<I", b[80:84])[0]
    a = np.frombuffer(b, dtype=np.dtype([("n", "<3f4"), ("v", "<9f4"), ("x", "<u2")]), offset=84, count=n)
    V = a["v"].reshape(-1, 3).astype(float)
    return c.weld(V, np.arange(len(V)).reshape(-1, 3), eps=1e-4)


def rot(axis, deg):
    a = np.radians(deg)
    x, y, z = np.asarray(axis, float) / np.linalg.norm(axis)
    K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])
    return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K


# sken ima okrenutu i nagnutu glavu; prvo je ispravljamo (sredina između ušiju = 0, lice ka -y)
EAR = np.array([49.7, 31.5, 96.0])
CANON = rot([0, 0, 1], -28) @ rot([0, 1, 0], -8.5)
# zadnja granica zadržanog dela po visini: potiljačna kosa -> uho -> ivica brade
BACK = [(5.0, 45.0), (3.2, 26.0), (2.2, 9.0), (1.0, 6.0), (-6.0, 5.2), (-8.5, 0.5), (-13.0, -1.0), (-17.5, 2.5), (-21.0, 6.6),
        (-30.0, 8.4), (-47.0, 8.4)]


def head(path, tris, scale=0.00366, at=(0.0, -0.004, 1.572), yaw=9.0, pitch=-11.0, roll=3.0):
    V, T = read_stl(path)
    V = (V - EAR) @ CANON.T
    x, y, z = V.T
    zs, ys = np.array(sorted(BACK)).T
    neck = y - np.interp(z, zs, ys)
    below = (-46.0 + 0.050 * (x + 1.0) ** 2) - z
    f = np.maximum(neck, below)
    M = c.averager(T, len(V))
    for _ in range(3):
        f = 0.5 * f + 0.5 * (M @ f)
    V, T, _ = c.cut_by_scalar(V, T, f)
    V, T = c.compact(V, T)
    nc, lab = c.components(T, len(V))
    if nc > 1:
        big = np.argmax(np.bincount(lab))
        V, T = c.compact(V, T[lab[T[:, 0]] == big])
    V, T = c.simplify(V, T, tris)
    R = rot([0, 0, 1], yaw) @ rot([1, 0, 0], pitch) @ rot([0, 1, 0], roll)
    return (V + [1.0, 0, 0]) * scale @ R.T + np.array(at), T


def lathe(profile, seg=128):
    pr = np.array(profile, float)
    th = np.linspace(0, 2 * np.pi, seg, endpoint=False)
    V = np.concatenate([np.c_[r * np.cos(th), r * np.sin(th), np.full(seg, z)] for r, z in pr])
    T = []
    for k in range(len(pr) - 1):
        for i in range(seg):
            j = (i + 1) % seg
            p, q, r, s = k * seg + i, k * seg + j, (k + 1) * seg + i, (k + 1) * seg + j
            T += [(p, q, s), (p, s, r)]
    return V, np.array(T)


def plinth(top=0.004, R=0.39, H=0.080):
    """Okruglo postolje sa klasičnim profilom."""
    prof = [(0.0005, 0)]
    prof += [(R * t, 0) for t in np.linspace(0.08, 0.93, 16)]
    a = np.linspace(0, np.pi / 2, 7)
    prof += [(R * 0.93 + 0.012 * np.sin(x), -0.012 + 0.012 * np.cos(x)) for x in a]
    prof += [(R * 0.93 + 0.012, -0.020), (R * 0.93 + 0.004, -0.024)]
    b = np.linspace(0, np.pi, 11)
    prof += [(R * 0.93 + 0.006 + 0.016 * np.sin(x), -0.040 + 0.016 * np.cos(x)) for x in b]
    prof += [(R * 0.93 + 0.010, -0.060), (R + 0.016, -0.062), (R + 0.018, -0.066), (R + 0.018, -H)]
    V, T = lathe(prof)
    ang = np.arctan2(V[:, 1], V[:, 0])
    r = np.hypot(V[:, 0], V[:, 1])
    # tragovi dleta
    V[:, 2] += 0.0006 * np.sin(ang * 5 + r * 60) * smooth(0.02, 0.1, r) * (V[:, 2] > -0.001)
    V[:, 2] += top
    return V, T


def fig_leaf(center=(0.0, -0.092, 0.818), w=0.066, h=0.082):
    """Smokvin list: pet režnjeva, nervi kao grebeni, blago savijen."""
    nr, nt = 26, 160
    th = np.linspace(0, 2 * np.pi, nt, endpoint=False)  # 0 = nadole
    lobes = [(0.0, 1.0, 0.40), (1.08, 0.97, 0.38), (-1.08, 0.97, 0.38), (2.12, 0.78, 0.40), (-2.12, 0.78, 0.40)]
    wrap = lambda a: np.arctan2(np.sin(a), np.cos(a))
    rad = np.full(nt, 0.56)
    for a, L, s in lobes:
        rad = np.maximum(rad, L * np.exp(-((np.abs(wrap(th - a)) / s) ** 2.6) * 0.62))
    rad *= 1 + 0.028 * np.sin(th * 31)
    rad *= 1 - 0.42 * np.exp(-((wrap(th - np.pi) / 0.22) ** 2))
    for _ in range(2):
        rad = 0.5 * rad + 0.25 * (np.roll(rad, 1) + np.roll(rad, -1))
    s = np.linspace(0, 1, nr)
    S, TH = np.meshgrid(s, th, indexing="ij")
    r = S * rad[None, :]
    x, y = np.sin(TH) * r, -np.cos(TH) * r
    ridge, lobe = np.zeros_like(r), np.zeros_like(r)
    for a, L, _ in lobes:
        ux, uy = np.sin(a), -np.cos(a)
        t, q = x * ux + y * uy, np.abs(x * uy - y * ux)
        on = smooth(-0.02, 0.05, t)
        ridge = np.maximum(ridge, np.exp(-((q / (0.045 - 0.028 * np.clip(t / L, 0, 1))) ** 2)) * on * (1 - 0.5 * np.clip(t / L, 0, 1)))
        lobe = np.maximum(lobe, np.exp(-((q / 0.26) ** 2)) * on)
        for k in (0.28, 0.46, 0.64, 0.80):  # sitniji nervi
            e = np.abs(t - k * L - 0.75 * q)
            ridge = np.maximum(ridge, 0.42 * np.exp(-((e / 0.018) ** 2)) * np.exp(-((q / 0.20) ** 2)) * on)
    dome = 0.013 * (1 - np.clip(r, 0, 1) ** 2) + 0.0050 * lobe + 0.0030 * ridge + 0.0016 * np.sin(TH * 11 + r * 6) * S**3
    P = np.stack([x * w, -dome - 0.0165 * (1 - (x * 0.9) ** 2), y * h], -1).reshape(-1, 3)
    T = []
    for i in range(nr - 1):
        for j in range(nt):
            k = (j + 1) % nt
            a0, a1, b0, b1 = i * nt + j, i * nt + k, (i + 1) * nt + j, (i + 1) * nt + k
            T += [(a0, b0, b1), (a0, b1, a1)]
    V = P + np.array(center)
    V[:, 1] += 0.10 * np.clip(center[2] - V[:, 2], 0, 1) ** 1.0 * 0.6
    back = V + [0, 0.004, 0]
    T = np.array(T)
    V, T = np.r_[V, back], np.r_[T, T[:, ::-1] + len(V)]
    return c.weld(V, T)
