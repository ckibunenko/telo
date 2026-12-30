"""Zajedničke operacije nad trougaonim mrežama (numpy/scipy)."""
import json
import re

import numpy as np
import scipy.sparse as sp
import scipy.sparse.linalg as spl


def load_raw(d, kind):
    return json.load(open(f"{d}/{kind}.json")), np.load(f"{d}/{kind}.npz")


def base_name(n):
    return n[:-2] if n.endswith((".l", ".r")) else n


def read_table(path):
    rows = {}
    for line in open(path, encoding="utf-8"):
        line = line.strip()
        if line and line[0] != "#":
            f = line.split("|")
            rows[f[0]] = dict(id=f[1], sr=f[2], la=f[3], region=f[4], layer=int(f[5]), fib=f[6])
    return rows


def weld(V, T, eps=1e-6):
    key = np.round(V / eps).astype(np.int64)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    inv = inv.reshape(-1)
    T = inv[T]
    ok = (T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])
    T = T[ok]
    _, uf = np.unique(np.sort(T, 1), axis=0, return_index=True)
    return compact(V[first], T[np.sort(uf)])


def compact(V, T, *attrs):
    used, inv = np.unique(T, return_inverse=True)
    out = (V[used], inv.reshape(-1, 3))
    return out + tuple(a[used] for a in attrs) if attrs else out


def face_geo(V, T):
    a, b, c = V[T[:, 0]], V[T[:, 1]], V[T[:, 2]]
    n = np.cross(b - a, c - a)
    A2 = np.linalg.norm(n, axis=1)
    return n / np.maximum(A2, 1e-20)[:, None], A2 / 2


def vnormals(V, T):
    a, b, c = V[T[:, 0]], V[T[:, 1]], V[T[:, 2]]
    fn = np.cross(b - a, c - a)
    N = np.zeros_like(V)
    for i, (p, q, r) in enumerate(((a, b, c), (b, c, a), (c, a, b))):
        e1, e2 = q - p, r - p
        ang = np.arccos(np.clip((e1 * e2).sum(1) / np.maximum(np.linalg.norm(e1, axis=1) * np.linalg.norm(e2, axis=1), 1e-20), -1, 1))
        w = ang / np.maximum(np.linalg.norm(fn, axis=1), 1e-20)
        np.add.at(N, T[:, i], fn * w[:, None])
    return N / np.maximum(np.linalg.norm(N, axis=1), 1e-20)[:, None]


def mean_edge(V, T):
    return float(np.mean([np.linalg.norm(V[T[:, i]] - V[T[:, (i + 1) % 3]], axis=1).mean() for i in range(3)]))


def adjacency(T, n):
    i = np.r_[T[:, 0], T[:, 1], T[:, 2], T[:, 1], T[:, 2], T[:, 0]]
    j = np.r_[T[:, 1], T[:, 2], T[:, 0], T[:, 0], T[:, 1], T[:, 2]]
    A = sp.csr_matrix((np.ones(len(i)), (i, j)), shape=(n, n))
    A.data[:] = 1
    return A


def averager(T, n):
    A = adjacency(T, n)
    d = np.asarray(A.sum(1)).ravel()
    return sp.diags(1 / np.maximum(d, 1)) @ A


def taubin(V, T, it=4, lam=0.5, mu=-0.53):
    M = averager(T, len(V))
    for _ in range(it):
        V = V + lam * (M @ V - V)
        V = V + mu * (M @ V - V)
    return V


def cot_weights(V, T):
    """Kotangens težine po ivici trougla (i->j naspram k), odsečene na pozitivne."""
    out = []
    for k in range(3):
        i, j, o = T[:, (k + 1) % 3], T[:, (k + 2) % 3], T[:, k]
        e1, e2 = V[i] - V[o], V[j] - V[o]
        cot = (e1 * e2).sum(1) / np.maximum(np.linalg.norm(np.cross(e1, e2), axis=1), 1e-14)
        out.append((i, j, np.clip(cot, 0.02, 20) / 2))
    return out


def laplacian(V, T):
    n = len(V)
    I, J, W = [], [], []
    for i, j, w in cot_weights(V, T):
        I += [i, j]
        J += [j, i]
        W += [w, w]
    A = sp.csr_matrix((np.concatenate(W), (np.concatenate(I), np.concatenate(J))), shape=(n, n))
    return sp.diags(np.asarray(A.sum(1)).ravel()) - A


