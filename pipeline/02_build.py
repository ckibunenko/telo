"""Korak 2: od sirovih mreža pravi figuru za prikaz.

python 02_build.py raw_dir izlaz_dir [--lod 1.0] [--level 1.0]

Obrađuje se samo leva strana i srednja linija; desna se u prikazu dobija preslikavanjem.
"""
import argparse
import json
import re
import time
import zlib
from multiprocessing import Pool
from pathlib import Path

import numpy as np
from scipy.spatial import cKDTree

import common as c
import hercules
import hrbat
import marble
import masa
import poza
import dodir
import saka
import trbuh

ap = argparse.ArgumentParser()
ap.add_argument("raw")
ap.add_argument("out")
ap.add_argument("--lod", type=float, default=1.0)
ap.add_argument("--level", type=float, default=1.0)
ap.add_argument("--rays", type=int, default=64)
ap.add_argument("--head", default="")
ap.add_argument("--headtris", type=int, default=70000)
ap.add_argument("--proba", default="", help="samo oblik i stav, u .npz za preview.py")
args = ap.parse_args()
ROOT = Path(__file__).resolve().parent.parent
t0 = time.time()
log = lambda *a: print(f"[{time.time() - t0:6.1f}s]", *a, flush=True)

TAB = c.read_table(ROOT / "data/misici.txt")

# bele strukture koje ostaju vidljive (izvor -> id, naziv, latinski)
WHITE = {
    "Linea alba": ("bela_linija", "Bela linija", "Linea alba"),
    "Inguinal ligament": ("preponska_veza", "Preponska veza", "Lig. inguinale"),
    "Extensor retinaculum of wrist": ("vezica_rucja", "Držači tetiva ručja", "Retinacula carpi"),
    "Flexor retinaculum of wrist": ("vezica_rucja", "Držači tetiva ručja", "Retinacula carpi"),
    "Superior extensor retinaculum of ankle": ("vezica_skocnog", "Držači tetiva skočnog zgloba", "Retinacula tarsi"),
    "Inferior extensor retinaculum of ankle": ("vezica_skocnog", "Držači tetiva skočnog zgloba", "Retinacula tarsi"),
    "Flexor retinaculum of ankle": ("vezica_skocnog", "Držači tetiva skočnog zgloba", "Retinacula tarsi"),
    "Superior fibular retinaculum": ("vezica_skocnog", "Držači tetiva skočnog zgloba", "Retinacula tarsi"),
    "Supraspinous ligament": ("nadtrna_veza", "Nadtrna veza", "Lig. supraspinale"),
    "Plantar aponeurosis": ("tabanska_aponeuroza", "Tabanska aponeuroza", "Aponeurosis plantaris"),
}
# površinski mišići koji leže ispod drugih: vide se i kad se skine prvi sloj
I_SREDNJI = {"soleus", "brachialis", "triceps_unutrasnja", "infraspinatus", "teres_minor", "teres_major", "serratus", "gluteus_medius",
             "semimembranosus", "biceps_femoris_kratka", "vastus_lateralis", "vastus_medialis", "adductor_longus", "adductor_magnus", "pectineus",
             "flexor_digitorum_superficialis"}
PARENT_END = {  # zajednički pripoji više glava
    r"part of deltoid": "Deltoid muscle",
    r"pectoralis major": "Pectoralis major muscle",
    r"biceps brachii": "Biceps brachii muscle",
    r"triceps brachii": "Triceps brachii muscle",
    r"biceps femoris": "Biceps femoris muscle",
}
KIND = {"muscle": 0, "sheath": 1, "white": 2, "kost": 3, "hrskavica": 4, "veza": 5, "marble": 6}

mus_m, mus_z = c.load_raw(args.raw, "muscle")
ins_m, ins_z = c.load_raw(args.raw, "insertion")
bon_m, bon_z = c.load_raw(args.raw, "bone")
joi_m, joi_z = c.load_raw(args.raw, "joint")
reg_m, reg_z = c.load_raw(args.raw, "region")
MUS = {x["name"]: x for x in mus_m}

PATCH = {}
for x in ins_m:
    m = re.match(r"^(.*)\.([oe])\d*l$", x["name"])
    if m:
        PATCH.setdefault((m.group(1), m.group(2)), []).append(ins_z[f"v{x['i']}"].astype(float))


# ---------------------------------------------------------------- trbuh
ABDOMEN = {"External abdominal oblique muscle", "Internal abdominal oblique muscle", "Transversus abdominis muscle",
           "Rectus abdominis muscle", "Linea alba", "Pyramidalis muscle"}


def world_mesh(items):
    """Postavljeno telo, obe strane, kao jedna mreža."""
    Vs, Ts, off = [], [], 0
    for i in items:
        for k, P in i["poz"].items():
            Vs.append(P * [-1, 1, 1] if k == "D" else P)
            Ts.append((i["T"][:, ::-1] if k == "D" else i["T"]) + off)
            off += len(P)
    return np.concatenate(Vs), np.concatenate(Ts)


