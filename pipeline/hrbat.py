"""Nadtrna veza: traka duž kičme na kojoj se sastaju leđni mišići leve i desne strane.

U izvoru se tetive dve strane ne dodiruju, pa bi između njih zjapio procep sa nazubljenim ivicama.
Traka leži malo ispod njih, a po sredini ima plitak žleb.
"""
import numpy as np
from scipy import ndimage as nd

import common as c
from trbuh import mreza

DNO, VRH = 0.968, 1.462
POLA = 0.0105  # polovina širine, veći deo je ispod mišića


def zid(mreze, dno, vrh, korak=0.0025):
    """Zadnja površina leđa uz kičmu, kao glatko polje dubine y(x, z)."""
    gx, gz = np.arange(0.0, 0.0451, korak), np.arange(dno - 0.03, vrh + 0.0301, korak)
    X, Z = np.meshgrid(gx, gz, indexing="ij")
    n = np.cumsum([0] + [len(V) for V, _ in mreze])
    scena = c.Occluder(np.concatenate([V for V, _ in mreze]), np.concatenate([T + a for (_, T), a in zip(mreze, n)])).scene
    o = np.stack([np.maximum(X, 0.0065), np.full_like(X, 0.4), Z], -1).reshape(-1, 3).astype(np.float32)
    t = np.asarray(scena.run(o, np.tile(np.array([[0, -1, 0]], np.float32), (len(o), 1)), np.full(len(o), 0.45, np.float32), query="DISTANCE"), float)
    y = 0.4 - t.reshape(X.shape)
    nema = t.reshape(X.shape) > 0.44
    y = y[tuple(nd.distance_transform_edt(nema, return_distances=False, return_indices=True))]
    y = np.concatenate([y[:0:-1], y])
    y = nd.gaussian_filter(nd.median_filter(y, 5), (2, 4), mode="nearest")[len(gx) - 1 :]
    return lambda x, z: nd.map_coordinates(y, [np.abs(x) / korak, (z - gz[0]) / korak], order=1, mode="nearest")


def _ispod(polje, x, z):
    return polje(x, z) - 0.0016 - 0.0014 * np.exp(-((x / 0.0022) ** 2))


def nasloni(veza, misici):
    """Na gotovom obliku traka se vraća tik ispod tetiva."""
    z = veza["V"][:, 2]
    polje = zid([(i["V"], i["T"]) for i in misici], z.min(), z.max())
    veza["V"] = np.c_[veza["V"][:, 0], _ispod(polje, veza["V"][:, 0], z), z]
    veza["N"] = c.vnormals(veza["V"], veza["T"])


def traka(mreze, lod):
    polje, k = zid(mreze, DNO, VRH), np.sqrt(lod)
    u, z = np.linspace(-1, 1, 2 * int(7 * k) + 1), np.linspace(DNO, VRH, int(200 * k))
    U, Z = np.meshgrid(u, z, indexing="ij")
    X = U * POLA * np.minimum(1, 0.35 + np.minimum(Z - DNO, VRH - Z) / 0.02)
    V, T = np.stack([X, _ispod(polje, X, Z), Z], -1).reshape(-1, 3), mreza(*U.shape)
    n = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]).sum(0)
    return V, T if n[1] > 0 else T[:, ::-1]