def lumped_mass(V, T):
    _, A = face_geo(V, T)
    m = np.zeros(len(V))
    for i in range(3):
        np.add.at(m, T[:, i], A / 3)
    return np.maximum(m, 1e-14)


def components(T, n):
    return sp.csgraph.connected_components(adjacency(T, n), directed=False)


def subdivide(V, T):
    """Loop podela sa pravilima za granicu; toleriše neregularne ivice."""
    n = len(V)
    E = np.sort(np.r_[T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]], 1)
    opp = np.r_[T[:, 2], T[:, 0], T[:, 1]]
    U, inv, cnt = np.unique(E, axis=0, return_inverse=True, return_counts=True)
    inv = inv.reshape(-1)
    s = np.zeros((len(U), 3))
    np.add.at(s, inv, V[opp])
    mid = (V[U[:, 0]] + V[U[:, 1]]) / 2
    inner = cnt == 2
    odd = mid.copy()
    odd[inner] = 0.75 * mid[inner] + 0.125 * s[inner]
    A = adjacency(T, n)
    deg = np.asarray(A.sum(1)).ravel()
    k = np.maximum(deg, 1)
    beta = np.where(k == 3, 3 / 16, 3 / (8 * k))
    even = (1 - k * beta)[:, None] * V + beta[:, None] * (A @ V)
    bnd = np.unique(U[~inner])
    if len(bnd):
        be = U[cnt == 1]
        bs, bc = np.zeros((n, 3)), np.zeros(n)
        np.add.at(bs, be[:, 0], V[be[:, 1]])
        np.add.at(bs, be[:, 1], V[be[:, 0]])
        np.add.at(bc, be.ravel(), 1)
        even[bnd] = V[bnd]
        r = bc == 2
        even[r] = 0.75 * V[r] + 0.125 * bs[r]
    m = len(T)
    e0, e1, e2 = n + inv[:m], n + inv[m : 2 * m], n + inv[2 * m :]
    T2 = np.r_[np.c_[T[:, 0], e0, e2], np.c_[T[:, 1], e1, e0], np.c_[T[:, 2], e2, e1], np.c_[e0, e1, e2]]
    return np.r_[even, odd], T2


def simplify(V, T, target):
    import fast_simplification as fs

    if len(T) <= target or len(T) < 40:
        return V, T
    v, t = fs.simplify(V.astype(np.float32), T.astype(np.int32), target_count=int(target), agg=5)
    return weld(np.asarray(v, float), np.asarray(t))


def remesh(V, T, h, min_tris=60, max_tris=20000, smooth=3):
    """Ravnomerna gustina: gruba mreža se deli, gusta uprošćava, sve se blago zagladi."""
    V, T = weld(V, T)
    n, lab = components(T, len(V))
    if n > 1:  # sitni otpaci iz izvora
        a = np.bincount(lab[T[:, 0]], face_geo(V, T)[1], n)
        keep = a > 0.002 * a.max()
        V, T = compact(V, T[keep[lab[T[:, 0]]]])
    for _ in range(3):
        if mean_edge(V, T) < 1.05 * h or len(T) > 120000:
            break
        V, T = subdivide(V, T)
    area = face_geo(V, T)[1].sum()
    target = int(np.clip(area / (0.433 * h * h), min_tris, max_tris))
    V, T = simplify(V, T, target)
    if smooth:
        V = taubin(V, T, smooth)
    return V, T


def cut_by_scalar(V, T, f):
    """Seče mrežu tačno po liniji f=0. Vraća (V, T_neg, T_poz) sa zajedničkim temenima."""
    f = np.where(np.abs(f) < 1e-9, 1e-9, f)
    pos = f > 0
    c = pos[T].sum(1)
    neg_f, pos_f = [T[c == 0]], [T[c == 3]]
    cache, extra = {}, []

    def edge(a, b):
        k = (a, b) if a < b else (b, a)
        if k not in cache:
            t = f[k[0]] / (f[k[0]] - f[k[1]])
            cache[k] = len(V) + len(extra)
            extra.append(V[k[0]] + t * (V[k[1]] - V[k[0]]))
        return cache[k]

    ng, ps = [], []
    for tri in T[(c == 1) | (c == 2)]:
        lone = pos[tri].sum() == 1
        k = [i for i in range(3) if pos[tri[i]] == lone][0]
        a, b, d = int(tri[k]), int(tri[(k + 1) % 3]), int(tri[(k + 2) % 3])
        ab, ad = edge(a, b), edge(a, d)
        (ps if lone else ng).append((a, ab, ad))
        (ng if lone else ps).extend([(ab, b, d), (ab, d, ad)])
    V2 = np.r_[V, np.array(extra).reshape(-1, 3)]
    as_t = lambda parts, more: np.concatenate(parts + [np.array(more, dtype=np.int64).reshape(-1, 3)])
    return V2, as_t(neg_f, ng), as_t(pos_f, ps)