def drape(V, T, items, karlica):
    """Smokvin list naleže na telo: u prostoru karlice prati ublaženu prednju površinu ispod sebe."""
    from scipy.ndimage import gaussian_filter, grey_opening, map_coordinates

    B, BT = world_mesh([it for it in items if it["kind"] != "marble"])
    occ = c.Occluder(poza.ap(np.linalg.inv(karlica), B), BT)
    step = 0.003
    gx, gz = np.arange(-0.11, 0.111, step), np.arange(0.68, 0.96, step)
    X, Z = np.meshgrid(gx, gz, indexing="ij")
    o = np.stack([X, np.full_like(X, -0.4), Z], -1).reshape(-1, 3).astype(np.float32)
    d = np.tile(np.array([[0, 1, 0]], np.float32), (len(o), 1))
    t = np.asarray(occ.scene.run(o, d, np.full(len(o), 0.36, np.float32), query="DISTANCE"), float)
    y = np.minimum(t, 0.36).reshape(X.shape) - 0.4
    y = gaussian_filter(grey_opening(y, size=19), 2.0)  # premošćuje samo prazninu između butina
    at = np.array([(V[:, 0] - gx[0]) / step, (V[:, 2] - gz[0]) / step])
    under = map_coordinates(y, at, order=1, mode="nearest")
    relief = V[:, 1] - V[:, 1].max()  # ispupčenje lista, ka napred je negativno
    V = V.copy()
    V[:, 1] = under + 0.45 * relief - 0.0010
    return poza.ap(karlica, V), T


def tuck(it, V):
    """Sitna uvlačenja: kosti koje bi virile između mišića i gornji krajevi vrata ispod mermerne kose."""
    S = hercules.smooth
    V = V.copy()
    if it["id"] in ("rebra", "rebarne_hrskavice", "interkostalni_spolj"):
        r = np.hypot(V[:, 0], V[:, 1] - 0.01)
        k = 0.0075 * S(0.05, 0.10, r) * S(1.36, 1.30, V[:, 2])
        V[:, 0] -= V[:, 0] / np.maximum(r, 1e-6) * k
        V[:, 1] -= (V[:, 1] - 0.01) / np.maximum(r, 1e-6) * k
    elif it["id"] == "karlicna_kost":
        k = 0.0085 * S(0.945, 0.985, V[:, 2])
        V[:, 2] -= k
        V[:, 0] -= 0.7 * k * np.sign(V[:, 0])
        V[:, 1] -= 0.6 * k * np.sign(V[:, 1] - 0.02)
    elif it["id"] in ("lopatica", "subscapularis"):
        V[:, 1] -= 0.0085 * S(1.375, 1.33, V[:, 2])
        V[:, 0] -= 0.004 * S(1.375, 1.33, V[:, 2]) * np.sign(V[:, 0])
    elif it["id"] in ("sternokleidomastoid", "digastricus", "omohyoideus", "sternohyoideus"):
        k = S(1.445, 1.515, V[:, 2])  # iza brade
        V[:, 1] += 0.012 * k * S(0.03, -0.02, V[:, 1])
        V[:, 0] *= 1 - 0.14 * k
    if it["id"] not in ("lobanja", "donja_vilica", "zubi"):
        # ceo zadnji vrat istim poljem ulazi pod mermernu kosu, pa slojevi ostaju u redu
        k = S(1.505, 1.575, V[:, 2]) * S(0.0, 0.055, V[:, 1])
        V[:, 1] -= 0.017 * k
        V[:, 0] *= 1 - 0.10 * k
        V[:, 2] += 0.016 * S(1.515, 1.560, V[:, 2]) * S(-0.030, 0.005, V[:, 1])
    return V


# ---------------------------------------------------------------- obrada jednog dela
def raw_tendon(m, V, T):
    mi = mus_z[f"m{m['i']}"]
    ten = np.array([1.0 if (n or "") in ("Tendon", "Ligament", "Fascia") else 0.0 for n in m["materials"]] + [0.0])
    f = ten[np.minimum(mi, len(ten) - 1)]
    s, w = np.zeros(len(V)), np.zeros(len(V))
    for k in range(3):
        np.add.at(s, T[:, k], f)
        np.add.at(w, T[:, k], 1)
    s /= np.maximum(w, 1)
    M = c.averager(T, len(V))
    for _ in range(2):
        s = 0.5 * s + 0.5 * (M @ s)
    return s


def size_h(area, k=1.0):
    return float(np.clip(0.0014 + 0.018 * np.sqrt(area), 0.0019, 0.0046)) * k / np.sqrt(args.lod)


def near_patch(V, pts, frac=0.02):
    d = np.min([cKDTree(p).query(V)[0] for p in pts], axis=0)
    lim = max(np.quantile(d, frac), d.min() + 0.002)
    return np.flatnonzero(d <= lim)


