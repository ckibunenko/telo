"""Stav tela: kontrapost (težina na desnoj nozi), opuštene ruke, okrenuta glava.

Svaka kost se okreće kruto u svom zglobu. Meko tkivo prati kosti oko sebe: uticaj kosti opada sa
četvrtim stepenom rastojanja, a spajaju se dualnim kvaternionima da zapremina ostane. Uticaji zavise
samo od mesta u telu, pa slojevi ne prolaze jedan kroz drugi.

Sve se računa u prostoru leve strane (x bočno, -y napred, z gore); desna strana je isti račun u ogledalu,
i njena temena se tako i zapisuju.
"""
import re

import numpy as np
from scipy.spatial import cKDTree

import hercules as H
from hercules import smooth

MIR = np.diag([-1.0, 1, 1, 1])
GLAVA = ("lobanja", "donja_vilica", "zubi")


def segment(it):
    """Kost -> kruti segment, ili None ako samo prati okolinu (hrskavice, veze)."""
    i, n = it["id"], it["name"]
    if it["kind"] != "kost":
        return None
    if i in GLAVA or n.startswith("Atlas"):
        return "glava"
    if i in ("karlicna_kost", "krsna_kost", "trticna_kost"):
        return "karlica"
    if i in ("grudni_prsljenovi", "rebra", "grudna_kost"):
        return "grudi"
    m = re.search(r"\b([LC])(\d)\b", n) or re.search(r"\((C)(\d)\)", n)
    if i in ("slabinski_prsljenovi", "vratni_prsljenovi"):
        return m.group(1) + m.group(2)
    if i in ("lopatica", "kljucna_kost"):
        return "pojas"
    fix = dict(ramena_kost="nadlaktica", lakatna_kost="lakatna", zbica="zbica", butna_kost="butina", casica="casica",
               golenjaca="cevanica", lisnjaca="cevanica", kosti_nozja="stopalo", kosti_donozja="stopalo",
               clanci_prstiju_stopala="nozni_prsti", kosti_dorucja="saka")
    if i in fix:
        return fix[i]
    if i == "kosti_doslanice":
        return "palac0" if n.startswith("First") else "saka"
    if i == "clanci_prstiju_sake":
        f = [k for k, w in enumerate(("first", "second", "third", "fourth", "fifth")) if w in n][0]
        d = ("Proximal", "Middle", "Distal").index(n.split()[0])
        return f"palac{1 if d == 0 else 2}" if f == 0 else f"prst{f}{d}"
    return None


RUKA = {"nadlaktica", "lakatna", "zbica", "saka", "palac0", "palac1", "palac2"} | {f"prst{k}{s}" for k in range(1, 5) for s in range(3)}
NOGA = {"butina", "casica", "cevanica", "stopalo", "nozni_prsti"}


# od kog do kog rastojanja od ramena mišić prelazi sa trupa na nadlakticu
PRIPOJ = {"latissimus": (0.125, 0.045), "teres_major": (0.115, 0.045), "pec_minor": (0, 0), "pec_": (0.17, 0.07),
          "infraspinatus": (0.065, 0.028), "supraspinatus": (0.055, 0.024), "teres_minor": (0.065, 0.028), "subscapularis": (0.055, 0.024)}
LOPATICNI = {"teres_major", "infraspinatus", "supraspinatus", "teres_minor", "subscapularis", "trapez_gornji", "trapez_srednji"}

MEKOCA = dict(udovi=(3.0, 0.012), trup=(4.0, 0.0015))  # stepen opadanja i ublažavanje uz samu kost
STRUK = (1.025, 1.215)


def dozvoljeni(it, seg):
    """Koje kosti smeju da vuku ovaj deo. U izvornom položaju šaka visi uz butinu, a nadlaktica uz rebra."""
    s = segment(it)
    if s:
        return [s]
    c, r = it["V"].mean(0), it["region"]
    ruka = c[0] > 0.17 and c[2] > 0.66 and r not in ("grudi", "leđa", "rame", "trbuh", "kuk", "butina", "karlica")
    noga = r in ("kuk", "butina", "potkolenica", "stopalo", "karlica") or (r in ("skelet", "vezivo") and c[2] < 0.89 and not ruka)
    if ruka:
        return [k for k in seg if k in RUKA or k == "pojas"]
    if noga:
        return [k for k in seg if k in NOGA or k == "karlica" or (it["id"] == "psoas" and k[0] == "L" and k[1:].isdigit())]
    return [k for k in seg if k not in NOGA and (k not in RUKA or k == "nadlaktica")]