# ---------------------------------------------------------------- vlakna

def harmonic(V, T, src, dst):
    """Skalar 0 na početnom pripoju, 1 na završnom, gladak između njih."""
    n = len(V)
    L = laplacian(V, T) + 1e-9 * sp.eye(n)
    fixed = np.zeros(n, bool)
    fixed[src] = fixed[dst] = True
    u = np.zeros(n)
    u[dst] = 1
    free = np.flatnonzero(~fixed)
    fx = np.flatnonzero(fixed)
    if len(free):
        u[free] = spl.spsolve(L[free][:, free].tocsc(), -(L[free][:, fx] @ u[fx]))
    return u


def fiedler_ends(V, T, frac=0.03):
    """Krajevi izduženog tela: ekstremi najsporije oscilacije na površini (najveća komponenta)."""
    n = len(V)
    nc, lab = components(T, n)
    big = np.argmax(np.bincount(lab))
    idx = np.flatnonzero(lab == big)
    L = laplacian(V, T)[idx][:, idx]
    M = sp.diags(lumped_mass(V, T)[idx])
    try:
        _, vec = spl.eigsh(L.tocsc(), k=2, M=M.tocsc(), sigma=-1e-3, which="LM")
        f = vec[:, 1]
    except Exception:
        p = V[idx] - V[idx].mean(0)
        f = p @ np.linalg.svd(p, full_matrices=False)[2][0]
    m = max(2, int(frac * len(idx)))
    o = np.argsort(f)
    a, b = idx[o[:m]], idx[o[-m:]]
    return (a, b) if V[a][:, 2].mean() > V[b][:, 2].mean() else (b, a)


def face_gradient(V, T, u):
    fn, A = face_geo(V, T)
    g = np.zeros((len(T), 3))
    for k in range(3):
        e = V[T[:, (k + 2) % 3]] - V[T[:, (k + 1) % 3]]
        g += u[T[:, k]][:, None] * np.cross(fn, e)
    return g / np.maximum(2 * A, 1e-14)[:, None], A


def vertex_field(V, T, F, A, N, it=6):
    """Polje po licima -> glatko jedinično tangentno polje po temenima."""
    X = np.zeros_like(V)
    fl = np.linalg.norm(F, axis=1)
    F = F / np.maximum(fl, 1e-12)[:, None]
    for i in range(3):
        np.add.at(X, T[:, i], F * A[:, None])
    M = averager(T, len(V))
    X = tangent(X, N)
    for _ in range(it):
        X = tangent(0.5 * X + 0.5 * (M @ X), N)
    return X


def tangent(X, N):
    X = X - (X * N).sum(1, keepdims=True) * N
    return X / np.maximum(np.linalg.norm(X, axis=1), 1e-12)[:, None]


def rotate(X, N, ang):
    ang = np.broadcast_to(ang, len(X))[:, None]
    return X * np.cos(ang) + np.cross(N, X) * np.sin(ang)