def prep_muscle(job):
    name, key = job
    m, row = MUS[key], TAB[name]
    V0, T0 = mus_z[f"v{m['i']}"].astype(float), mus_z[f"t{m['i']}"].astype(np.int64)
    ten0 = raw_tendon(m, V0, T0)
    area = c.face_geo(V0, T0)[1].sum()
    k = 1.0 if row["layer"] == 1 and row["region"] not in ("glava", "grlo") else 1.35
    if row["region"] in ("glava", "grlo", "karlica"):
        k = 1.7
    big = row["layer"] == 1 and area > 0.004 and row["region"] not in ("glava", "grlo", "šaka", "stopalo")
    V, T = c.remesh(V0, T0, size_h(area, k), max_tris=int(17000 * args.lod), smooth=14 if big else 4)
    if row["layer"] == 1 and row["region"] != "glava":
        V = c.izgladi_zareze(V, T)
    if row["layer"] < 3 and row["region"] != "glava":
        V, T = c.skupi_sitne(V, T)
        V = c.popuni_prevoje(V, T)
    if "pectoralis major" in name:  # grudni mišići se gotovo dodiruju na grudnoj kosti
        V[:, 0] -= 0.0095 * np.exp(-((np.maximum(V[:, 0] - 0.012, 0) / 0.035) ** 2)) * hercules.smooth(1.205, 1.25, V[:, 2])
    d, i = cKDTree(V0).query(V, k=6)
    w = 1 / np.maximum(d, 1e-5)
    ten = (ten0[i] * w).sum(1) / w.sum(1)
    pieces = []
    if name in ("External abdominal oblique muscle", "Internal abdominal oblique muscle", "Transversus abdominis muscle"):
        lateral = V[:, 0] - trbuh.ivica(V[:, 2]) + 1.0 * (V[:, 1] > 0.03)
        V2, _, Tout = c.cut_by_scalar(V, T, lateral)
        ten = np.r_[ten, np.zeros(len(V2) - len(V))]
        x, z = V2[:, 0], V2[:, 2]
        dl = x - trbuh.ivica(z)
        ap1 = 1 - hercules.smooth(0.000, 0.013, dl)
        ap2 = 1 - hercules.smooth(0.965, 1.010, z - 0.30 * (x - 0.075))
        front = V2[:, 1] < 0.02
        ten2 = np.where(front, np.maximum(ap1, ap2), 0) * 0.92
        Vo, To, teno = c.compact(V2, Tout, np.maximum(ten2, ten * 0.8))
        if name.startswith("External"):
            polje = trbuh.zid(V0, T0)
            Vo, To, teno = trbuh.nasloni(Vo, To, teno, polje)
        pieces.append(("muscle", Vo, To, teno))
        if name.startswith("External"):
            Vi, Ti = trbuh.ovojnica(polje, args.lod)
            pieces.append(("sheath", Vi, Ti, np.zeros(len(Vi))))
    else:
        pieces.append(("muscle", V, T, ten))
    out = []
    for kind, V, T, ten in pieces:
        fib = row["fib"]
        u = None
        if kind == "sheath":
            fib = "trbuh"
        if fib == "" or fib.startswith(("axis", "pen", "rot")):
            ends = None
            if not fib.startswith("axis"):
                o, e = PATCH.get((name, "o")), PATCH.get((name, "e"))
                for rx, par in PARENT_END.items():
                    if re.search(rx, name):
                        o, e = o or PATCH.get((par, "o")), e or PATCH.get((par, "e"))
                if o and e:
                    a, b = near_patch(V, o), near_patch(V, e)
                    b = np.setdiff1d(b, a)
                    if len(a) and len(b):
                        ends = (a, b)
            u = c.harmonic(V, T, *(ends or c.fiedler_ends(V, T)))
        out.append(dict(src=name + ("#ovojnica" if kind == "sheath" else ""), name=name, kind=kind, id=row["id"],
                        layer=row["layer"], region=row["region"], fib=fib, V=V, T=T, ten=ten, u=u,
                        side="L" if key.endswith(".l") else "M"))
    return out


def prep_bone(job):
    src, i, meta = job
    Z = bon_z if src == "bone" else joi_z
    V0, T0 = Z[f"v{i}"].astype(float), Z[f"t{i}"].astype(np.int64)
    area = c.face_geo(V0, T0)[1].sum()
    skull = meta["id"] in ("lobanja", "donja_vilica", "zubi", "hrskavice_grkljana")
    h = size_h(area, 1.35 if skull else 1.12)
    V, T = c.remesh(V0, T0, h, min_tris=40, max_tris=int(9000 * args.lod), smooth=1)
    return [dict(src=meta["name"], name=meta["name"], kind=meta["kind"], id=meta["id"], layer=meta["layer"],
                 region="skelet", fib="", V=V, T=T, ten=np.zeros(len(V)), u=None, side=meta["side"])]


def prep_white(job):
    name, key = job
    if name == "Supraspinous ligament":
        sirove = [MUS[k + ".l"]["i"] for k in TAB if "trapezius" in k or k.startswith("Latissimus")]
        V, T = hrbat.traka([(mus_z[f"v{i}"].astype(float), mus_z[f"t{i}"].astype(np.int64)) for i in sirove], args.lod)
        return [dict(src=name, name=name, kind="white", id=WHITE[name][0], layer=1, region="leđa", fib="vec:0,0,1", V=V, T=T,
                     ten=np.ones(len(V)), u=None, side="M")]
    m = MUS[key]
    V0, T0 = mus_z[f"v{m['i']}"].astype(float), mus_z[f"t{m['i']}"].astype(np.int64)
    V, T = c.remesh(V0, T0, size_h(c.face_geo(V0, T0)[1].sum(), 1.2), min_tris=200)
    if name == "Linea alba":
        i = MUS["External abdominal oblique muscle.l"]["i"]
        V, T = trbuh.bela_linija(trbuh.zid(mus_z[f"v{i}"].astype(float), mus_z[f"t{i}"].astype(np.int64)), args.lod)
    return [dict(src=name, name=name, kind="white", id=WHITE[name][0], layer=1, region="vezivo", fib="axis",
                 V=V, T=T, ten=np.ones(len(V)), u=c.harmonic(V, T, *c.fiedler_ends(V, T)),
                 side="L" if key.endswith(".l") else "M")]


def run(job):
    kind, j = job
    return {"m": prep_muscle, "b": prep_bone, "w": prep_white}[kind](j)