# ---------------------------------------------------------------- krute transformacije
def R(axis, deg):
    a = np.radians(deg)
    x, y, z = np.asarray(axis, float) / np.linalg.norm(axis)
    K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])
    return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K


def about(p, rot, move=(0, 0, 0)):
    M = np.eye(4)
    M[:3, :3] = rot
    M[:3, 3] = p - rot @ p + np.asarray(move, float)
    return M


def meko(t, r=0.16):
    """Kao np.clip(t, 0, 1), ali bez preloma na krajevima."""
    a = np.where(t < r, np.clip(t + r, 0, None) ** 2 / (4 * r), t)
    b = np.clip(1 + r - t, 0, None) ** 2 / (4 * r)
    return np.where(t > 1 - r, 1 - b, a)


def ap(M, p):
    return np.asarray(p) @ M[:3, :3].T + M[:3, 3]


X, Y, Z = np.eye(3)


def unit(v):
    return v / np.linalg.norm(v)


def frame(e, h):
    e = unit(e)
    h = unit(h - (h @ e) * e)
    return np.c_[e, h, np.cross(e, h)]


def kraj(P, od):
    """Zglobni kraj kosti: sredina temena najbližih tački `od` duž njene najduže ose."""
    c = P.mean(0)
    d = np.linalg.svd(P - c, full_matrices=False)[2][0]
    if (od - c) @ d < 0:
        d = -d
    t = (P - c) @ d
    return P[t > np.quantile(t, 0.90)].mean(0), -d


# ---------------------------------------------------------------- stav
STAV = dict(
    karlica=dict(pomak=(-0.055, 0.004, -0.026), nagib=7.5, okret=6.0, napred=2.0),
    grudi=dict(nagib=-6.0, okret=-8.0, napred=-2.0),
    glava=dict(nagib=2.0, okret=14.0, napred=2.0),
    # stopalo: jastučić stopala na podu (x, y), okret prstiju upolje, podignuta peta, koleno upolje
    D=dict(stopalo=(0.090, -0.015), okret=12.0, peta=0.0, koleno=8.0,
           pojas=-2.5, odmak=0.0, ruka_napred=-3.0, uvrtanje=2.0, lakat=14.0, pronacija=78.0, saka=2.0, prsti=1.0),
    L=dict(stopalo=(0.265, -0.180), okret=33.0, peta=8.0, koleno=35.0,
           pojas=-2.0, odmak=-4.0, ruka_napred=-6.0, uvrtanje=8.0, lakat=20.0, pronacija=74.0, saka=4.0, prsti=0.8),
)


def world(nagib=0.0, okret=0.0, napred=0.0):
    """nagib + = desna strana gore; okret + = ka svojoj levoj; napred + = nagnuto napred."""
    return R(Y, nagib) @ R(Z, okret) @ R(X, napred)


def slerp(A, B, t):
    d = A.T @ B
    ang = np.degrees(np.arccos(np.clip((np.trace(d) - 1) / 2, -1, 1)))
    if ang < 1e-6:
        return A
    ax = np.array([d[2, 1] - d[1, 2], d[0, 2] - d[2, 0], d[1, 0] - d[0, 1]])
    return A @ R(ax, ang * t)