def stripes(V, T, N, X, nu, sloboda, seed=1, it=7):
    """Ravnomerne pruge duž polja X (Knöppel i dr., „Stripe Patterns on Surfaces", 2015).

    nu: kružna učestanost popreko vlakana, po temenu.
    sloboda: 0-1 po temenu, gde vlakna smeju da se račvaju. Mišić je zatvorena površina, pa se vlakna
    koja ga obavijaju negde moraju završiti; to se ovde gura u pripoje, tetive i skrivene strane.
    Vraća (faza po uglu trougla, broj račvi na vidljivom delu, T, nova temena). Faza je neprekidna preko
    cele mreže osim na šavovima, gde se razlikuje za ceo broj krugova. Trougao u kom se vlakna račvaju
    deli se na prsten i sićušno jezgro: prekid ostaje samo u jezgru.
    Nova temena su parovi (temena trougla, težine), vidi extend().
    """
    n, m = len(V), len(T)
    J = np.cross(N, X) * nu[:, None]
    E = np.r_[T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]
    sgn = np.where(E[:, 0] < E[:, 1], 1.0, -1.0)
    U, inv = np.unique(np.sort(E, 1), axis=0, return_inverse=True)
    inv = inv.reshape(-1)
    i, j = U.T
    om = ((J[i] + J[j]) * 0.5 * (V[j] - V[i])).sum(1)  # željeni prirast faze duž ivice
    w = np.zeros(len(U))
    for blok, (_, _, x) in zip((1, 2, 0), cot_weights(V, T)):
        np.add.at(w, inv[blok * m : (blok + 1) * m], x)

    # iz polja se uklanja deo koji se ne zatvara oko trougla (on pravi račve), osim gde je dozvoljen
    D = sp.csr_matrix((sgn, (np.tile(np.arange(m), 3), inv)), shape=(m, len(U)))
    Wi = sp.diags(1 / w)
    sl = np.clip(sloboda, 0, 1)[T].mean(1)
    om = om - Wi @ (D.T @ spl.spsolve((D @ Wi @ D.T + sp.diags(0.01 + 30 * sl**2)).tocsc(), D @ om))

    e = np.exp(1j * om)
    A = sp.csc_matrix((np.r_[-w / e, -w * e], (np.r_[i, j], np.r_[j, i])), shape=(n, n))
    A = A + sp.diags(np.bincount(np.r_[i, j], np.r_[w, w], n))
    mass = lumped_mass(V, T)
    scale = float((mass * nu**2).sum() / mass.sum())
    psi = np.exp(1j * np.random.default_rng(seed).uniform(0, 2 * np.pi, n))
    # sopstveni vektor ume da se povuče u jedan deo površine; zato se posle svakog koraka
    # vraća na jediničnu dužinu, uz sve manji domet (od celog mišića ka jednom vlaknu)
    for shift in (1e-5, 1e-4, 1e-3, 1e-2):
        lu = spl.splu((A + sp.diags(shift * scale * mass)).tocsc())
        for _ in range(it):
            psi = lu.solve(mass * psi)
            psi /= np.maximum(np.abs(psi), 1e-30)
    th = np.angle(psi)
    x = th[j] - th[i] - om
    st = sgn * (om + x - 2 * np.pi * np.round(x / (2 * np.pi)))[inv]
    ph = np.c_[th[T[:, 0]], th[T[:, 0]] + st[:m], th[T[:, 0]] + st[:m] + st[m : 2 * m]]
    sing = np.round((st[:m] + st[m : 2 * m] + st[2 * m :]) / (2 * np.pi))
    skrivene = (sing != 0) & (sl > 0.6)  # ne vide se: dovoljan je prekid podeljen na dve ivice
    ph[skrivene, 2] -= np.pi * sing[skrivene]
    bad = np.flatnonzero((sing != 0) & ~skrivene)
    tacke, T2, ph2 = [], [], []
    for t in bad.tolist():
        v, p = T[t].tolist(), ph[t].tolist()
        p.append(p[0] + 2 * np.pi * sing[t])  # faza posle punog kruga oko račve
        q = n + len(tacke)
        for k in range(3):
            w = [0.29, 0.29, 0.29]
            w[k] = 0.42
            tacke.append((v, w))
        for k in range(3):
            i, j = k, (k + 1) % 3
            T2 += [(v[i], v[j], q + j), (v[i], q + j, q + i)]
            ph2 += [(p[k], p[k + 1], p[k + 1]), (p[k], p[k + 1], p[k])]
        T2.append((q, q + 1, q + 2))
        ph2.append((p[0], p[1], p[2]))
    if len(bad):
        ok = (sing == 0) | skrivene
        T, ph = np.r_[T[ok], np.array(T2)], np.r_[ph[ok], np.array(ph2)]
    return unwrap_faces(T, ph), int((sl[bad] < 0.25).sum()), T, tacke


def extend(T, tacke, *vattrs):
    """Dodaje temena nastala u stripes(): svako je težinska sredina tri temena starog trougla."""
    if not tacke:
        return (T,) + vattrs
    idx, w = np.array([t[0] for t in tacke]), np.array([t[1] for t in tacke])
    return (T,) + tuple(np.r_[a, np.einsum("ij,ij...->i...", w, a[idx])] for a in vattrs)