# ---------------------------------------------------------------- vlakna i faza na gotovom obliku
def finish(it):
    V, T = it["V"], it["T"]
    N = c.vnormals(V, T)
    # ono što se razlikuje po strani: položaj, normala i senke
    strane = list(it["poz"])
    paket = np.concatenate([np.c_[it["poz"][k], it["nor"][k], it["ao"][k]] for k in strane], axis=1)
    if it["kind"] in ("muscle", "sheath", "white") or "pravac" in it:
        area = c.face_geo(V, T)[1].sum()
        ext = np.linalg.norm(V.max(0) - V.min(0))
        W = area / (2 * ext)
        lam = float(np.clip(0.0022 + 0.085 * W, 0.0040, 0.0118))
        if it["region"] in ("glava", "grlo", "šaka", "stopalo"):
            lam = float(np.clip(lam * 0.6, 0.0024, 0.005))
        nu = np.full(len(V), 2 * np.pi / lam)
        fib = it["fib"]
        if it["u"] is not None and fib.startswith("axis"):
            X, u, obim = c.duz_misica(V, T, N, it["u"])
            nu *= np.clip(np.median(obim) / np.maximum(obim, 1e-3), 0.85, 2.6)  # isti broj snopova celom dužinom
        elif it["u"] is not None:
            g, A = c.face_gradient(V, T, it["u"])
            # gustina prati jačinu gradijenta: broj vlakana je isti celom dužinom mišića, pa se ne prekidaju
            G = np.zeros_like(V)
            wsum = np.zeros(len(V))
            for k in range(3):
                np.add.at(G, T[:, k], g * A[:, None])
                np.add.at(wsum, T[:, k], A)
            G /= np.maximum(wsum, 1e-14)[:, None]
            M = c.averager(T, len(V))
            for _ in range(4):
                G = 0.5 * G + 0.5 * (M @ G)
                G -= (G * N).sum(1, keepdims=True) * N
            mag = np.linalg.norm(G, axis=1)
            X = c.tangent(G, N)
            core = (it["u"] > 0.1) & (it["u"] < 0.9)
            ref = np.median(mag[core]) if core.any() else np.median(mag)
            nu *= np.clip(mag / max(ref, 1e-9), 0.42, 2.2)
            u = it["u"]
        elif "pravac" in it:
            X = c.tangent(it["pravac"], N)
            u = np.clip((V[:, 2].max() - V[:, 2]) / np.ptp(V[:, 2]), 0, 1) * 0.8 + 0.1
        elif fib == "ring":
            ctr = V.mean(0)
            X = c.tangent(np.cross(np.array([0, -1.0, 0]), V - ctr), N)
            u = np.full(len(V), 0.5)
        elif fib.startswith("to:"):  # lepeza: snopovi se skupljaju ka zadatoj tački
            q = hercules.deform(np.array([[float(s) for s in fib[3:].split(",")]]), args.level)[0]
            D = q - V
            r = np.linalg.norm(D, axis=1)
            X = c.tangent(D, N)
            M = c.averager(T, len(V))
            for _ in range(4):
                X = c.tangent(0.5 * X + 0.5 * (M @ X), N)
            ref = np.median(r)
            nu *= np.clip(ref / np.maximum(r, 1e-3), 0.50, 2.6)
            u = 1 - (r - r.min()) / max(np.ptp(r), 1e-9)
        elif fib == "trbuh":
            faza, u = trbuh.niti(it["mir"][:, 0], it["mir"][:, 1], T)
        else:
            d = np.array([float(s) for s in fib.split(":")[1].split(",")])
            d /= np.linalg.norm(d)
            X = c.tangent(np.tile(d, (len(V), 1)) + 1e-4, N)
            M = c.averager(T, len(V))
            for _ in range(4):
                X = c.tangent(0.5 * X + 0.5 * (M @ X), N)
            s = V @ d
            u = (s - s.min()) / max(np.ptp(s), 1e-9)
        m = re.search(r"pen:(-?\d+)", fib)
        if m:  # perasti mišić: vlakna se razilaze od srednje linije
            J = np.cross(N, X)
            ax = V[u > 0.9].mean(0) - V[u < 0.1].mean(0)
            ax /= np.linalg.norm(ax)
            ctr = V.mean(0)
            rel = (V - ctr) - ((V - ctr) @ ax)[:, None] * ax
            lat = np.cross(ax, np.array([0, -1.0, 0]))
            s = rel @ (lat / np.linalg.norm(lat))
            s = np.tanh(2.2 * s / np.percentile(np.abs(s), 85))
            sgn = np.sign((J @ lat))
            body = np.sin(np.pi * np.clip(u, 0, 1)) ** 0.5
            X = c.rotate(X, N, np.radians(float(m.group(1))) * s * np.where(sgn == 0, 1, sgn) * body)
        m = re.search(r"rot:(-?\d+)", fib)
        if m:
            X = c.rotate(X, N, np.radians(float(m.group(1))) * np.sin(np.pi * np.clip(u, 0, 1)) ** 0.5)
        S = hercules.smooth
        if fib == "trbuh":
            ph, bad, tacke = faza, 0, []
        else:
            sloboda = np.maximum.reduce([S(0.42, 0.18, np.mean([a[:, 1] for a in it["ao"].values()], axis=0)), S(0.35, 0.65, it["ten"]), S(0.08, 0.02, u), S(0.92, 0.98, u)])
            ph, bad, T, tacke = c.stripes(V, T, N, X, nu, sloboda, seed=zlib.crc32(it["src"].encode()) % 1000)
        T, paket, ten, u, edge, tez = c.extend(T, tacke, paket, it["ten"], u, it["edge"], np.c_[it["tez"], it["ao_sir"]])
        T2, phase, paket, ten, u2, edge, tez = c.split_corners(T, ph, paket, ten, u, edge, tez)
        it["tez"], it["ao_sir"] = tez[:, :-1], tez[:, -1]
        phase = phase - np.floor(phase.min() / (2 * np.pi)) * 2 * np.pi
    else:
        T2, ten, edge = T, it["ten"], it["edge"]
        phase, u2, bad = np.zeros(len(V)), np.zeros(len(V)), 0
    it["ao"] = {}
    for q, k in enumerate(strane):
        p = paket[:, 8 * q : 8 * q + 8]
        it["poz"][k], it["ao"][k] = p[:, :3], p[:, 6:]
        it["nor"][k] = p[:, 3:6] / np.maximum(np.linalg.norm(p[:, 3:6], axis=1), 1e-12)[:, None]
    it.update(T=T2, ten=ten, u=u2, edge=edge, phase=phase, prekidi=bad)
    return it