class Poza:
    def __init__(self, items, level=1.0, stav=STAV):
        self.level = level
        self.stav = stav
        cloud = {}
        for it in items:
            s = segment(it)
            if s:
                cloud.setdefault(s, []).append(it["V"])
                if it["side"] == "L" and s in ("karlica", "grudi", "glava"):
                    cloud[s].append(it["V"] * [-1, 1, 1])
        self.cloud = {k: np.concatenate(v) for k, v in cloud.items()}
        self.tree = {k: cKDTree(v) for k, v in self.cloud.items()}
        self.kicma = cKDTree(np.concatenate([i["V"] for i in items if i["id"] in ("grudni_prsljenovi", "slabinski_prsljenovi")]))
        self.mid = [s for s in ("karlica", "L5", "L4", "L3", "L2", "L1", "grudi", "C7", "C6", "C5", "C4", "C3", "C2", "glava")]
        self.seg = self.mid + sorted(s for s in self.cloud if s not in self.mid)
        self.M = {}
        self.zglobovi = {}  # mesta zglobova u izvornom položaju, za kretanje u aplikaciji
        mid = self._sredina()
        for side in "LD":
            par = mid if side == "L" else {k: MIR @ m @ MIR for k, m in mid.items()}
            self.M[side] = {**par, **self._strana(par, stav[side])}
        self.M["M"] = mid

    # -- kičma: ukupno savijanje se deli na pršljenove
    def _sredina(self):
        st, cl = self.stav, self.cloud
        p = {k: v for k, v in st["karlica"].items() if k != "pomak"}
        Rk, Rg, Rv = world(**p), world(**st["grudi"]), world(**st["glava"])
        out = {"karlica": about(np.array([0, 0.02, 0.90]), Rk, st["karlica"]["pomak"])}
        chain = ["karlica", "L5", "L4", "L3", "L2", "L1", "grudi"]
        self._lanac(out, chain, Rk, Rg)
        self._lanac(out, ["grudi", "C7", "C6", "C5", "C4", "C3", "C2", "glava"], Rg, Rv)
        return out

    def _lanac(self, out, chain, A, B):
        cl = self.cloud
        z = {s: cl[s][:, 2].mean() for s in chain[1:-1]}
        n = len(chain) - 1
        for k in range(1, len(chain)):
            s, pre = chain[k], chain[k - 1]
            # zglob je između dva susedna tela pršljena
            if k == 1:
                h = z[s] - 0.5 * abs(z[chain[2]] - z[s])
            elif k == n:
                h = z[pre] + 0.5 * abs(z[pre] - z[chain[k - 2]])
            else:
                h = 0.5 * (z[s] + z[pre])
            body = cl[s if k < n else pre]
            j = np.array([0.0, np.percentile(body[:, 1], 25), h])
            self.zglobovi[s] = j
            Rk = slerp(A, B, k / n)
            q = ap(out[pre], j)
            M = np.eye(4)
            M[:3, :3], M[:3, 3] = Rk, q - Rk @ j
            out[s] = M

    def _strana(self, par, st):
        cl, out = self.cloud, {}
        d = lambda q: H.deform(np.array([q]), self.level)[0]
        sho, elb, wri = d(H.SHO), d(H.ELB), d(H.WRI)
        hip, kne, ank = d(H.HIP), d(H.KNE), d(H.ANK)

        # noga: od stopala naviše
        ball = np.array([ank[0] + 0.012, cl["nozni_prsti"][:, 1].max() - 0.012, 0.018 + H.TLO * self.level])
        self.sho = sho
        self.zglobovi.update(butina=hip, cevanica=kne, stopalo=ank, nozni_prsti=ball, nadlaktica=sho, lakatna=elb, saka=wri)
        yaw = R(Z, st["okret"])
        Rf = yaw @ R(X, st["peta"])
        ball2 = np.array([*st["stopalo"], ball[2]])
        T = ball2 + Rf @ (ank - ball)
        h2 = ap(par["karlica"], hip)
        a, b = np.linalg.norm(kne - hip), np.linalg.norm(ank - kne)
        v = T - h2
        L = np.linalg.norm(v)
        self.istegnuto = L / (a + b)
        L2 = min(L, 0.9995 * (a + b))
        e = v / L
        pole = R(Z, st["koleno"]) @ -Y
        perp = unit(pole - (pole @ e) * e)
        ca = (a * a + L2 * L2 - b * b) / (2 * a * L2)
        k2 = h2 + e * a * ca + perp * a * np.sqrt(max(0, 1 - ca * ca))
        axis = unit(np.cross(pole, e))
        t2 = h2 + e * L2
        RF = frame(k2 - h2, axis) @ frame(kne - hip, X).T
        RT = frame(t2 - k2, axis) @ frame(ank - kne, X).T
        def place(rot, p, q):
            M = np.eye(4)
            M[:3, :3], M[:3, 3] = rot, q - rot @ p
            return M
        out["butina"] = place(RF, hip, h2)
        out["cevanica"] = place(RT, kne, k2)
        out["casica"] = place(slerp(RF, RT, 0.45), kne + [0, -0.030, 0.006], ap(place(slerp(RF, RT, 0.5), kne, k2), kne + [0, -0.030, 0.006]))
        out["stopalo"] = place(Rf, ank, t2)
        out["nozni_prsti"] = place(yaw, ball, ap(out["stopalo"], ball))
        self.koleno = getattr(self, "koleno", {})
        self.koleno[len(self.koleno)] = 180 - np.degrees(np.arccos(np.clip((a * a + b * b - L2 * L2) / (2 * a * b), -1, 1)))

        # ruka: od ramena naniže
        sc = np.array([0.022, -0.045, cl["pojas"][:, 2].max() - 0.03])
        self.zglobovi["pojas"] = sc
        out["pojas"] = par["grudi"] @ about(sc, R(Y, -st["pojas"]))
        G = out["pojas"]
        # ugao nadlaktice je zadat prema prostoru, da ruka visi bez obzira na nagib trupa
        Ra = R(Y, -st["odmak"]) @ R(X, -st["ruka_napred"]) @ R(unit(elb - sho), st["uvrtanje"])
        out["nadlaktica"] = place(Ra @ slerp(np.eye(3), G[:3, :3], 0.35), sho, ap(G, sho))
        N = out["nadlaktica"]
        E = N @ about(elb, R(X, -st["lakat"]))
        out["lakatna"] = E
        head, _ = kraj(cl["zbica"], elb)
        styl, _ = kraj(cl["lakatna"], wri)
        self.zglobovi.update(zbica=head, zbica_osa=styl)
        P = about(head, R(unit(styl - head), st["pronacija"]))
        out["zbica"] = E @ P
        W = out["zbica"] @ about(wri, R(X, -st["saka"]))
        out["saka"] = W
        f = st["prsti"]
        ugao = {1: (5, 19, 10), 2: (9, 23, 12), 3: (13, 26, 14), 4: (16, 27, 15)}
        skupi = {1: 4.0, 2: 1.0, 3: -2.0, 4: -5.0}
        for k in range(1, 5):
            Q, od = W, wri
            for s in range(3):
                name = f"prst{k}{s}"
                j, dr = kraj(cl[name], od)
                self.zglobovi[name], self.zglobovi[name + "_smer"] = j, dr
                rot = R(unit(np.cross(-Y, dr)), -f * ugao[k][s])
                if s == 0:
                    rot = R(Y, skupi[k]) @ rot
                Q = Q @ about(j, rot)
                out[name] = Q
                od = j
        j, dr = kraj(cl["palac0"], wri)
        self.zglobovi["palac0"], self.zglobovi["palac0_smer"] = j, dr
        ax = unit(np.cross(unit(np.array([-0.8, -0.6, 0.0])), dr))
        Q = W @ about(j, R(ax, -13 * f) @ R(Y, 9))
        out["palac0"] = Q
        for s, g in ((1, 10), (2, 16)):
            j, dr = kraj(cl[f"palac{s}"], j)
            self.zglobovi[f"palac{s}"], self.zglobovi[f"palac{s}_smer"] = j, dr
            Q = Q @ about(j, R(unit(np.cross(unit(np.array([-0.8, -0.6, 0.0])), dr)), -g * f))
            out[f"palac{s}"] = Q
        return out

    # -- uticaj kostiju na tkivo
    def tezine_delova(self, items):
        """Težine za spisak delova iste strane, složene u jednu matricu."""
        n = np.cumsum([0] + [len(i["V"]) for i in items])
        V = np.concatenate([i["V"] for i in items])
        seg = self.mid if items[0]["side"] == "M" else self.seg
        D = np.stack([self.tree[s].query(V, workers=-1)[0] for s in seg], 1)
        W = np.zeros_like(D)
        for it, a, b in zip(items, n, n[1:]):
            ok = np.isin(seg, dozvoljeni(it, seg))
            W[a:b] = self._tezine(V[a:b], D[a:b], seg, ok if ok.any() else ~ok, it)
        W[W < 0.004] = 0
        return seg, W / W.sum(1, keepdims=True)

    def _tezine(self, V, D, seg, ok, it):
        x, z = V[:, 0], V[:, 2]
        p, eps = MEKOCA["udovi" if ok[seg.index("karlica")] == 0 or "butina" in np.array(seg)[ok] else "trup"]
        W = (D + eps) ** -p * ok
        for k, s in enumerate(seg):
            if s[0] in "LC" and s[1:].isdigit():
                W[:, k] *= 0.35
            if s == "butina":  # na srednjoj ravni obe strane moraju da se poklope
                W[:, k] *= np.where(z > 0.76, smooth(0.0, 0.035, x), 1.0)
            if s == "pojas":
                W[:, k] *= smooth(0.0, 0.03, x)
        W /= W.sum(1, keepdims=True)
        if it["region"] in ("trbuh", "leđa", "grudi") or it["id"] in ("bela_linija", "rebra"):
            # struk se savija celom visinom, a donja rebra se pritom približe jedno drugom,
            # umesto da se sve sabije između poslednjeg rebra i karlice
            lanac = [seg.index(s) for s in ("karlica", "L5", "L4", "L3", "L2", "L1", "grudi")]
            t = meko((z - STRUK[0]) / (STRUK[1] - STRUK[0]))
            t = 6 * (0.6 * t + 0.4 * t * t * (3 - 2 * t))
            H_ = np.zeros_like(W)
            for i, k in enumerate(lanac):
                H_[:, k] = np.clip(1 - np.abs(t - i), 0, 1)
            kicma = self.kicma.query(V, workers=-1)[0]
            m = smooth(0.035, 0.085, kicma) * (1 - smooth(1.22, 1.30, z)) * smooth(0.90, 0.96, z)
            ruka = W[:, [k for k, s in enumerate(seg) if s in RUKA or s == "pojas"]].sum(1)
            m = (m * (1 - np.clip(ruka * 2, 0, 1)))[:, None]
            W = W * (1 - m) + H_ * m
        elif it["region"] in ("kuk", "butina") and it["id"] != "psoas":
            # preko spoljne strane kuka mišić ide u blagom luku; samo uz samu kost prati tu kost
            kar, but = seg.index("karlica"), seg.index("butina")
            spolja = it["layer"] == 1  # površinski sloj zajedno prelazi kuk u dužem luku
            t = np.clip((0.985 - z) / (0.27 if spolja else 0.205), 0, 1)
            t = (0.5 * t + 0.5 * t * t * (3 - 2 * t)) * smooth(0.0, 0.035, x)
            H_ = np.zeros_like(W)
            H_[:, but], H_[:, kar] = t, 1 - t
            m = smooth(0.0, 0.040, D[:, but]) * smooth(0.0, 0.035, D[:, kar]) * smooth(0.70, 0.78, z) * smooth(0.085, 0.125, x)
            if spolja:
                m = 0.9 * smooth(0.62, 0.72, z) * smooth(0.0, 0.025, D[:, kar]) * smooth(0.080, 0.120, x)
            W = W * (1 - m[:, None]) + H_ * m[:, None]
        elif it["region"] == "rame" and it["id"].startswith("deltoid"):
            # gornji kraj deltastog ostaje uz akromion, a savijanje se deli niz nadlakticu
            poj, nad = seg.index("pojas"), seg.index("nadlaktica")
            t = smooth(1.415, 1.285, z)
            H_ = np.zeros_like(W)
            H_[:, nad], H_[:, poj] = t, 1 - t
            m = (0.85 * smooth(0.0, 0.012, D[:, poj]))[:, None]
            W = W * (1 - m) + H_ * m
        return W

    def tezine_kretanja(self, items, W):
        """Osnovni stav jedva pomera ruke; za ruke iznad glave mišići koji idu sa trupa na nadlakticu smeju da
        je prate samo uz sam pripoj, inače se od njih naprave krila."""
        seg = self.mid if items[0]["side"] == "M" else self.seg
        if "nadlaktica" not in seg:
            return W
        W = W.copy()
        nad, poj, gru = (seg.index(s) for s in ("nadlaktica", "pojas", "grudi"))
        a = 0
        for it in items:
            b = a + len(it["V"])
            i, w = it["id"], W[a:b]
            r = np.linalg.norm(it["V"] - self.sho, axis=1)
            dom = next((v for k, v in PRIPOJ.items() if i.startswith(k)), None)
            if dom is None and it["region"] in ("grudi", "leđa"):
                dom = (0, 0)
            if dom is not None:
                f = smooth(dom[0], dom[1], r) if dom[0] else np.zeros(len(r))
                visak = w[:, nad] * (1 - f)
                w[:, nad] -= visak
                ka = poj if i in LOPATICNI else gru
                w[:, ka] += visak
            if i.startswith("deltoid") and it.get("u") is not None:
                u = np.clip(it["u"], 0, 1)
                if np.corrcoef(u, it["V"][:, 2])[0, 1] > 0:
                    u = 1 - u
                t = smooth(0.03, 0.62, u)
                w[:] = 0
                w[:, nad], w[:, poj] = t, 1 - t
            if it["region"] == "podlaktica":
                # dlan se okreće celom donjom polovinom podlaktice, a ne samo na ručju
                la, zb = seg.index("lakatna"), seg.index("zbica")
                visak = w[:, la] * (1 - smooth(self.zglobovi["saka"][2] + 0.005, self.zglobovi["saka"][2] + 0.13, it["V"][:, 2]))
                w[:, la] -= visak
                w[:, zb] += visak
            a = b
        return W / W.sum(1, keepdims=True)

    def rasiren(self, items, W):
        """Ruke i noge razmaknute od tela, za senke koje važe dok se figura kreće."""
        seg = self.mid if items[0]["side"] == "M" else self.seg
        ruka = about(self.sho, R(Y, -72))
        noga = about(self.zglobovi["butina"], R(Y, -20))
        Ms = np.stack([ruka if s in RUKA else noga if s in NOGA else np.eye(4) for s in seg])
        return dqs(np.concatenate([next(iter(i["strane"].values())) if i.get("strane") else i["V"] for i in items]), W, Ms)

    def primeni(self, V, side, W):
        """side: L, D (u ogledalu) ili M. Vraća nova temena."""
        seg, W = W
        return dqs(V, W, np.stack([self.M[side][s] for s in seg]))