def unwrap_faces(T, ph):
    """Celobrojni pomeraj po trouglu tako da se susedi poklapaju gde god je moguće."""
    m = len(T)
    E = np.r_[T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]
    f = np.tile(np.arange(m), 3)
    lo = E[:, 0] < E[:, 1]
    p0 = np.r_[ph[:, 0], ph[:, 1], ph[:, 2]]
    p1 = np.r_[ph[:, 1], ph[:, 2], ph[:, 0]]
    va = np.where(lo, p0, p1)
    key = np.sort(E, 1)
    o = np.lexsort((key[:, 1], key[:, 0]))
    k, ff, vv = key[o], f[o], va[o]
    same = (k[1:] == k[:-1]).all(1)
    fa, fb = ff[:-1][same], ff[1:][same]
    d = np.round((vv[:-1][same] - vv[1:][same]) / (2 * np.pi)).astype(int)  # off_b - off_a = d
    G = sp.csr_matrix((np.ones(2 * len(fa)), (np.r_[fa, fb], np.r_[fb, fa])), shape=(m, m))
    D = {}
    for x, y, z in zip(fa.tolist(), fb.tolist(), d.tolist()):
        D[(x, y)] = z
        D[(y, x)] = -z
    off = np.zeros(m, int)
    nc, lab = sp.csgraph.connected_components(G, directed=False)
    for c in range(nc):
        root = int(np.argmax(lab == c))
        order, pred = sp.csgraph.breadth_first_order(G, root, directed=False)
        for q in order[1:].tolist():
            r = int(pred[q])
            off[q] = off[r] + D[(r, q)]
    return ph + 2 * np.pi * off[:, None]


def split_corners(T, corner, *vattrs, tol=0.5):
    """Udvaja temena gde se vrednost po uglu razlikuje. Vraća (T, vrednost, atributi...)."""
    q = np.round(corner / tol).astype(np.int64)
    key = np.c_[T.ravel(), q.ravel()]
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    src = T.ravel()[first]
    return (inv.reshape(-1, 3), corner.ravel()[first]) + tuple(a[src] for a in vattrs)


# ---------------------------------------------------------------- senke

class Occluder:
    def __init__(self, V, T):
        from embreex.mesh_construction import TriangleMesh
        from embreex.rtcore_scene import EmbreeScene

        self.scene = EmbreeScene()
        TriangleMesh(self.scene, V.astype(np.float32), T.astype(np.int32))

    def ao(self, V, N, rays=48, dist=0.10, bias=0.0012):
        """Udeo otvorenog neba po temenu (kosinusno ponderisan), 1 = potpuno otvoreno."""
        i = np.arange(rays) + 0.5
        r, ph = np.sqrt(i / rays), np.pi * (1 + 5**0.5) * i
        loc = np.c_[r * np.cos(ph), r * np.sin(ph), np.sqrt(1 - r * r)]
        h = np.where(np.abs(N[:, [2]]) < 0.9, [[0, 0, 1.0]], [[1.0, 0, 0]])
        tx = np.cross(h, N)
        tx /= np.linalg.norm(tx, axis=1)[:, None]
        ty = np.cross(N, tx)
        o = (V + N * bias).astype(np.float32)
        acc = np.zeros(len(V))
        for l in loc:
            d = (tx * l[0] + ty * l[1] + N * l[2]).astype(np.float32)
            t = np.asarray(self.scene.run(o, d, np.full(len(V), dist, np.float32), query="DISTANCE"), float)
            hit = t < dist * 0.999
            acc += np.where(hit, np.clip(t / dist, 0, 1) ** 1.0 * 0.6, 1.0)
        return acc / rays


def izgladi_zareze(V, T, najvise=0.002):
    """Izvorne mreže imaju sitne useke u površini. Izravnaju se samo oni, najviše za 2 mm; oblik i ivice ostaju."""
    e = np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1)
    f = np.tile(np.arange(len(T)), 3)
    o = np.lexsort(e.T)
    e, f = e[o], f[o]
    m = np.flatnonzero((e[1:] == e[:-1]).all(1))
    A, B = f[m], f[m + 1]
    t = V[T]
    n = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0])
    n /= np.maximum(np.linalg.norm(n, axis=1), 1e-15)[:, None]
    c = t.mean(1)
    los = ((n[A] * n[B]).sum(1) < 0.35) & (((c[B] - c[A]) * n[A]).sum(1) > 0)
    M = averager(T, len(V))
    w = np.zeros(len(V))
    w[np.unique(T[np.r_[A[los], B[los]]])] = 1
    w = np.maximum(w, np.minimum(1, 1.5 * (M @ w)))
    Q = V.copy()
    for _ in range(12):
        Q += 0.5 * w[:, None] * (M @ Q - Q)
        Q -= 0.52 * w[:, None] * (M @ Q - Q) * 0.9
    D = Q - V
    d = np.linalg.norm(D, axis=1)
    return V + D * np.minimum(1, najvise / np.maximum(d, 1e-12))[:, None]