def neighbour_distance(it, tree, labels, R=0.030, k=56):
    """Rastojanje do najbližeg susednog dela koji nije ispod površine (granica mišića)."""
    V, N = it["V"], it["N"]
    d, i = tree.query(V, k=k, distance_upper_bound=R)
    ok = np.isfinite(d)
    j = np.where(ok, i, 0)
    q = tree.data[j] - V[:, None, :]
    side = (q * N[:, None, :]).sum(2) > -0.35 * d
    other = labels[j] != it["gid"]
    good = ok & side & other
    dd = np.where(good, d, R).min(1)
    M = c.averager(it["T"], len(V))
    for _ in range(3):
        dd = 0.5 * dd + 0.5 * (M @ dd)
    return dd


def main():
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    jobs = []
    for name, row in TAB.items():
        if row["layer"] == 0:
            continue
        key = name + ".l" if name + ".l" in MUS else name
        if key in MUS:
            jobs.append(("m", (name, key)))
        else:
            log("nema:", name)
    for name in WHITE:
        key = name + ".l" if name + ".l" in MUS else name
        jobs.append(("w", (name, key)))
    bones = [l.rstrip("\n").rsplit("|", 5) for l in open(ROOT / "data/kosti.txt", encoding="utf-8") if l[0] != "#"]
    skip = re.compile(r"^Sinus|cells of ethmoid|Malleus|Incus|Stapes|\.g$|\.r$")
    names = {}
    for src, metas in (("bone", bon_m), ("joint", joi_m)):
        for x in metas:
            if skip.search(x["name"]):
                continue
            for rx, bid, sr, la, kind, layer in bones:
                if re.search(rx, x["name"]):
                    names[bid] = (sr, la, kind)
                    jobs.append(("b", (src, x["i"], dict(name=x["name"], id=bid, kind=kind, layer=int(layer),
                                                         side="L" if x["name"].endswith(".l") else "M"))))
                    break
    with Pool() as pool:
        items = [p for ps in pool.imap_unordered(run, jobs, chunksize=4) for p in ps]
        items.sort(key=lambda a: (a["kind"], a["layer"], a["src"]))
        log("pripremljeno", len(items), "delova,", sum(len(i["T"]) for i in items), "trouglova")

        masa.prsti(items)
        masa.prsti(items, "clanci_prstiju_stopala", 1.25, lambda V: V[:, 2] < 0.05 + hercules.TLO * args.level)
        for it in items:
            if it["name"] in ABDOMEN:
                it["mir"] = it["V"][:, [0, 2]].copy()  # mesto u izvoru, po njemu se kasnije dodaju pločice
                if it["layer"] > 1:  # dublji slojevi malo uvučeni da ne probijaju ovojnicu
                    it["V"] = it["V"] + np.c_[np.zeros(len(it["V"])), 0.0028 * it["layer"] * hercules.smooth(0.03, -0.01, it["V"][:, 1]) - 0.0028, np.zeros(len(it["V"]))]
            it["V"] = tuck(it, it["V"])
            it["V"] = hercules.deform(it["V"], args.level)
            it["N"] = c.vnormals(it["V"], it["T"])
        masa.napuni(items, c.averager, c.vnormals, pool)
        log("mase popunjene")
        ids = {}
        for it in items:
            it["gid"] = ids.setdefault(it["id"] + ("#" if it["kind"] == "sheath" else ""), len(ids) + 1)

        def marble_item(mid, V, T, region="mermer", side="M"):
            items.append(dict(src=mid, name=mid, kind="marble", id=mid, layer=0, region=region, fib="", V=V, T=T,
                              N=c.vnormals(V, T), ten=np.zeros(len(V)), u=None, side=side,
                              gid=ids.setdefault(mid, len(ids) + 1)))

        if args.head:
            marble_item("glava_mermer", *marble.head(args.head, int(args.headtris)))
        marble_item("postolje", *marble.plinth(top=0.004 + hercules.TLO * args.level), region="postolje")

        # granice i izbočenje po slojevima
        for layer in (1, 2, 3):
            grp = [i for i in items if i["layer"] == layer or (layer == 1 and i["layer"] == 1)]
            P = [i["V"] for i in grp]
            L = [np.full(len(i["V"]), i["gid"]) for i in grp]
            for i in grp:  # preslikana strana uz srednju ravan
                near = i["V"][:, 0] < 0.03
                if i["side"] == "L" and near.any():
                    P.append(i["V"][near] * [-1, 1, 1])
                    L.append(np.full(near.sum(), -i["gid"]))
            tree, labels = cKDTree(np.concatenate(P)), np.concatenate(L)
            for it in grp:
                it["dist"] = neighbour_distance(it, tree, labels)
        for it in items:
            if it["kind"] in ("muscle", "sheath"):
                area = c.face_geo(it["V"], it["T"])[1].sum()
                W = area / (2 * np.linalg.norm(np.ptp(it["V"], axis=0)))
                a = {1: 0.0046, 2: 0.003, 3: 0.0012}[it["layer"]]
                if it["region"] in ("glava", "grlo", "karlica", "šaka", "stopalo"):
                    a *= 0.3
                A = min(a, 0.055 * W)
                s2 = np.clip(0.30 * W, 0.004, 0.018)
                d = it["dist"]
                belly = 1 - 0.75 * it["ten"]
                if it["kind"] == "sheath":
                    A *= 0.35
                h = A * (1 - np.exp(-((d / s2) ** 2))) * belly - 0.40 * A * np.exp(-((d / (0.35 * s2)) ** 2))
                if it["name"] in ABDOMEN and it["layer"] == 1:  # uz ovojnicu bez žleba, njega pravi trbuh.py
                    h = h * hercules.smooth(0.006, 0.030, it["mir"][:, 0] - trbuh.ivica(it["mir"][:, 1]))
                M = c.averager(it["T"], len(h))
                for _ in range(2):
                    h = 0.5 * h + 0.5 * (M @ h)
                it["V"] = it["V"] + it["N"] * h[:, None]
                if it["kind"] == "muscle" and it["layer"] < 3 and it["region"] != "glava":  # punjenje ume da napravi nove prevoje
                    it["V"] = c.popuni_prevoje(it["V"], it["T"], 0.004)
                it["N"] = c.vnormals(it["V"], it["T"])
            it["edge"] = np.exp(-((it.get("dist", np.full(len(it["V"]), 0.03)) / 0.0045) ** 2))
        trbuh.oblikuj([i for i in items if i["name"] in ABDOMEN], args.level)
        hrbat.nasloni(next(i for i in items if i["id"] == "nadtrna_veza"), [i for i in items if i["id"].startswith("trapez_") or i["id"] == "latissimus"])
        log("građa i izbočenje gotovi")
        marble_item("saka_mermer", *saka.mreza(reg_m, reg_z, items, 18000 * args.lod, lambda V: hercules.deform(V, args.level)), region="šaka", side="L")
        items[-1].update(ten=np.ones(len(items[-1]["V"])), edge=np.zeros(len(items[-1]["V"])))
        log("vajana šaka:", len(items[-1]["T"]), "trouglova")
        if args.proba:
            import pickle
            k = ("V", "T", "side", "kind", "region", "id", "name", "layer")
            pickle.dump([{q: i[q] for q in k} for i in items], open(args.proba + ".pkl", "wb"))

        # stav: leva i desna strana dobijaju svoja temena (desna je zapisana u ogledalu)
        pz = poza.Poza(items, args.level)
        for side, keys in (("L", "LD"), ("M", "M")):
            grp = [i for i in items if i["side"] == side and i["kind"] != "marble"]
            seg, W = pz.tezine_delova(grp)
            n = np.cumsum([0] + [len(i["V"]) for i in grp])
            Wk = pz.tezine_kretanja(grp, W)
            sir = pz.rasiren(grp, Wk)
            for i, a, b in zip(grp, n, n[1:]):
                i["poz"], i["sir"] = {}, sir[a:b]
                i["tez"] = np.zeros((b - a, len(pz.seg)), np.float32)
                i["tez"][:, [pz.seg.index(s) for s in seg]] = Wk[a:b]
                if i["region"] == "podlaktica":
                    i["tez_stav"] = np.zeros_like(i["tez"])
                    i["tez_stav"][:, [pz.seg.index(s) for s in seg]] = W[a:b]
            for k in keys:
                Q = pz.primeni(np.concatenate([i.get("strane", {}).get(k, i["V"]) for i in grp]), k, (seg, W))
                for i, a, b in zip(grp, n, n[1:]):
                    i["poz"][k] = Q[a:b]
        for i in items:
            if i["id"] == "saka_mermer":
                Wk, Ws = (saka.tezine(i["V"], i["T"], pz, items, t) for t in ("tez", "tez_stav"))
                i["pravac"] = saka.pravac(i["V"], i["T"], pz)
                i["poz"] = {k: pz.primeni(i["V"], k, (pz.seg, Ws)) for k in "LD"}
                i["tez"], i["sir"] = Wk, pz.rasiren([i], Wk)
            elif i["kind"] == "marble":
                i["poz"] = {"M": poza.ap(pz.M["M"]["glava"], i["V"]) if i["id"] == "glava_mermer" else i["V"]}
        for k in "LD":  # ruka koja visi naleže na bok i butinu
            pre, posle = dodir.razdvoji(items, k, c.averager)
            log("dodir ruke i tela", k, {n: round(1000 * v) for n, v in pre.items()}, "mm, ostalo", round(1000 * posle, 1))
        marble_item("smokvin_list", *drape(*marble.fig_leaf(), items, pz.M["M"]["karlica"]))
        items[-1].update(poz={"M": items[-1]["V"]}, edge=np.zeros(len(items[-1]["V"])))
        for i in items:  # postolje se vraća na staro mesto
            i["poz"] = {k: P + [0, 0, -hercules.TLO * args.level] for k, P in i["poz"].items()}
            i["nor"] = {k: c.vnormals(P, i["T"]) for k, P in i["poz"].items()}
        for i in items:
            if i["kind"] == "marble" and "tez" not in i:  # glava prati glavu, ostalo karlicu
                i["tez"] = np.zeros((len(i["V"]), len(pz.seg)), np.float32)
                i["tez"][:, pz.seg.index("glava" if i["id"] == "glava_mermer" else "karlica")] = 1
        log("stav gotov, savijena kolena (L, D):", *(round(k) for k in pz.koleno.values()))
        if args.proba:
            vide = items
            V, T = world_mesh([i for i in vide if i["region"] != "glava" and i["id"] not in ("lobanja", "donja_vilica", "zubi")])
            np.savez(args.proba, V=V, T=T, C=np.tile((0.62, 0.57, 0.50), (len(V), 1)))
            return

        # senke: [sve prisutno, samo svoj i dublji slojevi]
        def scene(pred):
            return c.Occluder(*world_mesh([i for i in items if pred(i)]))

        def scena_sir(pred):  # raširene ruke i noge: senka za kretanje, ista za obe strane
            V, T, n = [], [], 0
            for i in items:
                if "sir" in i and pred(i):
                    for s in (1, -1) if i["side"] == "L" else (1,):
                        V.append(i["sir"] * [s, 1, 1])
                        T.append((i["T"] if s > 0 else i["T"][:, ::-1]) + n)
                        n += len(i["sir"])
            return c.Occluder(np.concatenate(V), np.concatenate(T))

        isbone = lambda i: i["kind"] in ("kost", "hrskavica", "veza")
        sm = lambda i: i["id"] == "saka_mermer"  # vidi se samo u vežbama, umesto odvojenih kostiju i tetiva šake
        rank = lambda i: 4 if isbone(i) else 1 if i["kind"] == "marble" else i["layer"]
        stoji = lambda i: i["region"] == "postolje"
        lice = lambda i: i["region"] == "glava" or i["id"] in ("lobanja", "donja_vilica", "zubi")
        occ = {1: scene(lambda i: not lice(i) and not sm(i)), 2: scene(lambda i: rank(i) >= 2 or stoji(i) or lice(i) or i["id"] in I_SREDNJI),
               3: scene(lambda i: rank(i) >= 3 or stoji(i)), 4: scene(lambda i: isbone(i) or stoji(i))}
        vz = lambda i: i["id"] == "vezica_rucja"  # u vežbama se ne vidi
        occ_sir = {0: scena_sir(lambda i: not lice(i) and not vz(i)), 1: scena_sir(lambda i: not lice(i) and not sm(i) and not vz(i)), 2: scena_sir(lambda i: rank(i) >= 2), 3: scena_sir(lambda i: rank(i) >= 3), 4: scena_sir(isbone)}
        for it in items:
            M = c.averager(it["T"], len(it["V"]))
            it["ao"] = {}
            it["ao_sir"] = np.ones(len(it["V"]))
            if "sir" in it:
                a = occ_sir[0 if sm(it) else 1 if rank(it) == 1 and not lice(it) else max(2, rank(it))].ao(it["sir"], c.vnormals(it["sir"], it["T"]), rays=args.rays)
                it["ao_sir"] = 0.5 * a + 0.5 * (M @ a)
            for k in it["poz"]:
                s = np.array([-1 if k == "D" else 1, 1, 1])
                P, N = it["poz"][k] * s, it["nor"][k] * s
                if sm(it):  # u osnovnom stavu se ne vidi, pa mu ništa ne baca senku
                    it["ao"][k] = np.ones((len(P), 2))
                    continue
                full = occ[1].ao(P, N, rays=args.rays)
                own = full if rank(it) == 1 and not lice(it) and not stoji(it) and it["id"] not in I_SREDNJI else occ[4 if stoji(it) else max(2, rank(it))].ao(P, N, rays=args.rays)
                a = np.c_[full, own]
                it["ao"][k] = 0.5 * a + 0.5 * (M @ a)
                if "senka" in it:
                    if it["kind"] == "white":  # bela linija leži u žlebu, ali ostaje svetla
                        it["ao"][k] = 0.20 + 0.55 * it["ao"][k]
                    it["ao"][k] *= it["senka"][k][:, None]
            if "senka" in it:
                if it["kind"] == "white":
                    it["ao_sir"] = 0.20 + 0.55 * it["ao_sir"]
                it["ao_sir"] = it["ao_sir"] * np.mean(list(it["senka"].values()), 0)
        for it in items:
            if sm(it):
                saka.spoji_ton(it, items, pz)
        log("senke gotove")
        items = pool.map(finish, items, chunksize=2)
        items.sort(key=lambda a: (a["kind"], a["layer"], a["src"]))
        log("vlakna gotova, vidljivih račvi:", sum(i["prekidi"] for i in items), "od toga na površini:", sum(i["prekidi"] for i in items if i["layer"] == 1),
            "| najviše:", ", ".join(f'{i["id"]} {i["prekidi"]}' for i in sorted(items, key=lambda i: -i["prekidi"])[:14]))

    # ---------------------------------------------------------- izlaz
    groups, blob, off = {}, [], 0
    for it in items:
        rk = 4 if it["kind"] in ("kost", "hrskavica", "veza") else it["layer"]  # 0 = mermer
        groups.setdefault((rk, it["side"]), []).append(it)
    spec = []

    def put(a):
        nonlocal off
        b = np.ascontiguousarray(a).tobytes()
        blob.append(b)
        o = off
        off += len(b)
        return [o, len(b)]

    pmax = max(float(i["phase"].max()) for i in items)
    for (rk, side), its in sorted(groups.items()):
        vo, T, UV, G = 0, [], [], []
        for i in its:
            n = len(i["ten"])
            T.append(i["T"] + vo)
            UV.append(np.c_[i["phase"] / pmax, np.clip(i["u"], 0, 1)])
            G.append(np.full(n, i["gid"]))
            vo += n
        # Blender/atlas (z gore, -y napred) -> three.js (y gore, z napred)
        swap = lambda a: np.c_[a[:, 0], a[:, 2], -a[:, 1]].astype(np.float32)
        # leva i desna strana dele vlakna, broj dela i trouglove
        zajedno = dict(uv=put(np.concatenate(UV).astype(np.float32)), gid=put(np.concatenate(G).astype(np.float32)),
                       index=put(np.concatenate(T).astype(np.uint32)))
        kosti, tezine = poza.cetiri(np.concatenate([i["tez"] for i in its]))
        # četvrti bajt četvrte težine se vraća iz zbira, pa tu stoji senka raširenog stava
        tezine[:, 3] = (np.clip(np.concatenate([i["ao_sir"] for i in its]), 0, 1) * 255).round()
        zajedno.update(kosti=put(kosti), tezine=put(tezine))
        for k in "LD" if side == "L" else "M":
            C = np.concatenate([np.c_[i["ten"], i["ao"][k][:, 0], i["edge"], i["ao"][k][:, 1]] for i in its])
            spec.append(dict(name=f"sloj{rk}_{k}", layer=rk, side=k, verts=vo, tris=int(sum(len(t) for t in T)),
                             position=put(swap(np.concatenate([i["poz"][k] for i in its]))),
                             normal=put(swap(np.concatenate([i["nor"][k] for i in its]))),
                             color=put((np.clip(C, 0, 1) * 255).round().astype(np.uint8)), **zajedno))

    # tačke za natpise: istureno, vidljivo, daleko od ivice
    parts = {}
    for it in items:
        if it["kind"] == "muscle":
            r = TAB[it["name"]]
            sr, la, region = r["sr"], r["la"], r["region"]
        elif it["kind"] == "sheath":
            sr, la, region = "Pravi trbušni mišić", "M. rectus abdominis", "trbuh"
        elif it["kind"] == "white":
            sr, la = WHITE[it["name"]][1:]
            region = "vezivo"
        elif it["kind"] == "marble":
            sr, la = {"glava_mermer": ("Glava Herkula Farnese", ""), "postolje": ("Postolje", ""), "saka_mermer": ("Šaka", "")}.get(it["id"], ("Smokvin list", ""))
            region = it["region"]
        else:
            sr, la, _ = names[it["id"]]
            region = "skelet"
        p = parts.setdefault(it["gid"], dict(gid=it["gid"], id="rectus_abdominis" if it["kind"] == "sheath" else it["id"], sr=sr, la=la, region=region, kind="white" if it["id"] == "saka_mermer" else it["kind"],
                                             layer=9, sides="", pts={}))
        p["layer"] = min(p["layer"], 4 if region == "skelet" else it["layer"])
        if it["side"] not in p["sides"]:
            p["sides"] += it["side"]
        for k in it["poz"]:
            s = np.array([-1 if k == "D" else 1, 1, 1])
            p["pts"].setdefault(k, []).append((it["poz"][k] * s, it["nor"][k] * s, it["ao"][k], it["edge"], it["ten"], *poza.cetiri(it["tez"])))
    for p in parts.values():
        p["anchors"], lo, hi = [], np.full(3, np.inf), np.full(3, -np.inf)
        for strana, pts in p.pop("pts").items():
            V, N, ao, edge, ten, kosti, tezine = (np.concatenate([q[k] for q in pts]) for k in range(7))
            lo, hi = np.minimum(lo, V.min(0)), np.maximum(hi, V.max(0))
            vis = ao[:, 0] if p["layer"] == 1 else ao[:, 1]
            # sredina vidljivog dela: tačka okružena vidljivim temenima
            w = np.clip(vis - 0.35, 0, 1) * (1 - 0.8 * edge) * (1 - 0.6 * ten)
            if w.max() <= 0:
                w = vis + 1e-3
            if p["id"] == "serratus":  # vrh koji viri iznad ključne kosti nije mesto za natpis
                w = w * (V[:, 2] < 1.33 - hercules.TLO * args.level)
            cand = np.argsort(-w)[: max(30, len(w) // 3)]
            t = cKDTree(V[cand])
            dens = np.array([w[cand][j].sum() for j in t.query_ball_point(V[cand], 0.02)]) * w[cand]
            dd = np.full(len(cand), np.inf)
            for _ in range(8):
                s = dens * np.clip(dd / 0.05, 0, 1)
                k = int(np.argmax(s))
                if s[k] <= dens.max() * 0.03:
                    break
                P, Q = V[cand[k]], N[cand[k]]
                p["anchors"].append([round(float(x), 4) for x in (P[0], P[2], -P[1], Q[0], Q[2], -Q[1])] + [dict(L=1, D=-1, M=0)[strana]]
                                    + (kosti[cand[k]] + (len(pz.seg) - len(pz.mid)) * ((strana == "D") & (kosti[cand[k]] >= len(pz.mid)))).tolist() + tezine[cand[k]].tolist())
                dd = np.minimum(dd, np.linalg.norm(V[cand] - P, axis=1))
        p["kindCode"] = KIND[p["kind"]]
        if p["id"] in I_SREDNJI and p["layer"] == 1:
            p["iSrednji"] = True
        p["box"] = [[round(float(x), 4) for x in (lo[0], lo[2], -hi[1])], [round(float(x), 4) for x in (hi[0], hi[2], -lo[1])]]
    (out / "model.bin").write_bytes(b"".join(blob))
    gore = np.array([0, 0, -hercules.TLO * args.level])
    osa = lambda a: [round(float(x), 5) for x in (a[0], a[2], -a[1])]
    Z = np.array([[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0], [0, 0, 0, 1.0]])
    mat = lambda M: [round(float(x), 6) for x in (Z @ poza.about(np.zeros(3), np.eye(3), gore) @ M @ Z.T).ravel()]
    kostur = dict(kosti=pz.seg, sredina=len(pz.mid), zglobovi={k: osa(v) for k, v in pz.zglobovi.items()},
                  stav=dict(M=[mat(pz.M["M"][s]) for s in pz.mid],
                            L=[mat(pz.M["L"][s]) for s in pz.seg[len(pz.mid):]],
                            D=[mat(poza.MIR @ pz.M["D"][s] @ poza.MIR) for s in pz.seg[len(pz.mid):]]))
    json.dump(dict(phaseMax=pmax, kostur=kostur, meshes=spec, parts=sorted(parts.values(), key=lambda p: p["gid"])),
              open(out / "model.json", "w"), ensure_ascii=False)
    for s in spec:
        log(s["name"], s["verts"], "temena", s["tris"], "trouglova")
    log("sačuvano", round(off / 1e6, 1), "MB, delova:", len(parts), "faza max", round(pmax / 6.283, 1))


if __name__ == "__main__":
    main()