def dqs(V, W, Ms):
    from scipy.spatial.transform import Rotation

    q = Rotation.from_matrix(Ms[:, :3, :3]).as_quat()[:, [3, 0, 1, 2]]
    q[(q @ q[0]) < 0] *= -1
    t = Ms[:, :3, 3]
    w0, xyz = q[:, 0], q[:, 1:]
    dual = 0.5 * np.c_[-(t * xyz).sum(1), w0[:, None] * t + np.cross(t, xyz)]
    r, d = W @ q, W @ dual
    n = np.linalg.norm(r, axis=1, keepdims=True)
    r, d = r / n, d / n
    a, b = r[:, :1], r[:, 1:]
    rot = V + 2 * np.cross(b, np.cross(b, V) + a * V)
    tr = 2 * (a * d[:, 1:] - d[:, :1] * b + np.cross(b, d[:, 1:]))
    return rot + tr


def cetiri(W):
    """Najviše četiri kosti po temenu, težine kao bajtovi sa zbirom 255."""
    i = np.argsort(-W, axis=1)[:, :4]
    w = np.take_along_axis(W, i, 1)
    w = w / np.maximum(w.sum(1, keepdims=True), 1e-9) * 255
    b = np.floor(w).astype(int)
    b[:, 0] += 255 - b.sum(1)
    return np.where(b > 0, i, 0).astype(np.uint8), b.astype(np.uint8)
